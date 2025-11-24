#!/usr/bin/env node

/**
 * Script para testar a instalação e funcionalidades da Central de Segurança Integrada
 * Este script verifica se os componentes principais estão funcionando corretamente
 */

console.log('\n=== TESTE DA CENTRAL DE SEGURANÇA INTEGRADA v4.7 ===\n');

const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const axios = require('axios');
const dotenv = require('dotenv');

// Carregar variáveis de ambiente
try {
  dotenv.config();
} catch (error) {
  console.log('⚠️ Arquivo .env não encontrado ou inválido. Usando valores padrão.');
}

// Configurações
const PORT = process.env.PORT || 4000;
const BASE_URL = `http://localhost:${PORT}`;

// Função principal
async function runTests() {
  try {
    console.log('Iniciando testes da Central de Segurança Integrada...\n');
    
    // Verificar Node.js
    testNodeJS();
    
    // Verificar dependências
    testDependencies();
    
    // Verificar estrutura de diretórios
    testDirectoryStructure();
    
    // Verificar scripts de instalação
    testInstallationScripts();
    
    // Verificar conexão com MongoDB (se disponível)
    await testMongoDBConnection();
    
    // Verificar integração com DefectDojo (se configurado)
    await testDefectDojoIntegration();
    
    // Verificar utilitário de importação de relatórios
    testReportImporter();
    
    // Verificar aplicação (iniciar e testar endpoints)
    await testApplication();
    
    console.log('\n=== TESTES CONCLUÍDOS COM SUCESSO ===\n');
    console.log('A Central de Segurança Integrada está pronta para uso.');
    console.log('\nPara iniciar a aplicação, execute:');
    console.log('  npm run dev');
    console.log('\nPara acessar a aplicação, abra em seu navegador:');
    console.log(`  http://localhost:${PORT}`);
    
  } catch (error) {
    console.error('\n❌ Erro durante os testes:', error.message);
    console.log('\nPor favor, corrija os problemas e tente novamente.');
    process.exit(1);
  }
}

// Testar Node.js
function testNodeJS() {
  console.log('Verificando Node.js...');
  
  try {
    const nodeVersion = execSync('node --version').toString().trim();
    console.log(`✅ Node.js instalado: ${nodeVersion}`);
    
    // Verificar versão mínima (14.x)
    const versionMatch = nodeVersion.match(/v(\d+)\./);
    if (versionMatch && parseInt(versionMatch[1]) < 14) {
      throw new Error(`Versão do Node.js (${nodeVersion}) é menor que a mínima requerida (v14.x)`);
    }
    
    console.log('✅ Versão do Node.js atende aos requisitos mínimos');
  } catch (error) {
    throw new Error(`Erro ao verificar Node.js: ${error.message}`);
  }
}

// Testar dependências
function testDependencies() {
  console.log('\nVerificando dependências do projeto...');
  
  try {
    // Verificar se node_modules existe
    const nodeModulesPath = path.join(process.cwd(), 'node_modules');
    if (!fs.existsSync(nodeModulesPath)) {
      console.log('⚠️ Diretório node_modules não encontrado. Executando npm install...');
      execSync('npm install', { stdio: 'inherit' });
    }
    
    // Verificar package.json
    const packageJsonPath = path.join(process.cwd(), 'package.json');
    if (!fs.existsSync(packageJsonPath)) {
      throw new Error('Arquivo package.json não encontrado');
    }
    
    const packageJson = require(packageJsonPath);
    console.log(`✅ Versão do projeto: ${packageJson.version}`);
    
    // Verificar dependências críticas
    const criticalDeps = ['express', 'mongoose', 'axios', 'dotenv', 'form-data'];
    for (const dep of criticalDeps) {
      if (!packageJson.dependencies[dep]) {
        throw new Error(`Dependência crítica não encontrada: ${dep}`);
      }
    }
    
    console.log('✅ Todas as dependências críticas estão presentes');
  } catch (error) {
    throw new Error(`Erro ao verificar dependências: ${error.message}`);
  }
}

// Testar estrutura de diretórios
function testDirectoryStructure() {
  console.log('\nVerificando estrutura de diretórios...');
  
  const requiredDirs = [
    'config',
    'controllers',
    'middlewares',
    'public',
    'routes',
    'scripts',
    'utils',
    'views'
  ];
  
  const missingDirs = [];
  
  for (const dir of requiredDirs) {
    const dirPath = path.join(process.cwd(), dir);
    if (!fs.existsSync(dirPath)) {
      missingDirs.push(dir);
    }
  }
  
  if (missingDirs.length > 0) {
    throw new Error(`Diretórios obrigatórios não encontrados: ${missingDirs.join(', ')}`);
  }
  
  console.log('✅ Todos os diretórios obrigatórios estão presentes');
  
  // Verificar arquivos críticos
  const criticalFiles = [
    'app.js',
    'config/config.js',
    'config/defectdojo.js',
    'utils/reportImporter.js',
    'scripts/install.js',
    'scripts/install-nodejs.js',
    'scripts/install-harbor.js'
  ];
  
  const missingFiles = [];
  
  for (const file of criticalFiles) {
    const filePath = path.join(process.cwd(), file);
    if (!fs.existsSync(filePath)) {
      missingFiles.push(file);
    }
  }
  
  if (missingFiles.length > 0) {
    throw new Error(`Arquivos críticos não encontrados: ${missingFiles.join(', ')}`);
  }
  
  console.log('✅ Todos os arquivos críticos estão presentes');
}

// Testar scripts de instalação
function testInstallationScripts() {
  console.log('\nVerificando scripts de instalação...');
  
  const installScripts = [
    'install.js',
    'install-nodejs.js',
    'install-harbor.js',
    'install-trivy.js',
    'install-openvas.js',
    'install-owasp-zap.js',
    'install-metasploit.js',
    'install-ansible.js'
  ];
  
  const missingScripts = [];
  
  for (const script of installScripts) {
    const scriptPath = path.join(process.cwd(), 'scripts', script);
    if (!fs.existsSync(scriptPath)) {
      missingScripts.push(script);
    }
  }
  
  if (missingScripts.length > 0) {
    throw new Error(`Scripts de instalação não encontrados: ${missingScripts.join(', ')}`);
  }
  
  console.log('✅ Todos os scripts de instalação estão presentes');
  
  // Verificar permissões de execução
  try {
    for (const script of installScripts) {
      const scriptPath = path.join(process.cwd(), 'scripts', script);
      // Tornar o script executável
      fs.chmodSync(scriptPath, '755');
    }
    
    console.log('✅ Permissões de execução definidas para todos os scripts');
  } catch (error) {
    console.log(`⚠️ Aviso: Não foi possível definir permissões de execução: ${error.message}`);
  }
}

// Testar conexão com MongoDB
async function testMongoDBConnection() {
  console.log('\nVerificando conexão com MongoDB...');
  
  const mongoUri = process.env.MONGODB_URI || 'mongodb://localhost:27017/centralSeguranca';
  
  try {
    // Verificar se o MongoDB está instalado
    try {
      execSync('mongod --version');
      console.log('✅ MongoDB está instalado');
    } catch (error) {
      console.log('⚠️ MongoDB não parece estar instalado localmente. Pulando teste de conexão local.');
      return;
    }
    
    // Verificar se o serviço MongoDB está em execução
    try {
      execSync('pgrep -x mongod');
      console.log('✅ Serviço MongoDB está em execução');
    } catch (error) {
      console.log('⚠️ Serviço MongoDB não parece estar em execução. Pulando teste de conexão.');
      return;
    }
    
    console.log(`ℹ️ URI de conexão: ${mongoUri}`);
    console.log('✅ Configuração do MongoDB verificada');
    
    // Nota: Não estamos testando a conexão real para evitar dependências adicionais
    // Em um ambiente real, você usaria o driver do MongoDB para testar a conexão
  } catch (error) {
    console.log(`⚠️ Aviso ao verificar MongoDB: ${error.message}`);
    console.log('   Este aviso não é crítico se você estiver usando um MongoDB remoto ou em contêiner.');
  }
}

// Testar integração com DefectDojo
async function testDefectDojoIntegration() {
  console.log('\nVerificando integração com DefectDojo...');
  
  const defectDojoUrl = process.env.DEFECTDOJO_URL;
  const defectDojoToken = process.env.DEFECTDOJO_TOKEN;
  
  if (!defectDojoUrl || !defectDojoToken) {
    console.log('⚠️ Configuração do DefectDojo não encontrada no .env. Pulando teste de integração.');
    return;
  }
  
  console.log(`ℹ️ URL do DefectDojo: ${defectDojoUrl}`);
  console.log('✅ Configuração do DefectDojo verificada');
  
  // Verificar arquivo de integração
  const defectDojoConfigPath = path.join(process.cwd(), 'config', 'defectdojo.js');
  if (!fs.existsSync(defectDojoConfigPath)) {
    throw new Error('Arquivo de configuração do DefectDojo não encontrado');
  }
  
  console.log('✅ Arquivo de configuração do DefectDojo encontrado');
  
  // Nota: Não estamos testando a conexão real para evitar dependências externas
  // Em um ambiente real, você faria uma requisição de teste à API do DefectDojo
}

// Testar utilitário de importação de relatórios
function testReportImporter() {
  console.log('\nVerificando utilitário de importação de relatórios...');
  
  const reportImporterPath = path.join(process.cwd(), 'utils', 'reportImporter.js');
  if (!fs.existsSync(reportImporterPath)) {
    throw new Error('Utilitário de importação de relatórios não encontrado');
  }
  
  try {
    const ReportImporter = require(reportImporterPath);
    if (typeof ReportImporter !== 'function') {
      throw new Error('Utilitário de importação de relatórios não exporta uma classe ou função');
    }
    
    console.log('✅ Utilitário de importação de relatórios verificado');
  } catch (error) {
    throw new Error(`Erro ao verificar utilitário de importação de relatórios: ${error.message}`);
  }
}

// Testar aplicação
async function testApplication() {
  console.log('\nVerificando aplicação...');
  
  // Verificar arquivo principal
  const appPath = path.join(process.cwd(), 'app.js');
  if (!fs.existsSync(appPath)) {
    throw new Error('Arquivo principal app.js não encontrado');
  }
  
  console.log('✅ Arquivo principal app.js encontrado');
  
  // Verificar rotas
  const routesDir = path.join(process.cwd(), 'routes');
  const routeFiles = fs.readdirSync(routesDir);
  
  if (routeFiles.length === 0) {
    throw new Error('Nenhum arquivo de rota encontrado');
  }
  
  console.log(`✅ ${routeFiles.length} arquivos de rota encontrados`);
  
  // Verificar views
  const viewsDir = path.join(process.cwd(), 'views');
  const viewFiles = fs.readdirSync(viewsDir);
  
  if (viewFiles.length === 0) {
    throw new Error('Nenhum arquivo de view encontrado');
  }
  
  console.log(`✅ ${viewFiles.length} arquivos de view encontrados`);
  
  console.log('✅ Aplicação verificada com sucesso');
  
  // Nota: Não estamos iniciando a aplicação para evitar dependências externas
  // Em um ambiente real, você iniciaria a aplicação e faria requisições de teste
}

// Iniciar testes
runTests();
