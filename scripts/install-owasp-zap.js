#!/usr/bin/env node

/**
 * Script para instalação do OWASP ZAP
 * Este script automatiza a instalação do OWASP Zed Attack Proxy (ZAP)
 */

console.log('\n=== INSTALAÇÃO DO OWASP ZAP (ZED ATTACK PROXY) ===\n');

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

// Configurações
const zapVersions = {
  stable: '2.14.0',
  weekly: '2.14.0'
};

// Função principal
async function installOWASPZAP() {
  try {
    console.log('Detectando sistema operacional...');
    const platform = os.platform();
    const release = os.release();
    
    console.log(`Sistema detectado: ${platform} (${release})`);
    
    // Verificar se o OWASP ZAP já está instalado
    let zapInstalled = false;
    try {
      if (platform === 'win32') {
        // Verificar no Windows
        if (fs.existsSync('C:\\Program Files\\OWASP\\Zed Attack Proxy\\zap.bat') ||
            fs.existsSync('C:\\Program Files (x86)\\OWASP\\Zed Attack Proxy\\zap.bat')) {
          zapInstalled = true;
        }
      } else if (platform === 'darwin') {
        // Verificar no macOS
        if (fs.existsSync('/Applications/OWASP ZAP.app')) {
          zapInstalled = true;
        }
      } else {
        // Verificar no Linux
        try {
          execSync('which zap.sh');
          zapInstalled = true;
        } catch (error) {
          // Verificar em locais comuns
          if (fs.existsSync('/usr/share/zaproxy/zap.sh') || 
              fs.existsSync('/opt/zaproxy/zap.sh') ||
              fs.existsSync(path.join(os.homedir(), 'ZAP/zap.sh'))) {
            zapInstalled = true;
          }
        }
      }
      
      if (zapInstalled) {
        console.log('\nOWASP ZAP já está instalado.');
        
        const reinstall = await question('Deseja reinstalar? (s/n) [n]: ', 'n');
        if (reinstall.toLowerCase() !== 's') {
          console.log('Instalação cancelada pelo usuário.');
          rl.close();
          return;
        }
      }
    } catch (error) {
      // OWASP ZAP não está instalado, continuar com a instalação
    }
    
    // Selecionar versão
    const versionType = await question('\nQual versão deseja instalar? (estável/semanal) [estável]: ', 'estável');
    const isWeekly = versionType.toLowerCase() === 'semanal';
    
    console.log(`\nIniciando instalação do OWASP ZAP ${isWeekly ? 'Weekly' : 'Stable'}...`);
    
    // Instalar com base no sistema operacional
    if (platform === 'linux') {
      await installOnLinux(isWeekly);
    } else if (platform === 'darwin') {
      await installOnMacOS(isWeekly);
    } else if (platform === 'win32') {
      await installOnWindows(isWeekly);
    } else {
      throw new Error(`Sistema operacional não suportado: ${platform}`);
    }
    
    // Configurar ZAP
    await configureZAP();
    
    // Atualizar arquivo .env
    updateEnvFile();
    
    console.log('\n=== INSTALAÇÃO CONCLUÍDA COM SUCESSO ===');
    console.log('\nPara iniciar o OWASP ZAP:');
    
    if (platform === 'linux') {
      console.log('  zap.sh');
    } else if (platform === 'darwin') {
      console.log('  Abra o aplicativo "OWASP ZAP" na pasta Aplicativos');
    } else if (platform === 'win32') {
      console.log('  Inicie o OWASP ZAP pelo menu Iniciar');
    }
    
    console.log('\nPara usar o ZAP em modo headless:');
    if (platform === 'linux' || platform === 'darwin') {
      console.log('  zap.sh -daemon -host 127.0.0.1 -port 8080');
    } else if (platform === 'win32') {
      console.log('  zap.bat -daemon -host 127.0.0.1 -port 8080');
    }
    
    rl.close();
  } catch (error) {
    console.error('\n❌ Erro durante a instalação:', error.message);
    console.log('\nPor favor, tente instalar manualmente seguindo as instruções em:');
    console.log('  https://www.zaproxy.org/download/');
    rl.close();
    process.exit(1);
  }
}

// Instalar no Linux
async function installOnLinux(isWeekly) {
  try {
    // Detectar distribuição
    const osRelease = fs.readFileSync('/etc/os-release', 'utf8');
    const idMatch = osRelease.match(/^ID=(.*)$/m);
    const id = idMatch ? idMatch[1].replace(/"/g, '') : '';
    
    console.log(`Distribuição Linux detectada: ${id}`);
    
    // Determinar método de instalação
    const installMethod = await question('\nMétodo de instalação (snap/download) [snap]: ', 'snap');
    
    if (installMethod.toLowerCase() === 'snap' && (id === 'ubuntu' || id === 'debian' || id === 'fedora')) {
      // Instalar via Snap
      console.log('\nInstalando OWASP ZAP via Snap...');
      
      // Verificar se o Snap está instalado
      try {
        execSync('snap --version');
      } catch (error) {
        console.log('Snap não encontrado. Instalando Snap...');
        if (id === 'ubuntu' || id === 'debian') {
          execSync('sudo apt-get update', { stdio: 'inherit' });
          execSync('sudo apt-get install -y snapd', { stdio: 'inherit' });
        } else if (id === 'fedora') {
          execSync('sudo dnf install -y snapd', { stdio: 'inherit' });
          execSync('sudo systemctl enable --now snapd.socket', { stdio: 'inherit' });
        }
      }
      
      // Instalar ZAP via Snap
      execSync(`sudo snap install zaproxy ${isWeekly ? '--edge' : '--stable'}`, { stdio: 'inherit' });
      
      console.log('✅ OWASP ZAP instalado com sucesso via Snap');
    } else {
      // Instalar via download direto
      console.log('\nInstalando OWASP ZAP via download direto...');
      
      // Criar diretório de instalação
      const installDir = path.join(os.homedir(), 'ZAP');
      if (!fs.existsSync(installDir)) {
        fs.mkdirSync(installDir, { recursive: true });
      }
      
      // Baixar ZAP
      const version = isWeekly ? zapVersions.weekly : zapVersions.stable;
      const fileName = isWeekly ? `ZAP_WEEKLY_D-${version}.zip` : `ZAP_${version}_Linux.tar.gz`;
      const downloadUrl = isWeekly 
        ? `https://github.com/zaproxy/zaproxy/releases/download/w${version}/ZAP_WEEKLY_D-${version}.zip`
        : `https://github.com/zaproxy/zaproxy/releases/download/v${version}/ZAP_${version}_Linux.tar.gz`;
      
      const filePath = path.join(os.tmpdir(), fileName);
      
      console.log(`Baixando ${downloadUrl}...`);
      await downloadFile(downloadUrl, filePath);
      
      // Extrair arquivo
      console.log('Extraindo arquivo...');
      if (fileName.endsWith('.zip')) {
        execSync(`unzip -o "${filePath}" -d "${installDir}"`, { stdio: 'inherit' });
      } else {
        execSync(`tar -xzf "${filePath}" -C "${installDir}" --strip-components=1`, { stdio: 'inherit' });
      }
      
      // Criar link simbólico
      console.log('Criando link simbólico...');
      try {
        execSync(`sudo ln -sf "${installDir}/zap.sh" /usr/local/bin/zap.sh`, { stdio: 'inherit' });
      } catch (error) {
        console.log('⚠️ Não foi possível criar link simbólico. Você precisará executar o ZAP diretamente do diretório de instalação.');
      }
      
      // Limpar arquivos temporários
      fs.unlinkSync(filePath);
      
      console.log(`✅ OWASP ZAP instalado com sucesso em ${installDir}`);
    }
  } catch (error) {
    throw new Error(`Falha ao instalar no Linux: ${error.message}`);
  }
}

// Instalar no macOS
async function installOnMacOS(isWeekly) {
  try {
    console.log('Instalando no macOS...');
    
    // Determinar método de instalação
    const installMethod = await question('\nMétodo de instalação (brew/download) [brew]: ', 'brew');
    
    if (installMethod.toLowerCase() === 'brew') {
      // Instalar via Homebrew
      console.log('\nInstalando OWASP ZAP via Homebrew...');
      
      // Verificar se o Homebrew está instalado
      try {
        execSync('brew --version');
      } catch (error) {
        console.log('Homebrew não encontrado. Instalando Homebrew...');
        execSync('/bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"', { stdio: 'inherit' });
      }
      
      // Instalar ZAP via Homebrew
      if (isWeekly) {
        execSync('brew install --cask owasp-zap', { stdio: 'inherit' });
      } else {
        execSync('brew install --cask owasp-zap', { stdio: 'inherit' });
      }
      
      console.log('✅ OWASP ZAP instalado com sucesso via Homebrew');
    } else {
      // Instalar via download direto
      console.log('\nInstalando OWASP ZAP via download direto...');
      
      // Baixar ZAP
      const version = isWeekly ? zapVersions.weekly : zapVersions.stable;
      const fileName = isWeekly ? `ZAP_WEEKLY_D-${version}.dmg` : `ZAP_${version}.dmg`;
      const downloadUrl = isWeekly 
        ? `https://github.com/zaproxy/zaproxy/releases/download/w${version}/ZAP_WEEKLY_D-${version}.dmg`
        : `https://github.com/zaproxy/zaproxy/releases/download/v${version}/ZAP_${version}.dmg`;
      
      const filePath = path.join(os.tmpdir(), fileName);
      
      console.log(`Baixando ${downloadUrl}...`);
      await downloadFile(downloadUrl, filePath);
      
      // Montar DMG
      console.log('Montando imagem DMG...');
      execSync(`hdiutil attach "${filePath}"`, { stdio: 'inherit' });
      
      // Copiar aplicativo
      console.log('Copiando aplicativo para a pasta Aplicativos...');
      execSync('cp -R "/Volumes/OWASP ZAP/OWASP ZAP.app" /Applications/', { stdio: 'inherit' });
      
      // Desmontar DMG
      console.log('Desmontando imagem DMG...');
      execSync('hdiutil detach "/Volumes/OWASP ZAP"', { stdio: 'inherit' });
      
      // Limpar arquivos temporários
      fs.unlinkSync(filePath);
      
      console.log('✅ OWASP ZAP instalado com sucesso em /Applications/');
    }
  } catch (error) {
    throw new Error(`Falha ao instalar no macOS: ${error.message}`);
  }
}

// Instalar no Windows
async function installOnWindows(isWeekly) {
  try {
    console.log('Instalando no Windows...');
    
    // Baixar ZAP
    const version = isWeekly ? zapVersions.weekly : zapVersions.stable;
    const fileName = isWeekly ? `ZAP_WEEKLY_D-${version}.exe` : `ZAP_${version}_windows.exe`;
    const downloadUrl = isWeekly 
      ? `https://github.com/zaproxy/zaproxy/releases/download/w${version}/ZAP_WEEKLY_D-${version}.exe`
      : `https://github.com/zaproxy/zaproxy/releases/download/v${version}/ZAP_${version}_windows.exe`;
    
    const downloadDir = path.join(os.homedir(), 'Downloads');
    const filePath = path.join(downloadDir, fileName);
    
    console.log(`Baixando ${downloadUrl}...`);
    await downloadFile(downloadUrl, filePath);
    
    // Executar instalador
    console.log('Executando instalador...');
    console.log('Por favor, siga as instruções do instalador.');
    execSync(`"${filePath}"`, { stdio: 'inherit' });
    
    console.log('✅ OWASP ZAP instalado com sucesso');
  } catch (error) {
    throw new Error(`Falha ao instalar no Windows: ${error.message}`);
  }
}

// Configurar ZAP
async function configureZAP() {
  try {
    console.log('\nConfigurando OWASP ZAP...');
    
    // Criar diretório de configuração
    const configDir = path.join(os.homedir(), '.ZAP');
    if (!fs.existsSync(configDir)) {
      fs.mkdirSync(configDir, { recursive: true });
    }
    
    // Criar arquivo de configuração básica
    const configFile = path.join(configDir, 'config.xml');
    if (!fs.existsSync(configFile)) {
      const configContent = `<?xml version="1.0" encoding="UTF-8" standalone="no"?>
<config>
  <version>10</version>
  <connection>
    <timeout>20</timeout>
    <timeoutInSecs>20</timeoutInSecs>
  </connection>
  <proxy>
    <ip>localhost</ip>
    <port>8080</port>
    <reverseProxy>
      <enabled>false</enabled>
    </reverseProxy>
  </proxy>
  <api>
    <enabled>true</enabled>
    <disableKey>false</disableKey>
    <key>change-me-9203935709</key>
    <addrs>
      <addr>localhost</addr>
    </addrs>
  </api>
</config>`;
      
      fs.writeFileSync(configFile, configContent);
      console.log(`Arquivo de configuração criado em ${configFile}`);
    }
    
    console.log('✅ OWASP ZAP configurado com sucesso');
  } catch (error) {
    console.error(`\n⚠️ Aviso: Não foi possível configurar o OWASP ZAP completamente: ${error.message}`);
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
    
    // Configurações do ZAP
    const zapApiUrl = 'http://localhost:8080';
    const zapApiKey = 'change-me-9203935709';
    
    // Atualizar ou adicionar configuração do ZAP
    if (envContent.includes('ZAP_API_URL=')) {
      envContent = envContent.replace(/ZAP_API_URL=.*$/m, `ZAP_API_URL=${zapApiUrl}`);
      envContent = envContent.replace(/ZAP_API_KEY=.*$/m, `ZAP_API_KEY=${zapApiKey}`);
    } else {
      envContent += `\n# Configurações do OWASP ZAP\nZAP_API_URL=${zapApiUrl}\nZAP_API_KEY=${zapApiKey}\n`;
    }
    
    // Salvar arquivo atualizado
    fs.writeFileSync(envPath, envContent);
    console.log(`✅ Arquivo .env atualizado com as configurações do OWASP ZAP: ${zapApiUrl}`);
  } catch (error) {
    console.error(`⚠️ Aviso: Não foi possível atualizar o arquivo .env: ${error.message}`);
    console.log('Por favor, atualize manualmente as configurações do OWASP ZAP no arquivo .env');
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
installOWASPZAP();
