#!/usr/bin/env node

/**
 * Script para instalação do Metasploit Framework
 * Este script automatiza a instalação do Metasploit Framework para testes de penetração
 */

console.log('\n=== INSTALAÇÃO DO METASPLOIT FRAMEWORK ===\n');

const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const readline = require('readline');
const os = require('os');
const https = require('https');
const http = require('http');

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout
});

// Função principal
async function installMetasploit() {
  try {
    console.log('Detectando sistema operacional...');
    const platform = os.platform();
    const release = os.release();
    
    console.log(`Sistema detectado: ${platform} (${release})`);
    
    // Verificar se o Metasploit já está instalado
    let msInstalled = false;
    try {
      const msfVersion = execSync('msfconsole -v').toString().trim();
      console.log(`\nMetasploit já está instalado: ${msfVersion}`);
      msInstalled = true;
      
      const reinstall = await question('Deseja reinstalar? (s/n) [n]: ', 'n');
      if (reinstall.toLowerCase() !== 's') {
        console.log('Instalação cancelada pelo usuário.');
        rl.close();
        return;
      }
    } catch (error) {
      // Metasploit não está instalado, continuar com a instalação
    }
    
    console.log('\nIniciando instalação do Metasploit Framework...');
    console.log('Nota: A instalação do Metasploit pode levar algum tempo.');
    
    // Aviso de segurança
    console.log('\n⚠️ AVISO DE SEGURANÇA:');
    console.log('O Metasploit Framework é uma ferramenta poderosa para testes de penetração.');
    console.log('Use-a apenas em ambientes autorizados e para fins legítimos de segurança.');
    console.log('O uso indevido pode violar leis e regulamentos.');
    
    const confirm = await question('\nDeseja continuar com a instalação? (s/n) [s]: ', 's');
    if (confirm.toLowerCase() !== 's') {
      console.log('Instalação cancelada pelo usuário.');
      rl.close();
      return;
    }
    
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
    
    // Configurar Metasploit
    await configureMetasploit();
    
    // Atualizar arquivo .env
    updateEnvFile();
    
    console.log('\n=== INSTALAÇÃO CONCLUÍDA COM SUCESSO ===');
    console.log('\nPara iniciar o Metasploit Framework:');
    console.log('  msfconsole');
    
    console.log('\nPara atualizar o banco de dados de exploits:');
    console.log('  msfupdate');
    
    rl.close();
  } catch (error) {
    console.error('\n❌ Erro durante a instalação:', error.message);
    console.log('\nPor favor, tente instalar manualmente seguindo as instruções em:');
    console.log('  https://docs.metasploit.com/docs/using-metasploit/getting-started/nightly-installers.html');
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
    
    if (id === 'ubuntu' || id === 'debian' || id === 'linuxmint') {
      // Ubuntu/Debian/Mint
      console.log('\nInstalando no Ubuntu/Debian/Mint...');
      
      // Instalar dependências
      console.log('\nInstalando dependências...');
      execSync('sudo apt-get update', { stdio: 'inherit' });
      execSync('sudo apt-get install -y curl gnupg2 wget', { stdio: 'inherit' });
      
      // Adicionar repositório Rapid7
      console.log('\nAdicionando repositório Rapid7...');
      execSync('curl https://apt.metasploit.com/metasploit-framework.gpg.key | sudo gpg --dearmor -o /etc/apt/trusted.gpg.d/metasploit.gpg', { stdio: 'inherit' });
      execSync('echo "deb https://apt.metasploit.com/ buster main" | sudo tee /etc/apt/sources.list.d/metasploit.list', { stdio: 'inherit' });
      
      // Instalar Metasploit
      console.log('\nInstalando Metasploit Framework...');
      execSync('sudo apt-get update', { stdio: 'inherit' });
      execSync('sudo apt-get install -y metasploit-framework', { stdio: 'inherit' });
    } else if (id === 'fedora' || id === 'centos' || id === 'rhel') {
      // Fedora/CentOS/RHEL
      console.log('\nInstalando no Fedora/CentOS/RHEL...');
      
      // Instalar dependências
      console.log('\nInstalando dependências...');
      execSync('sudo dnf install -y curl gnupg2 wget git make gcc gcc-c++ patch postgresql-server postgresql-devel sqlite-devel libpcap-devel libxml2-devel libxslt-devel', { stdio: 'inherit' });
      
      // Instalar RVM e Ruby
      console.log('\nInstalando RVM e Ruby...');
      execSync('curl -sSL https://rvm.io/mpapis.asc | gpg2 --import -', { stdio: 'inherit' });
      execSync('curl -sSL https://rvm.io/pkuczynski.asc | gpg2 --import -', { stdio: 'inherit' });
      execSync('curl -sSL https://get.rvm.io | bash -s stable', { stdio: 'inherit' });
      execSync('source ~/.rvm/scripts/rvm && rvm install 3.0.0 && rvm use 3.0.0 --default', { stdio: 'inherit', shell: '/bin/bash' });
      
      // Clonar e instalar Metasploit
      console.log('\nClonando e instalando Metasploit Framework...');
      execSync('git clone https://github.com/rapid7/metasploit-framework.git /opt/metasploit-framework', { stdio: 'inherit' });
      execSync('cd /opt/metasploit-framework && source ~/.rvm/scripts/rvm && gem install bundler && bundle install', { stdio: 'inherit', shell: '/bin/bash' });
      
      // Criar links simbólicos
      console.log('\nCriando links simbólicos...');
      execSync('sudo ln -sf /opt/metasploit-framework/msfconsole /usr/local/bin/msfconsole', { stdio: 'inherit' });
      execSync('sudo ln -sf /opt/metasploit-framework/msfvenom /usr/local/bin/msfvenom', { stdio: 'inherit' });
      execSync('sudo ln -sf /opt/metasploit-framework/msfupdate /usr/local/bin/msfupdate', { stdio: 'inherit' });
    } else if (id === 'arch' || id === 'manjaro') {
      // Arch/Manjaro
      console.log('\nInstalando no Arch/Manjaro...');
      
      // Instalar Metasploit
      console.log('\nInstalando Metasploit Framework...');
      execSync('sudo pacman -Sy --noconfirm metasploit', { stdio: 'inherit' });
    } else if (id === 'kali') {
      // Kali Linux
      console.log('\nInstalando no Kali Linux...');
      
      // Metasploit já vem pré-instalado no Kali, apenas atualizar
      console.log('\nAtualizando Metasploit Framework...');
      execSync('sudo apt-get update', { stdio: 'inherit' });
      execSync('sudo apt-get install -y metasploit-framework', { stdio: 'inherit' });
    } else {
      // Outras distribuições - usar instalador
      console.log('\nDistribuição não reconhecida especificamente. Usando instalador genérico...');
      
      // Baixar e executar instalador
      console.log('\nBaixando instalador...');
      const installerPath = path.join(os.tmpdir(), 'metasploit-installer.run');
      await downloadFile('https://raw.githubusercontent.com/rapid7/metasploit-omnibus/master/config/templates/metasploit-framework-wrappers/msfupdate.erb', installerPath);
      
      console.log('\nExecutando instalador...');
      execSync(`chmod +x ${installerPath}`, { stdio: 'inherit' });
      execSync(installerPath, { stdio: 'inherit' });
    }
    
    console.log('✅ Metasploit Framework instalado com sucesso');
  } catch (error) {
    throw new Error(`Falha ao instalar no Linux: ${error.message}`);
  }
}

// Instalar no macOS
async function installOnMacOS() {
  try {
    console.log('\nInstalando no macOS...');
    
    // Determinar método de instalação
    const installMethod = await question('\nMétodo de instalação (brew/installer) [brew]: ', 'brew');
    
    if (installMethod.toLowerCase() === 'brew') {
      // Instalar via Homebrew
      console.log('\nInstalando via Homebrew...');
      
      // Verificar se o Homebrew está instalado
      try {
        execSync('brew --version');
      } catch (error) {
        console.log('Homebrew não encontrado. Instalando Homebrew...');
        execSync('/bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"', { stdio: 'inherit' });
      }
      
      // Instalar Metasploit
      console.log('\nInstalando Metasploit Framework...');
      execSync('brew install metasploit', { stdio: 'inherit' });
    } else {
      // Instalar via instalador
      console.log('\nInstalando via instalador...');
      
      // Baixar instalador
      console.log('\nBaixando instalador...');
      const installerPath = path.join(os.tmpdir(), 'metasploit-installer.pkg');
      await downloadFile('https://osx.metasploit.com/metasploitframework-latest.pkg', installerPath);
      
      // Executar instalador
      console.log('\nExecutando instalador...');
      execSync(`sudo installer -pkg "${installerPath}" -target /`, { stdio: 'inherit' });
      
      // Limpar arquivos temporários
      fs.unlinkSync(installerPath);
    }
    
    console.log('✅ Metasploit Framework instalado com sucesso');
  } catch (error) {
    throw new Error(`Falha ao instalar no macOS: ${error.message}`);
  }
}

// Instalar no Windows
async function installOnWindows() {
  try {
    console.log('\nInstalando no Windows...');
    
    // Baixar instalador
    console.log('\nBaixando instalador...');
    const downloadDir = path.join(os.homedir(), 'Downloads');
    const installerPath = path.join(downloadDir, 'metasploit-installer.exe');
    
    await downloadFile('https://windows.metasploit.com/metasploitframework-latest.msi', installerPath);
    
    // Executar instalador
    console.log('\nExecutando instalador...');
    console.log('Por favor, siga as instruções do instalador.');
    execSync(`"${installerPath}"`, { stdio: 'inherit' });
    
    console.log('✅ Metasploit Framework instalado com sucesso');
    console.log('\nNota: Você pode precisar adicionar o diretório de instalação ao PATH do sistema.');
  } catch (error) {
    throw new Error(`Falha ao instalar no Windows: ${error.message}`);
  }
}

// Configurar Metasploit
async function configureMetasploit() {
  try {
    console.log('\nConfigurando Metasploit Framework...');
    
    // Inicializar banco de dados
    console.log('\nInicializando banco de dados...');
    
    const platform = os.platform();
    
    if (platform === 'linux') {
      try {
        // Verificar se o PostgreSQL está instalado
        try {
          execSync('which psql');
        } catch (error) {
          console.log('PostgreSQL não encontrado. Instalando PostgreSQL...');
          
          // Detectar distribuição
          const osRelease = fs.readFileSync('/etc/os-release', 'utf8');
          const idMatch = osRelease.match(/^ID=(.*)$/m);
          const id = idMatch ? idMatch[1].replace(/"/g, '') : '';
          
          if (id === 'ubuntu' || id === 'debian' || id === 'linuxmint' || id === 'kali') {
            execSync('sudo apt-get update', { stdio: 'inherit' });
            execSync('sudo apt-get install -y postgresql postgresql-contrib', { stdio: 'inherit' });
          } else if (id === 'fedora' || id === 'centos' || id === 'rhel') {
            execSync('sudo dnf install -y postgresql-server postgresql-contrib', { stdio: 'inherit' });
            execSync('sudo postgresql-setup --initdb', { stdio: 'inherit' });
          } else if (id === 'arch' || id === 'manjaro') {
            execSync('sudo pacman -Sy --noconfirm postgresql', { stdio: 'inherit' });
            execSync('sudo -u postgres initdb -D /var/lib/postgres/data', { stdio: 'inherit' });
          }
        }
        
        // Iniciar PostgreSQL
        console.log('Iniciando serviço PostgreSQL...');
        execSync('sudo systemctl enable postgresql', { stdio: 'inherit' });
        execSync('sudo systemctl start postgresql', { stdio: 'inherit' });
        
        // Configurar banco de dados para Metasploit
        console.log('Configurando banco de dados para Metasploit...');
        execSync('sudo msfdb init', { stdio: 'inherit' });
      } catch (error) {
        console.log(`⚠️ Aviso: Não foi possível inicializar o banco de dados: ${error.message}`);
        console.log('   Você pode inicializar manualmente com: sudo msfdb init');
      }
    } else if (platform === 'darwin') {
      try {
        execSync('msfdb init', { stdio: 'inherit' });
      } catch (error) {
        console.log(`⚠️ Aviso: Não foi possível inicializar o banco de dados: ${error.message}`);
        console.log('   Você pode inicializar manualmente com: msfdb init');
      }
    } else if (platform === 'win32') {
      console.log('No Windows, o instalador deve ter configurado o banco de dados automaticamente.');
      console.log('Se necessário, você pode inicializar manualmente executando:');
      console.log('  msfdb init');
    }
    
    console.log('✅ Metasploit Framework configurado com sucesso');
  } catch (error) {
    console.error(`\n⚠️ Aviso: Não foi possível configurar o Metasploit completamente: ${error.message}`);
    console.log('   Você pode configurar manualmente após a instalação.');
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
    
    // Configurações do Metasploit
    const msPath = os.platform() === 'win32' 
      ? 'C:\\metasploit-framework\\bin\\msfconsole.bat'
      : '/usr/bin/msfconsole';
    
    // Atualizar ou adicionar configuração do Metasploit
    if (envContent.includes('METASPLOIT_PATH=')) {
      envContent = envContent.replace(/METASPLOIT_PATH=.*$/m, `METASPLOIT_PATH=${msPath}`);
    } else {
      envContent += `\n# Configurações do Metasploit Framework\nMETASPLOIT_PATH=${msPath}\n`;
    }
    
    // Salvar arquivo atualizado
    fs.writeFileSync(envPath, envContent);
    console.log(`✅ Arquivo .env atualizado com as configurações do Metasploit: ${msPath}`);
  } catch (error) {
    console.error(`⚠️ Aviso: Não foi possível atualizar o arquivo .env: ${error.message}`);
    console.log('Por favor, atualize manualmente as configurações do Metasploit no arquivo .env');
  }
}

// Função para baixar arquivo
function downloadFile(url, destination) {
  return new Promise((resolve, reject) => {
    const file = fs.createWriteStream(destination);
    const protocol = url.startsWith('https') ? https : http;
    
    protocol.get(url, (response) => {
      if (response.statusCode >= 300 && response.statusCode < 400 && response.headers.location) {
        // Seguir redirecionamento
        downloadFile(response.headers.location, destination)
          .then(resolve)
          .catch(reject);
        return;
      }
      
      if (response.statusCode !== 200) {
        reject(new Error(`Falha ao baixar arquivo, status: ${response.statusCode}`));
        return;
      }
      
      response.pipe(file);
      
      file.on('finish', () => {
        file.close();
        resolve();
      });
    }).on('error', (err) => {
      fs.unlink(destination, () => {});
      reject(err);
    });
  });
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
installMetasploit();
