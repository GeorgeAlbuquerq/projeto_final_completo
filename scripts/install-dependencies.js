#!/usr/bin/env node

/**
 * Script para instalação de todas as dependências necessárias
 * Este script automatiza a instalação de todas as dependências do projeto
 */

console.log('\n=== INSTALAÇÃO DE DEPENDÊNCIAS ===\n');

const { execSync } = require('child_process');
const os = require('os');
const fs = require('fs');
const path = require('path');
const readline = require('readline');

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout
});

// Função principal
async function installDependencies() {
  try {
    console.log('Verificando ambiente...');
    const nodeVersion = execSync('node --version').toString().trim();
    console.log(`✅ Node.js ${nodeVersion} instalado`);
    
    const npmVersion = execSync('npm --version').toString().trim();
    console.log(`✅ npm ${npmVersion} instalado`);
    
    console.log('\nInstalando dependências do projeto...');
    execSync('npm install', { stdio: 'inherit' });
    console.log('✅ Dependências principais instaladas com sucesso');
    
    // Perguntar sobre componentes opcionais
    const installOptional = await question('\nDeseja instalar componentes opcionais? (MongoDB, Trivy, Ansible) (s/n) [s]: ', 's');
    if (installOptional.toLowerCase() === 's') {
      await installOptionalComponents();
    }
    
    console.log('\n=== INSTALAÇÃO CONCLUÍDA COM SUCESSO ===');
    console.log('\nPara iniciar a aplicação, execute:');
    console.log('  npm run dev');
    
    rl.close();
  } catch (error) {
    console.error('\n❌ Erro durante a instalação:', error.message);
    console.log('\nPor favor, corrija o erro e tente novamente.');
    rl.close();
    process.exit(1);
  }
}

// Instalar componentes opcionais
async function installOptionalComponents() {
  // MongoDB
  const installMongoDB = await question('Instalar MongoDB? (s/n) [s]: ', 's');
  if (installMongoDB.toLowerCase() === 's') {
    await installMongo();
  }
  
  // Trivy
  const installTrivy = await question('Instalar Trivy Scanner? (s/n) [s]: ', 's');
  if (installTrivy.toLowerCase() === 's') {
    console.log('\nExecutando script de instalação do Trivy...');
    execSync('node scripts/install-trivy.js', { stdio: 'inherit' });
  }
  
  // Ansible
  const installAnsible = await question('Instalar Ansible? (s/n) [s]: ', 's');
  if (installAnsible.toLowerCase() === 's') {
    console.log('\nExecutando script de instalação do Ansible...');
    execSync('node scripts/install-ansible.js', { stdio: 'inherit' });
  }
}

// Instalar MongoDB
async function installMongo() {
  try {
    console.log('\nInstalando MongoDB...');
    
    const platform = os.platform();
    
    if (platform === 'linux') {
      // Detectar distribuição
      const osRelease = fs.readFileSync('/etc/os-release', 'utf8');
      const idMatch = osRelease.match(/^ID=(.*)$/m);
      const id = idMatch ? idMatch[1].replace(/"/g, '') : '';
      
      console.log(`Distribuição Linux detectada: ${id}`);
      
      if (id === 'ubuntu' || id === 'debian') {
        // Ubuntu/Debian
        console.log('Instalando MongoDB no Ubuntu/Debian...');
        execSync('sudo apt-get update', { stdio: 'inherit' });
        execSync('sudo apt-get install -y gnupg curl', { stdio: 'inherit' });
        execSync('curl -fsSL https://pgp.mongodb.com/server-6.0.asc | sudo gpg -o /usr/share/keyrings/mongodb-server-6.0.gpg --dearmor', { stdio: 'inherit' });
        
        const codename = execSync('lsb_release -cs').toString().trim();
        execSync(`echo "deb [ arch=amd64,arm64 signed-by=/usr/share/keyrings/mongodb-server-6.0.gpg ] https://repo.mongodb.org/apt/ubuntu ${codename}/mongodb-org/6.0 multiverse" | sudo tee /etc/apt/sources.list.d/mongodb-org-6.0.list`, { stdio: 'inherit' });
        
        execSync('sudo apt-get update', { stdio: 'inherit' });
        execSync('sudo apt-get install -y mongodb-org', { stdio: 'inherit' });
        execSync('sudo systemctl enable mongod', { stdio: 'inherit' });
        execSync('sudo systemctl start mongod', { stdio: 'inherit' });
      } else if (id === 'centos' || id === 'rhel' || id === 'fedora') {
        // CentOS/RHEL/Fedora
        console.log('Instalando MongoDB no CentOS/RHEL/Fedora...');
        
        // Criar arquivo de repositório
        const repoContent = `[mongodb-org-6.0]
name=MongoDB Repository
baseurl=https://repo.mongodb.org/yum/redhat/$releasever/mongodb-org/6.0/x86_64/
gpgcheck=1
enabled=1
gpgkey=https://www.mongodb.org/static/pgp/server-6.0.asc`;
        
        fs.writeFileSync('/tmp/mongodb-org-6.0.repo', repoContent);
        execSync('sudo mv /tmp/mongodb-org-6.0.repo /etc/yum.repos.d/', { stdio: 'inherit' });
        
        execSync('sudo yum install -y mongodb-org', { stdio: 'inherit' });
        execSync('sudo systemctl enable mongod', { stdio: 'inherit' });
        execSync('sudo systemctl start mongod', { stdio: 'inherit' });
      } else {
        console.log('Distribuição não suportada para instalação automatizada do MongoDB.');
        console.log('Por favor, instale o MongoDB manualmente seguindo as instruções em:');
        console.log('  https://www.mongodb.com/docs/manual/administration/install-on-linux/');
        return;
      }
    } else if (platform === 'darwin') {
      // macOS
      console.log('Instalando MongoDB no macOS...');
      
      // Verificar se o Homebrew está instalado
      try {
        execSync('brew --version');
      } catch (error) {
        console.log('Homebrew não encontrado. Instalando Homebrew...');
        execSync('/bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"', { stdio: 'inherit' });
      }
      
      // Instalar MongoDB via Homebrew
      execSync('brew tap mongodb/brew', { stdio: 'inherit' });
      execSync('brew install mongodb-community', { stdio: 'inherit' });
      execSync('brew services start mongodb-community', { stdio: 'inherit' });
    } else if (platform === 'win32') {
      // Windows
      console.log('Instalando MongoDB no Windows...');
      console.log('Baixando instalador do MongoDB...');
      
      const downloadDir = path.join(os.homedir(), 'Downloads');
      const mongoMsi = path.join(downloadDir, 'mongodb.msi');
      
      execSync(`curl -L -o "${mongoMsi}" https://fastdl.mongodb.org/windows/mongodb-windows-x86_64-6.0.6-signed.msi`, { stdio: 'inherit' });
      
      console.log('Executando instalador do MongoDB...');
      execSync(`msiexec /i "${mongoMsi}" /quiet /qn /norestart ADDLOCAL="ServerNoService,Client,MonitoringTools,ImportExportTools,MiscellaneousTools"`, { stdio: 'inherit' });
      
      console.log('Criando diretório de dados...');
      execSync('mkdir -p "C:\\data\\db"', { stdio: 'inherit' });
      
      console.log('Limpando arquivos temporários...');
      fs.unlinkSync(mongoMsi);
      
      console.log('\nPara iniciar o MongoDB, execute:');
      console.log('  "C:\\Program Files\\MongoDB\\Server\\6.0\\bin\\mongod.exe" --dbpath="C:\\data\\db"');
    } else {
      console.log('Sistema operacional não suportado para instalação automatizada do MongoDB.');
      console.log('Por favor, instale o MongoDB manualmente seguindo as instruções em:');
      console.log('  https://www.mongodb.com/docs/manual/installation/');
      return;
    }
    
    console.log('✅ MongoDB instalado com sucesso');
    
    // Inicializar banco de dados
    const initDb = await question('\nDeseja inicializar o banco de dados com dados de exemplo? (s/n) [s]: ', 's');
    if (initDb.toLowerCase() === 's') {
      console.log('\nExecutando script de inicialização do banco de dados...');
      execSync('node scripts/init-mongodb.js', { stdio: 'inherit' });
    }
  } catch (error) {
    console.error(`\n❌ Erro durante a instalação do MongoDB: ${error.message}`);
    console.log('\nPor favor, tente instalar o MongoDB manualmente seguindo as instruções em:');
    console.log('  https://www.mongodb.com/docs/manual/installation/');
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

// Iniciar instalação
installDependencies();
