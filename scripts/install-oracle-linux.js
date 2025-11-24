#!/usr/bin/env node

/**
 * Script de instalação para Oracle Linux 8
 * Este script automatiza a instalação da Central de Segurança Integrada em sistemas Oracle Linux 8
 */

console.log('\n=== INSTALAÇÃO DA CENTRAL DE SEGURANÇA INTEGRADA PARA ORACLE LINUX 8 ===\n');

const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const readline = require('readline');
const os = require('os');

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout
});

// Função principal
async function installSystem() {
  try {
    console.log('Bem-vindo ao instalador específico para Oracle Linux 8\n');
    console.log('Este script irá guiá-lo através do processo de instalação da Central de Segurança Integrada.');
    console.log('Ele foi otimizado para resolver problemas comuns em sistemas Oracle Linux 8.\n');
    
    // Verificar ambiente
    await checkEnvironment();
    
    // Configurar Node.js
    await setupNodejs();
    
    // Configurar MongoDB
    await setupMongoDB();
    
    // Instalar dependências do Node.js
    await installNodeDependencies();
    
    // Configurar ambiente
    await setupEnvironment();
    
    // Oferecer instalação de componentes opcionais
    await installOptionalComponents();
    
    // Inicializar banco de dados
    await initializeDatabase();
    
    // Configurar serviço
    await setupService();
    
    // Finalizar instalação
    console.log('\n=== INSTALAÇÃO CONCLUÍDA COM SUCESSO ===\n');
    console.log('Para iniciar a aplicação, execute:');
    console.log('  npm run dev');
    console.log('\nPara acessar a aplicação, abra em seu navegador:');
    console.log('  http://localhost:4000');
    console.log('\nCredenciais padrão:');
    console.log('  Usuário: admin');
    console.log('  Senha: admin');
    
    rl.close();
  } catch (error) {
    console.error('\n❌ Erro durante a instalação:', error.message);
    console.log('\nPor favor, consulte o arquivo INSTALACAO_ORACLE_LINUX.md para instruções detalhadas de instalação manual.');
    rl.close();
    process.exit(1);
  }
}

// Verificar ambiente
async function checkEnvironment() {
  console.log('Verificando ambiente...\n');
  
  // Verificar se é Oracle Linux
  try {
    const osRelease = fs.readFileSync('/etc/os-release', 'utf8');
    if (!osRelease.includes('Oracle Linux') && !osRelease.includes('RHEL') && !osRelease.includes('CentOS')) {
      console.log('⚠️ Aviso: Este script foi otimizado para Oracle Linux 8.');
      console.log('Seu sistema parece ser diferente, mas tentaremos continuar.');
      
      const proceed = await question('Deseja continuar mesmo assim? (s/n) [n]: ', 'n');
      if (proceed.toLowerCase() !== 's') {
        throw new Error('Instalação cancelada pelo usuário');
      }
    } else {
      console.log('✅ Sistema Oracle Linux/RHEL/CentOS detectado');
    }
  } catch (error) {
    if (error.message === 'Instalação cancelada pelo usuário') {
      throw error;
    }
    console.log('⚠️ Não foi possível determinar a distribuição Linux.');
    const proceed = await question('Deseja continuar mesmo assim? (s/n) [n]: ', 'n');
    if (proceed.toLowerCase() !== 's') {
      throw new Error('Instalação cancelada pelo usuário');
    }
  }
  
  // Verificar ferramentas básicas
  try {
    console.log('Verificando ferramentas básicas...');
    
    // Verificar unzip
    try {
      execSync('unzip -v');
      console.log('✅ unzip está instalado');
    } catch (error) {
      console.log('Instalando unzip...');
      execSync('sudo dnf install -y unzip', { stdio: 'inherit' });
    }
    
    // Verificar zip
    try {
      execSync('zip -v');
      console.log('✅ zip está instalado');
    } catch (error) {
      console.log('Instalando zip...');
      execSync('sudo dnf install -y zip', { stdio: 'inherit' });
    }
    
    // Verificar curl
    try {
      execSync('curl --version');
      console.log('✅ curl está instalado');
    } catch (error) {
      console.log('Instalando curl...');
      execSync('sudo dnf install -y curl', { stdio: 'inherit' });
    }
  } catch (error) {
    console.error(`⚠️ Erro ao verificar/instalar ferramentas básicas: ${error.message}`);
    console.log('Por favor, instale manualmente: unzip, zip, curl');
  }
  
  console.log('\nAmbiente verificado com sucesso.\n');
}

// Configurar Node.js
async function setupNodejs() {
  console.log('Configurando Node.js...\n');
  
  // Verificar se o Node.js já está instalado
  let nodeInstalled = false;
  let nodeVersion = '';
  try {
    nodeVersion = execSync('node --version').toString().trim();
    console.log(`Node.js já está instalado: ${nodeVersion}`);
    nodeInstalled = true;
    
    // Verificar versão mínima (14.x)
    const versionMatch = nodeVersion.match(/v(\d+)\./);
    if (versionMatch && parseInt(versionMatch[1]) < 14) {
      console.log('⚠️ Aviso: A versão do Node.js é inferior a 14.x.');
      console.log('Recomendamos atualizar para a versão 20.x para melhor compatibilidade.');
      
      const upgrade = await question('Deseja remover a versão atual e instalar a versão 20.x? (s/n) [s]: ', 's');
      if (upgrade.toLowerCase() === 's') {
        nodeInstalled = false;
      }
    } else if (versionMatch && parseInt(versionMatch[1]) >= 14) {
      console.log('✅ Versão do Node.js é compatível');
      
      // Verificar se há conflitos de pacotes
      try {
        execSync('npm --version');
        console.log('✅ npm está funcionando corretamente');
      } catch (error) {
        console.log('⚠️ Detectado problema com npm. Recomendamos reinstalar o Node.js.');
        const reinstall = await question('Deseja remover a versão atual e reinstalar o Node.js? (s/n) [s]: ', 's');
        if (reinstall.toLowerCase() === 's') {
          nodeInstalled = false;
        }
      }
    }
  } catch (error) {
    console.log('Node.js não está instalado.');
    nodeInstalled = false;
  }
  
  // Instalar ou reinstalar Node.js se necessário
  if (!nodeInstalled) {
    console.log('Instalando Node.js 20.x...');
    
    // Perguntar qual método de instalação usar
    console.log('\nExistem dois métodos para instalar o Node.js no Oracle Linux 8:');
    console.log('1. Usando módulos DNF (recomendado)');
    console.log('2. Usando o repositório NodeSource');
    
    const method = await question('Qual método deseja usar? (1/2) [1]: ', '1');
    
    try {
      // Remover instalações existentes para evitar conflitos
      console.log('Removendo instalações existentes do Node.js...');
      try {
        execSync('sudo dnf remove -y nodejs npm nodejs-docs nodejs-full-i18n', { stdio: 'inherit' });
      } catch (error) {
        // Ignorar erros se os pacotes não estiverem instalados
      }
      
      try {
        execSync('sudo dnf module reset nodejs -y', { stdio: 'inherit' });
      } catch (error) {
        // Ignorar erros se o módulo não estiver habilitado
      }
      
      // Limpar cache
      console.log('Limpando cache do DNF...');
      execSync('sudo dnf clean all', { stdio: 'inherit' });
      
      if (method === '1') {
        // Método 1: Usando módulos DNF
        console.log('Instalando Node.js via módulos DNF...');
        execSync('sudo dnf module enable nodejs:20 -y', { stdio: 'inherit' });
        execSync('sudo dnf module install nodejs:20 -y', { stdio: 'inherit' });
      } else {
        // Método 2: Usando o repositório NodeSource
        console.log('Instalando Node.js via repositório NodeSource...');
        execSync('curl -fsSL https://rpm.nodesource.com/setup_20.x | sudo bash -', { stdio: 'inherit' });
        execSync('sudo dnf install -y nodejs', { stdio: 'inherit' });
      }
      
      // Verificar instalação
      nodeVersion = execSync('node --version').toString().trim();
      const npmVersion = execSync('npm --version').toString().trim();
      
      console.log(`✅ Node.js instalado com sucesso: ${nodeVersion}`);
      console.log(`✅ npm instalado com sucesso: ${npmVersion}`);
    } catch (error) {
      throw new Error(`Falha ao instalar Node.js: ${error.message}`);
    }
  }
  
  console.log('\nNode.js configurado com sucesso.\n');
}

// Configurar MongoDB
async function setupMongoDB() {
  console.log('Configurando MongoDB...\n');
  
  // Verificar se o MongoDB já está instalado
  let mongoInstalled = false;
  try {
    execSync('mongod --version');
    console.log('MongoDB já está instalado.');
    mongoInstalled = true;
    
    // Verificar se o serviço está em execução
    try {
      execSync('systemctl is-active --quiet mongod');
      console.log('✅ Serviço MongoDB está em execução');
    } catch (error) {
      console.log('⚠️ Serviço MongoDB não está em execução.');
      console.log('Iniciando serviço MongoDB...');
      try {
        execSync('sudo systemctl start mongod', { stdio: 'inherit' });
        execSync('sudo systemctl enable mongod', { stdio: 'inherit' });
        console.log('✅ Serviço MongoDB iniciado e habilitado');
      } catch (mongoError) {
        console.error(`⚠️ Erro ao iniciar MongoDB: ${mongoError.message}`);
        console.log('Verificando diretório de dados...');
        
        // Verificar e corrigir permissões do diretório de dados
        try {
          execSync('sudo mkdir -p /var/lib/mongo', { stdio: 'inherit' });
          execSync('sudo chown -R mongod:mongod /var/lib/mongo', { stdio: 'inherit' });
          execSync('sudo chmod 755 /var/lib/mongo', { stdio: 'inherit' });
          execSync('sudo systemctl start mongod', { stdio: 'inherit' });
          console.log('✅ Serviço MongoDB iniciado após correção de permissões');
        } catch (permError) {
          console.error(`⚠️ Erro ao corrigir permissões: ${permError.message}`);
          const proceed = await question('Deseja continuar mesmo sem o MongoDB? (s/n) [n]: ', 'n');
          if (proceed.toLowerCase() !== 's') {
            throw new Error('MongoDB é necessário para a aplicação funcionar corretamente');
          }
        }
      }
    }
  } catch (error) {
    if (error.message.includes('MongoDB é necessário')) {
      throw error;
    }
    console.log('MongoDB não está instalado.');
    mongoInstalled = false;
  }
  
  // Instalar MongoDB se necessário
  if (!mongoInstalled) {
    const installMongo = await question('Deseja instalar o MongoDB? (s/n) [s]: ', 's');
    if (installMongo.toLowerCase() === 's') {
      console.log('Instalando MongoDB...');
      
      try {
        // Criar arquivo de repositório
        console.log('Configurando repositório MongoDB...');
        execSync(`sudo tee /etc/yum.repos.d/mongodb-org-4.4.repo << EOF
[mongodb-org-4.4]
name=MongoDB Repository
baseurl=https://repo.mongodb.org/yum/redhat/\$releasever/mongodb-org/4.4/x86_64/
gpgcheck=1
enabled=1
gpgkey=https://www.mongodb.org/static/pgp/server-4.4.asc
EOF`, { stdio: 'inherit' });
        
        // Instalar MongoDB
        console.log('Instalando pacotes MongoDB...');
        execSync('sudo dnf install -y mongodb-org', { stdio: 'inherit' });
        
        // Iniciar e habilitar serviço
        console.log('Iniciando serviço MongoDB...');
        execSync('sudo systemctl start mongod', { stdio: 'inherit' });
        execSync('sudo systemctl enable mongod', { stdio: 'inherit' });
        
        console.log('✅ MongoDB instalado e configurado com sucesso');
      } catch (error) {
        console.error(`⚠️ Erro ao instalar MongoDB: ${error.message}`);
        const proceed = await question('Deseja continuar mesmo sem o MongoDB? (s/n) [n]: ', 'n');
        if (proceed.toLowerCase() !== 's') {
          throw new Error('MongoDB é necessário para a aplicação funcionar corretamente');
        }
      }
    } else {
      console.log('⚠️ Instalação do MongoDB ignorada pelo usuário.');
      console.log('A aplicação requer MongoDB para funcionar corretamente.');
      const proceed = await question('Deseja continuar mesmo sem o MongoDB? (s/n) [n]: ', 'n');
      if (proceed.toLowerCase() !== 's') {
        throw new Error('MongoDB é necessário para a aplicação funcionar corretamente');
      }
    }
  }
  
  console.log('\nMongoDB configurado com sucesso.\n');
}

// Instalar dependências do Node.js
async function installNodeDependencies() {
  console.log('Instalando dependências do Node.js...\n');
  
  const installDeps = await question('Deseja instalar as dependências do Node.js? (s/n) [s]: ', 's');
  if (installDeps.toLowerCase() !== 's') {
    console.log('Instalação de dependências ignorada pelo usuário.');
    return;
  }
  
  try {
    console.log('Instalando dependências...');
    execSync('npm install', { stdio: 'inherit' });
    console.log('✅ Dependências do Node.js instaladas com sucesso.');
  } catch (error) {
    throw new Error(`Falha ao instalar dependências do Node.js: ${error.message}`);
  }
}

// Configurar ambiente
async function setupEnvironment() {
  console.log('\nConfigurando ambiente...\n');
  
  // Verificar se o arquivo .env existe
  const envPath = path.join(process.cwd(), '.env');
  if (!fs.existsSync(envPath)) {
    console.log('Arquivo .env não encontrado. Criando novo arquivo...');
    
    // Obter configurações básicas
    const port = await question('Porta para a aplicação [4000]: ', '4000');
    const mongoUri = await question('URI de conexão com o MongoDB [mongodb://localhost:27017/centralSeguranca]: ', 'mongodb://localhost:27017/centralSeguranca');
    const sessionSecret = generateRandomString(32);
    
    // Criar arquivo .env
    const envContent = `# Configurações da Central de Segurança Integrada
# Gerado automaticamente em ${new Date().toISOString()}

# Configurações Básicas
PORT=${port}
NODE_ENV=development
MONGODB_URI=${mongoUri}
SESSION_SECRET=${sessionSecret}
LOG_LEVEL=info

# Configurações do DefectDojo
DEFECTDOJO_URL=https://defectdojo.example.com/api/v2
DEFECTDOJO_TOKEN=seu_token_api

# Configurações de Autenticação
USE_LDAP=false
LDAP_URL=ldap://ldap.example.com:389
LDAP_BASE_DN=dc=example,dc=com
LDAP_BIND_DN=
LDAP_BIND_CREDENTIALS=
`;
    
    fs.writeFileSync(envPath, envContent);
    console.log('✅ Arquivo .env criado com sucesso.');
  } else {
    console.log('✅ Arquivo .env encontrado.');
    
    const updateEnv = await question('Deseja atualizar o arquivo .env? (s/n) [n]: ', 'n');
    if (updateEnv.toLowerCase() === 's') {
      // Fazer backup do arquivo .env atual
      const backupPath = path.join(process.cwd(), '.env.backup');
      fs.copyFileSync(envPath, backupPath);
      console.log(`Backup do arquivo .env criado em ${backupPath}`);
      
      // Obter configurações básicas
      const envContent = fs.readFileSync(envPath, 'utf8');
      
      let port = '4000';
      const portMatch = envContent.match(/PORT=(\d+)/);
      if (portMatch) port = portMatch[1];
      
      let mongoUri = 'mongodb://localhost:27017/centralSeguranca';
      const mongoMatch = envContent.match(/MONGODB_URI=(.*)/);
      if (mongoMatch) mongoUri = mongoMatch[1];
      
      // Atualizar configurações
      const newPort = await question(`Porta para a aplicação [${port}]: `, port);
      const newMongoUri = await question(`URI de conexão com o MongoDB [${mongoUri}]: `, mongoUri);
      
      // Atualizar arquivo .env
      let newEnvContent = envContent;
      newEnvContent = newEnvContent.replace(/PORT=(\d+)/, `PORT=${newPort}`);
      newEnvContent = newEnvContent.replace(/MONGODB_URI=(.*)/, `MONGODB_URI=${newMongoUri}`);
      
      fs.writeFileSync(envPath, newEnvContent);
      console.log('✅ Arquivo .env atualizado com sucesso.');
    }
  }
  
  // Criar diretórios necessários
  const dirs = [
    path.join(process.cwd(), 'logs'),
    path.join(process.cwd(), 'uploads')
  ];
  
  for (const dir of dirs) {
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
      console.log(`✅ Diretório criado: ${dir}`);
    }
  }
  
  // Tornar scripts executáveis
  try {
    console.log('Tornando scripts executáveis...');
    execSync('chmod +x scripts/*.js', { stdio: 'inherit' });
    console.log('✅ Scripts tornados executáveis');
  } catch (error) {
    console.error(`⚠️ Aviso: Não foi possível tornar scripts executáveis: ${error.message}`);
  }
  
  console.log('\nAmbiente configurado com sucesso.\n');
}

// Instalar componentes opcionais
async function installOptionalComponents() {
  console.log('Instalação de componentes opcionais...\n');
  
  // OpenVAS
  const installOpenVAS = await question('Deseja instalar o OpenVAS? (s/n) [n]: ', 'n');
  if (installOpenVAS.toLowerCase() === 's') {
    await runScript('install-openvas.js');
  }
  
  // OWASP ZAP
  const installZAP = await question('Deseja instalar o OWASP ZAP? (s/n) [n]: ', 'n');
  if (installZAP.toLowerCase() === 's') {
    await runScript('install-owasp-zap.js');
  }
  
  // Metasploit
  const installMetasploit = await question('Deseja instalar o Metasploit? (s/n) [n]: ', 'n');
  if (installMetasploit.toLowerCase() === 's') {
    await runScript('install-metasploit.js');
  }
  
  // Trivy
  const installTrivy = await question('Deseja instalar o Trivy Scanner? (s/n) [n]: ', 'n');
  if (installTrivy.toLowerCase() === 's') {
    await runScript('install-trivy.js');
  }
  
  // Ansible
  const installAnsible = await question('Deseja instalar o Ansible? (s/n) [n]: ', 'n');
  if (installAnsible.toLowerCase() === 's') {
    await runScript('install-ansible.js');
  }
  
  // Wazuh
  const installWazuh = await question('Deseja instalar o Wazuh? (s/n) [n]: ', 'n');
  if (installWazuh.toLowerCase() === 's') {
    await runScript('install-wazuh.js');
  }
  
  console.log('\nInstalação de componentes opcionais concluída.\n');
}

// Inicializar banco de dados
async function initializeDatabase() {
  console.log('\nInicializando banco de dados...\n');
  
  const initDb = await question('Deseja inicializar o banco de dados com dados de exemplo? (s/n) [s]: ', 's');
  if (initDb.toLowerCase() !== 's') {
    console.log('Inicialização do banco de dados ignorada pelo usuário.');
    return;
  }
  
  try {
    await runScript('init-mongodb.js');
    console.log('✅ Banco de dados inicializado com sucesso.');
  } catch (error) {
    console.error(`⚠️ Aviso: Não foi possível inicializar o banco de dados: ${error.message}`);
    console.log('Você pode inicializar o banco de dados manualmente mais tarde.');
  }
}

// Configurar serviço
async function setupService() {
  console.log('\nConfigurando serviço...\n');
  
  const setupSvc = await question('Deseja configurar a aplicação como um serviço do sistema? (s/n) [n]: ', 'n');
  if (setupSvc.toLowerCase() !== 's') {
    console.log('Configuração de serviço ignorada pelo usuário.');
    return;
  }
  
  try {
    // Instalar PM2
    console.log('Instalando PM2...');
    execSync('sudo npm install -g pm2', { stdio: 'inherit' });
    
    // Criar serviço
    console.log('Configurando serviço com PM2...');
    execSync('pm2 start app.js --name "centraldeseguranca"', { stdio: 'inherit' });
    execSync('pm2 save', { stdio: 'inherit' });
    
    // Configurar inicialização automática
    console.log('Configurando inicialização automática...');
    const startupCommand = execSync('pm2 startup').toString();
    
    // Extrair comando sudo
    const sudoCommandMatch = startupCommand.match(/sudo\s+.+/);
    if (sudoCommandMatch) {
      const sudoCommand = sudoCommandMatch[0];
      execSync(sudoCommand, { stdio: 'inherit' });
      console.log('✅ Serviço configurado com sucesso');
    } else {
      console.log('⚠️ Não foi possível extrair o comando de startup. Execute manualmente:');
      console.log(startupCommand);
    }
  } catch (error) {
    console.error(`⚠️ Aviso: Não foi possível configurar o serviço: ${error.message}`);
    console.log('Você pode configurar o serviço manualmente mais tarde.');
  }
}

// Executar script
async function runScript(scriptName) {
  try {
    const scriptPath = path.join(process.cwd(), 'scripts', scriptName);
    if (!fs.existsSync(scriptPath)) {
      throw new Error(`Script não encontrado: ${scriptPath}`);
    }
    
    console.log(`\nExecutando script: ${scriptName}...\n`);
    execSync(`node ${scriptPath}`, { stdio: 'inherit' });
    return true;
  } catch (error) {
    throw new Error(`Falha ao executar script ${scriptName}: ${error.message}`);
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

// Gerar string aleatória
function generateRandomString(length) {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  let result = '';
  for (let i = 0; i < length; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
}

// Iniciar instalação
installSystem();
