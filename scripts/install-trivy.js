#!/usr/bin/env node

/**
 * Script para instalação do Trivy Scanner
 * Este script automatiza a instalação do Trivy Scanner em diferentes sistemas operacionais
 */

console.log('\n=== INSTALAÇÃO DO TRIVY SCANNER ===\n');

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
async function installTrivy() {
  try {
    console.log('Detectando sistema operacional...');
    const platform = os.platform();
    const release = os.release();
    
    console.log(`Sistema detectado: ${platform} (${release})`);
    
    // Verificar se o Trivy já está instalado
    try {
      const trivyVersion = execSync('trivy --version').toString().trim();
      console.log(`\nTrivy Scanner já está instalado: ${trivyVersion}`);
      
      const reinstall = await question('Deseja reinstalar? (s/n) [n]: ', 'n');
      if (reinstall.toLowerCase() !== 's') {
        console.log('Instalação cancelada pelo usuário.');
        rl.close();
        return;
      }
    } catch (error) {
      // Trivy não está instalado, continuar com a instalação
    }
    
    console.log('\nIniciando instalação do Trivy Scanner...');
    
    // Instalar com base no sistema operacional
    if (platform === 'linux') {
      await installOnLinux();
    } else if (platform === 'darwin') {
      await installOnMacOS();
    } else if (platform === 'win32') {
      await installOnWindows();
    } else {
      throw new Error(`Sistema operacional não suportado: ${platform}`);
    }
    
    // Verificar instalação
    const trivyVersion = execSync('trivy --version').toString().trim();
    console.log(`\n✅ Trivy Scanner instalado com sucesso: ${trivyVersion}`);
    
    // Atualizar banco de vulnerabilidades
    console.log('\nAtualizando banco de dados de vulnerabilidades...');
    execSync('trivy image --download-db-only', { stdio: 'inherit' });
    console.log('✅ Banco de dados atualizado com sucesso');
    
    // Configurar caminho no .env
    updateEnvFile();
    
    console.log('\n=== INSTALAÇÃO CONCLUÍDA COM SUCESSO ===');
    console.log('\nPara verificar a instalação, execute:');
    console.log('  trivy --version');
    console.log('\nPara escanear uma imagem Docker, execute:');
    console.log('  trivy image nome-da-imagem');
    
    rl.close();
  } catch (error) {
    console.error('\n❌ Erro durante a instalação:', error.message);
    console.log('\nPor favor, tente instalar manualmente seguindo as instruções em:');
    console.log('  https://aquasecurity.github.io/trivy/latest/getting-started/installation/');
    rl.close();
    process.exit(1);
  }
}

// Instalar no Linux
async function installOnLinux() {
  try {
    // Detectar distribuição
    const osRelease = fs.readFileSync('/etc/os-release', 'utf8');
    const idMatch = osRelease.match(/^ID=(.*)$/m);
    const id = idMatch ? idMatch[1].replace(/"/g, '') : '';
    
    console.log(`Distribuição Linux detectada: ${id}`);
    
    if (id === 'ubuntu' || id === 'debian') {
      // Ubuntu/Debian
      console.log('Instalando no Ubuntu/Debian...');
      execSync('sudo apt-get update', { stdio: 'inherit' });
      execSync('sudo apt-get install -y wget apt-transport-https gnupg lsb-release', { stdio: 'inherit' });
      execSync('wget -qO - https://aquasecurity.github.io/trivy-repo/deb/public.key | sudo apt-key add -', { stdio: 'inherit' });
      execSync(`echo deb https://aquasecurity.github.io/trivy-repo/deb $(lsb_release -sc) main | sudo tee -a /etc/apt/sources.list.d/trivy.list`, { stdio: 'inherit' });
      execSync('sudo apt-get update', { stdio: 'inherit' });
      execSync('sudo apt-get install -y trivy', { stdio: 'inherit' });
    } else if (id === 'centos' || id === 'rhel' || id === 'fedora') {
      // CentOS/RHEL/Fedora
      console.log('Instalando no CentOS/RHEL/Fedora...');
      execSync('sudo rpm -ivh https://github.com/aquasecurity/trivy/releases/download/v0.38.0/trivy_0.38.0_Linux-64bit.rpm', { stdio: 'inherit' });
    } else if (id === 'alpine') {
      // Alpine
      console.log('Instalando no Alpine...');
      execSync('sudo apk add --no-cache trivy', { stdio: 'inherit' });
    } else {
      // Instalação genérica para Linux
      console.log('Usando instalação genérica para Linux...');
      execSync('curl -sfL https://raw.githubusercontent.com/aquasecurity/trivy/main/contrib/install.sh | sudo sh -s -- -b /usr/local/bin', { stdio: 'inherit' });
    }
  } catch (error) {
    throw new Error(`Falha ao instalar no Linux: ${error.message}`);
  }
}

// Instalar no macOS
async function installOnMacOS() {
  try {
    console.log('Instalando no macOS...');
    
    // Verificar se o Homebrew está instalado
    try {
      execSync('brew --version');
    } catch (error) {
      console.log('Homebrew não encontrado. Instalando Homebrew...');
      execSync('/bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"', { stdio: 'inherit' });
    }
    
    // Instalar Trivy via Homebrew
    execSync('brew install aquasecurity/trivy/trivy', { stdio: 'inherit' });
  } catch (error) {
    throw new Error(`Falha ao instalar no macOS: ${error.message}`);
  }
}

// Instalar no Windows
async function installOnWindows() {
  try {
    console.log('Instalando no Windows...');
    
    // Verificar se o Chocolatey está instalado
    let hasChocolatey = false;
    try {
      execSync('choco --version');
      hasChocolatey = true;
    } catch (error) {
      console.log('Chocolatey não encontrado.');
    }
    
    if (hasChocolatey) {
      // Instalar via Chocolatey
      execSync('choco install trivy -y', { stdio: 'inherit' });
    } else {
      // Baixar e instalar manualmente
      console.log('Baixando instalador do Trivy...');
      const downloadDir = path.join(os.homedir(), 'Downloads');
      const trivyZip = path.join(downloadDir, 'trivy.zip');
      
      execSync(`curl -L -o "${trivyZip}" https://github.com/aquasecurity/trivy/releases/download/v0.38.0/trivy_0.38.0_windows-64bit.zip`, { stdio: 'inherit' });
      
      console.log('Extraindo arquivos...');
      execSync(`powershell -command "Expand-Archive -Path '${trivyZip}' -DestinationPath 'C:\\Program Files\\Trivy' -Force"`, { stdio: 'inherit' });
      
      console.log('Adicionando ao PATH...');
      execSync('setx /M PATH "%PATH%;C:\\Program Files\\Trivy"', { stdio: 'inherit' });
      
      console.log('Limpando arquivos temporários...');
      fs.unlinkSync(trivyZip);
    }
  } catch (error) {
    throw new Error(`Falha ao instalar no Windows: ${error.message}`);
  }
}

// Atualizar arquivo .env
function updateEnvFile() {
  try {
    const envPath = path.join(process.cwd(), '.env');
    
    // Verificar se o arquivo .env existe
    if (!fs.existsSync(envPath)) {
      console.log('Arquivo .env não encontrado. Criando novo arquivo...');
      fs.writeFileSync(envPath, '# Configurações da Central de Segurança Integrada\n\n');
    }
    
    // Ler conteúdo atual
    let envContent = fs.readFileSync(envPath, 'utf8');
    
    // Obter caminho do Trivy
    let trivyPath = '';
    try {
      trivyPath = execSync('which trivy').toString().trim();
    } catch (error) {
      // No Windows, tentar encontrar no Program Files
      if (os.platform() === 'win32') {
        trivyPath = 'C:\\Program Files\\Trivy\\trivy.exe';
      } else {
        trivyPath = '/usr/local/bin/trivy';
      }
    }
    
    // Atualizar ou adicionar configuração do Trivy
    if (envContent.includes('TRIVY_PATH=')) {
      envContent = envContent.replace(/TRIVY_PATH=.*$/m, `TRIVY_PATH=${trivyPath}`);
    } else {
      envContent += `\n# Configurações do Trivy\nTRIVY_PATH=${trivyPath}\n`;
    }
    
    // Salvar arquivo atualizado
    fs.writeFileSync(envPath, envContent);
    console.log(`✅ Arquivo .env atualizado com o caminho do Trivy: ${trivyPath}`);
  } catch (error) {
    console.error(`⚠️ Aviso: Não foi possível atualizar o arquivo .env: ${error.message}`);
    console.log('Por favor, atualize manualmente o caminho do Trivy no arquivo .env');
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
installTrivy();
