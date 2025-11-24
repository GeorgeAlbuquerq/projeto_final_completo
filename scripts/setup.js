#!/usr/bin/env node

/**
 * Script de configuração automatizada para a Central de Segurança Integrada
 * Este script realiza a configuração inicial completa do sistema
 */

console.log('\n=== CENTRAL DE SEGURANÇA INTEGRADA v4.7 - CONFIGURAÇÃO INICIAL ===\n');

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');
const readline = require('readline');

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout
});

// Configurações padrão
const defaultConfig = {
  port: 4000,
  mongodbUri: 'mongodb://localhost:27017/centralSeguranca',
  sessionSecret: generateRandomString(32),
  defectDojoUrl: 'https://defectdojo.example.com/api/v2',
  defectDojoToken: '',
  ldapUrl: 'ldap://ldap.example.com:389',
  ldapBaseDn: 'dc=example,dc=com',
  trivyPath: '/usr/local/bin/trivy',
  ansiblePath: '/usr/bin/ansible',
  logLevel: 'info'
};

// Função principal
async function setup() {
  try {
    console.log('Verificando ambiente...');
    checkEnvironment();
    
    console.log('\nIniciando configuração...');
    const config = await promptConfig();
    
    console.log('\nCriando arquivo .env...');
    createEnvFile(config);
    
    console.log('\nInstalando dependências...');
    installDependencies();
    
    console.log('\nVerificando componentes opcionais...');
    await checkOptionalComponents();
    
    console.log('\nConfigurando banco de dados...');
    await setupDatabase(config);
    
    console.log('\n=== CONFIGURAÇÃO CONCLUÍDA COM SUCESSO ===');
    console.log('\nPara iniciar a aplicação, execute:');
    console.log('  npm run dev');
    console.log('\nAcesse a aplicação em:');
    console.log(`  http://localhost:${config.port}`);
    console.log('\nCredenciais padrão:');
    console.log('  Usuário: admin');
    console.log('  Senha: admin');
    
    rl.close();
  } catch (error) {
    console.error('\n❌ Erro durante a configuração:', error.message);
    console.log('\nPor favor, corrija o erro e tente novamente.');
    rl.close();
    process.exit(1);
  }
}

// Verificar ambiente
function checkEnvironment() {
  try {
    // Verificar Node.js
    const nodeVersion = execSync('node --version').toString().trim();
    console.log(`✅ Node.js ${nodeVersion} instalado`);
    
    // Verificar npm
    const npmVersion = execSync('npm --version').toString().trim();
    console.log(`✅ npm ${npmVersion} instalado`);
    
    // Verificar MongoDB (opcional)
    try {
      execSync('mongod --version');
      console.log('✅ MongoDB instalado');
    } catch (error) {
      console.log('⚠️ MongoDB não encontrado. Será necessário configurar um servidor MongoDB.');
    }
    
    // Verificar Trivy (opcional)
    try {
      execSync('trivy --version');
      console.log('✅ Trivy Scanner instalado');
    } catch (error) {
      console.log('⚠️ Trivy Scanner não encontrado. Funcionalidades de scan estarão limitadas.');
    }
    
    // Verificar Ansible (opcional)
    try {
      execSync('ansible --version');
      console.log('✅ Ansible instalado');
    } catch (error) {
      console.log('⚠️ Ansible não encontrado. Funcionalidades de correção automatizada estarão limitadas.');
    }
  } catch (error) {
    throw new Error(`Falha ao verificar ambiente: ${error.message}`);
  }
}

// Solicitar configurações ao usuário
async function promptConfig() {
  const config = { ...defaultConfig };
  
  console.log('\nInsira as configurações (pressione ENTER para usar o valor padrão):');
  
  config.port = await question(`Porta do servidor [${config.port}]: `, config.port);
  config.mongodbUri = await question(`URI do MongoDB [${config.mongodbUri}]: `, config.mongodbUri);
  config.defectDojoUrl = await question(`URL da API do DefectDojo [${config.defectDojoUrl}]: `, config.defectDojoUrl);
  config.defectDojoToken = await question('Token da API do DefectDojo: ', config.defectDojoToken);
  
  const useLdap = await question('Usar autenticação LDAP? (s/n) [n]: ', 'n');
  if (useLdap.toLowerCase() === 's') {
    config.ldapUrl = await question(`URL do servidor LDAP [${config.ldapUrl}]: `, config.ldapUrl);
    config.ldapBaseDn = await question(`DN base do LDAP [${config.ldapBaseDn}]: `, config.ldapBaseDn);
    config.ldapBindDn = await question('DN de bind do LDAP: ');
    config.ldapBindCredentials = await question('Senha de bind do LDAP: ');
  }
  
  return config;
}

// Criar arquivo .env
function createEnvFile(config) {
  const envContent = `# Configurações da Central de Segurança Integrada v4.7
# Gerado automaticamente em ${new Date().toISOString()}

# Configurações do servidor
PORT=${config.port}
NODE_ENV=production

# Configurações do banco de dados
MONGODB_URI=${config.mongodbUri}

# Configurações de sessão
SESSION_SECRET=${config.sessionSecret}

# Configurações do DefectDojo
DEFECTDOJO_URL=${config.defectDojoUrl}
DEFECTDOJO_TOKEN=${config.defectDojoToken}

# Configurações do LDAP
USE_LDAP=${config.ldapBindDn ? 'true' : 'false'}
LDAP_URL=${config.ldapUrl}
LDAP_BASE_DN=${config.ldapBaseDn}
${config.ldapBindDn ? `LDAP_BIND_DN=${config.ldapBindDn}` : '# LDAP_BIND_DN='}
${config.ldapBindCredentials ? `LDAP_BIND_CREDENTIALS=${config.ldapBindCredentials}` : '# LDAP_BIND_CREDENTIALS='}

# Configurações do Trivy
TRIVY_PATH=${config.trivyPath}

# Configurações do Ansible
ANSIBLE_PATH=${config.ansiblePath}

# Configurações de log
LOG_LEVEL=${config.logLevel}
`;

  fs.writeFileSync(path.join(process.cwd(), '.env'), envContent);
  console.log('✅ Arquivo .env criado com sucesso');
}

// Instalar dependências
function installDependencies() {
  try {
    console.log('Instalando dependências do npm...');
    execSync('npm install', { stdio: 'inherit' });
    console.log('✅ Dependências instaladas com sucesso');
  } catch (error) {
    throw new Error(`Falha ao instalar dependências: ${error.message}`);
  }
}

// Verificar componentes opcionais
async function checkOptionalComponents() {
  const installTrivy = await question('Deseja instalar o Trivy Scanner? (s/n) [n]: ', 'n');
  if (installTrivy.toLowerCase() === 's') {
    console.log('Executando script de instalação do Trivy...');
    execSync('node scripts/install-trivy.js', { stdio: 'inherit' });
  }
  
  const installAnsible = await question('Deseja instalar o Ansible? (s/n) [n]: ', 'n');
  if (installAnsible.toLowerCase() === 's') {
    console.log('Executando script de instalação do Ansible...');
    execSync('node scripts/install-ansible.js', { stdio: 'inherit' });
  }
}

// Configurar banco de dados
async function setupDatabase(config) {
  const initDb = await question('Deseja inicializar o banco de dados com dados de exemplo? (s/n) [s]: ', 's');
  if (initDb.toLowerCase() === 's') {
    console.log('Executando script de inicialização do banco de dados...');
    execSync(`node scripts/init-mongodb.js --uri="${config.mongodbUri}"`, { stdio: 'inherit' });
  }
}

// Função auxiliar para perguntas
function question(prompt, defaultValue = '') {
  return new Promise((resolve) => {
    rl.question(prompt, (answer) => {
      resolve(answer || defaultValue);
    });
  });
}

// Gerar string aleatória para secret
function generateRandomString(length) {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  let result = '';
  for (let i = 0; i < length; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
}

// Iniciar configuração
setup();
