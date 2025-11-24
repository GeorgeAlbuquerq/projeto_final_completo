#!/usr/bin/env node

/**
 * Script para inicializar o banco de dados MongoDB com dados iniciais
 * Cria usuários padrão, configurações e exemplos de vulnerabilidades
 */

const { MongoClient } = require('mongodb');
const bcrypt = require('bcrypt');
const config = require('../config/config');
const readline = require('readline');
const fs = require('fs');
const path = require('path');

// Função para criar interface de linha de comando
const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout
});

// Função para perguntar ao usuário
function pergunta(questao) {
  return new Promise((resolve) => {
    rl.question(questao, (resposta) => {
      resolve(resposta);
    });
  });
}

// Função principal
async function inicializarBancoDados() {
  console.log('\n=== INICIALIZAÇÃO DO BANCO DE DADOS ===\n');
  
  try {
    // Verificar se o arquivo .env existe
    const envPath = path.join(__dirname, '..', '.env');
    if (!fs.existsSync(envPath)) {
      console.error('Erro: Arquivo .env não encontrado. Execute o script de instalação primeiro.');
      process.exit(1);
    }

    // Obter URI do MongoDB do arquivo .env ou config
    const mongoUri = config.mongodb.uri || 'mongodb://localhost:27017/centralSeguranca';
    
    console.log(`Conectando ao MongoDB em: ${mongoUri}`);
    const client = await MongoClient.connect(mongoUri);
    console.log('Conexão com MongoDB estabelecida com sucesso.');
    
    const db = client.db();
    
    // Verificar se já existem dados
    const usuariosCount = await db.collection('usuarios').countDocuments();
    
    if (usuariosCount > 0) {
      const resposta = await pergunta('Já existem dados no banco. Deseja reinicializar? (s/N): ');
      if (resposta.toLowerCase() !== 's') {
        console.log('Operação cancelada pelo usuário.');
        rl.close();
        await client.close();
        return;
      }
    }
    
    // Limpar coleções existentes
    console.log('Limpando coleções existentes...');
    await db.collection('usuarios').deleteMany({});
    await db.collection('configuracoes').deleteMany({});
    await db.collection('vulnerabilidades').deleteMany({});
    
    // Criar usuários padrão
    console.log('Criando usuários padrão...');
    
    // Hash das senhas
    const saltRounds = 10;
    const adminPasswordHash = await bcrypt.hash('admin', saltRounds);
    const userPasswordHash = await bcrypt.hash('user', saltRounds);
    
    // Ler status inicial do admin do .env (padrão: ativo)
    const initialAdminActive = process.env.INITIAL_ADMIN_ACTIVE !== 'false'; // Ativo a menos que explicitamente 'false'
    console.log(`Status inicial do admin definido como: ${initialAdminActive ? 'Ativo' : 'Inativo'} (baseado em INITIAL_ADMIN_ACTIVE)`);

    await db.collection('usuarios').insertMany([
      {
        username: 'admin',
        password: adminPasswordHash,
        nome: 'Administrador',
        email: 'admin@exemplo.com',
        role: 'admin',
        ativo: initialAdminActive, // Usa a variável lida do .env
        dataCriacao: new Date(),
        ultimoLogin: null
      },
      {
        username: 'user',
        password: userPasswordHash,
        nome: 'Usuário Padrão',
        email: 'user@exemplo.com',
        role: 'user',
        ativo: true, // Usuário padrão sempre ativo
        dataCriacao: new Date(),
        ultimoLogin: null
      }
    ]);
    
    // Criar configurações padrão
    console.log('Criando configurações padrão...');
    await db.collection('configuracoes').insertOne({
      nome: 'config_padrao',
      tema: 'claro',
      notificacoes: true,
      intervaloDashboard: 60, // em segundos
      dataCriacao: new Date(),
      ultimaAtualizacao: new Date()
    });
    
    // Criar exemplos de vulnerabilidades
    console.log('Criando exemplos de vulnerabilidades...');
    await db.collection('vulnerabilidades').insertMany([
      {
        titulo: 'SQL Injection em formulário de login',
        descricao: 'Vulnerabilidade de injeção SQL no formulário de login que permite bypass de autenticação.',
        severidade: 'Alta',
        cvss: 8.5,
        status: 'Aberto',
        dataIdentificacao: new Date(),
        sistema: 'Sistema de Autenticação',
        responsavel: 'admin',
        passos: 'Inserir \' OR 1=1 -- no campo de usuário.',
        impacto: 'Acesso não autorizado ao sistema com privilégios de outros usuários.',
        recomendacao: 'Implementar prepared statements e validação de entrada.',
        fonte: 'OWASP ZAP'
      },
      {
        titulo: 'Versão desatualizada do OpenSSL',
        descricao: 'Servidor web utilizando versão vulnerável do OpenSSL sujeita a Heartbleed (CVE-2014-0160).',
        severidade: 'Crítica',
        cvss: 9.0,
        status: 'Em andamento',
        dataIdentificacao: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000), // 7 dias atrás
        sistema: 'Servidor Web Produção',
        responsavel: 'admin',
        passos: 'Verificar versão do OpenSSL com comando openssl version.',
        impacto: 'Exposição de dados sensíveis da memória, incluindo chaves privadas e credenciais de usuários.',
        recomendacao: 'Atualizar para a versão mais recente do OpenSSL e revogar/renovar certificados.',
        fonte: 'OpenVAS'
      },
      {
        titulo: 'Cross-Site Scripting (XSS) em página de perfil',
        descricao: 'Vulnerabilidade XSS persistente na página de perfil do usuário.',
        severidade: 'Média',
        cvss: 6.5,
        status: 'Resolvido',
        dataIdentificacao: new Date(Date.now() - 14 * 24 * 60 * 60 * 1000), // 14 dias atrás
        dataResolucao: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000), // 2 dias atrás
        sistema: 'Portal de Clientes',
        responsavel: 'user',
        passos: 'Inserir <script>alert(document.cookie)</script> no campo de biografia.',
        impacto: 'Roubo de sessão, desfiguração de página, redirecionamento para sites maliciosos.',
        recomendacao: 'Implementar sanitização de entrada e Content Security Policy (CSP).',
        fonte: 'Teste Manual'
      },
      {
        titulo: 'Imagem Docker com vulnerabilidades',
        descricao: 'Imagem Docker de produção contém múltiplas vulnerabilidades em pacotes instalados.',
        severidade: 'Alta',
        cvss: 7.8,
        status: 'Aberto',
        dataIdentificacao: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000), // 3 dias atrás
        sistema: 'Infraestrutura de Contêineres',
        responsavel: 'admin',
        passos: 'Executar trivy image nome-da-imagem:tag para verificar vulnerabilidades.',
        impacto: 'Exploração de vulnerabilidades conhecidas em ambiente de produção.',
        recomendacao: 'Atualizar base da imagem e pacotes, implementar processo de verificação contínua.',
        fonte: 'Trivy'
      },
      {
        titulo: 'Credenciais padrão em dispositivo IoT',
        descricao: 'Dispositivo IoT na rede corporativa utilizando credenciais padrão de fábrica.',
        severidade: 'Crítica',
        cvss: 9.8,
        status: 'Em andamento',
        dataIdentificacao: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000), // 1 dia atrás
        sistema: 'Rede IoT',
        responsavel: 'user',
        passos: 'Tentativa de login com credenciais admin/admin no painel de administração.',
        impacto: 'Acesso não autorizado ao dispositivo, comprometimento da rede interna, espionagem.',
        recomendacao: 'Alterar credenciais padrão, implementar política de senhas fortes, isolar rede IoT.',
        fonte: 'Metasploit'
      }
    ]);
    
    console.log('\n✅ Banco de dados inicializado com sucesso!');
    console.log('\nUsuários criados:');
    console.log('- admin / admin (Administrador)');
    console.log('- user / user (Usuário Padrão)');
    
    rl.close();
    await client.close();
    
  } catch (error) {
    console.error('Erro ao inicializar banco de dados:', error);
    rl.close();
    process.exit(1);
  }
}

// Executar função principal
inicializarBancoDados();
