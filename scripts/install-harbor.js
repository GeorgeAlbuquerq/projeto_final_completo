#!/usr/bin/env node

/**
 * Script para instalação do Harbor + Trivy
 * Este script automatiza a instalação do Harbor Registry com integração do Trivy Scanner
 */

console.log('\n=== INSTALAÇÃO DO HARBOR + TRIVY ===\n');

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
const HARBOR_VERSION = '2.8.3';

// Função principal
async function installHarbor() {
  try {
    console.log('Detectando sistema operacional...');
    const platform = os.platform();
    const release = os.release();
    
    console.log(`Sistema detectado: ${platform} (${release})`);
    
    // Verificar se o Docker está instalado
    try {
      const dockerVersion = execSync('docker --version').toString().trim();
      console.log(`✅ Docker instalado: ${dockerVersion}`);
    } catch (error) {
      console.log('❌ Docker não encontrado. Docker é necessário para instalar o Harbor.');
      const installDocker = await question('Deseja instalar o Docker? (s/n) [s]: ', 's');
      if (installDocker.toLowerCase() === 's') {
        await installDockerDependency();
      } else {
        throw new Error('Docker é necessário para instalar o Harbor. Por favor, instale o Docker e tente novamente.');
      }
    }
    
    // Verificar se o Docker Compose está instalado
    try {
      const dockerComposeVersion = execSync('docker compose version || docker-compose --version').toString().trim();
      console.log(`✅ Docker Compose instalado: ${dockerComposeVersion}`);
    } catch (error) {
      console.log('❌ Docker Compose não encontrado. Docker Compose é necessário para instalar o Harbor.');
      const installCompose = await question('Deseja instalar o Docker Compose? (s/n) [s]: ', 's');
      if (installCompose.toLowerCase() === 's') {
        await installDockerComposeDependency();
      } else {
        throw new Error('Docker Compose é necessário para instalar o Harbor. Por favor, instale o Docker Compose e tente novamente.');
      }
    }
    
    // Verificar se o Trivy já está instalado
    let trivyInstalled = false;
    try {
      const trivyVersion = execSync('trivy --version').toString().trim();
      console.log(`✅ Trivy já está instalado: ${trivyVersion}`);
      trivyInstalled = true;
    } catch (error) {
      console.log('❌ Trivy não encontrado. Trivy é recomendado para integração com Harbor.');
      const installTrivy = await question('Deseja instalar o Trivy? (s/n) [s]: ', 's');
      if (installTrivy.toLowerCase() === 's') {
        await installTrivyDependency();
      } else {
        console.log('⚠️ Continuando sem instalar o Trivy. A integração de segurança do Harbor será limitada.');
      }
    }
    
    // Verificar se o Harbor já está instalado
    let harborInstalled = false;
    try {
      if (fs.existsSync('/opt/harbor') || fs.existsSync('/usr/local/harbor')) {
        console.log('\nHarbor parece já estar instalado.');
        harborInstalled = true;
        
        const reinstall = await question('Deseja reinstalar? (s/n) [n]: ', 'n');
        if (reinstall.toLowerCase() !== 's') {
          console.log('Instalação cancelada pelo usuário.');
          rl.close();
          return;
        }
      }
    } catch (error) {
      // Harbor não está instalado, continuar com a instalação
    }
    
    console.log('\nIniciando instalação do Harbor...');
    
    // Baixar Harbor
    const harborPackage = await downloadHarbor();
    
    // Instalar Harbor
    await installHarborPackage(harborPackage, trivyInstalled);
    
    // Configurar Harbor
    await configureHarbor();
    
    // Atualizar arquivo .env
    updateEnvFile();
    
    console.log('\n=== INSTALAÇÃO CONCLUÍDA COM SUCESSO ===');
    console.log('\nPara acessar o Harbor:');
    console.log('  https://localhost:8443');
    console.log('\nCredenciais padrão:');
    console.log('  Usuário: admin');
    console.log('  Senha: Harbor12345');
    
    rl.close();
  } catch (error) {
    console.error('\n❌ Erro durante a instalação:', error.message);
    console.log('\nPor favor, tente instalar manualmente seguindo as instruções em:');
    console.log('  https://goharbor.io/docs/2.8.0/install-config/');
    rl.close();
    process.exit(1);
  }
}

// Instalar Docker
async function installDockerDependency() {
  console.log('\nInstalando Docker...');
  
  const platform = os.platform();
  
  if (platform === 'linux') {
    // Detectar distribuição
    const osRelease = fs.readFileSync('/etc/os-release', 'utf8');
    const idMatch = osRelease.match(/^ID=(.*)$/m);
    const id = idMatch ? idMatch[1].replace(/"/g, '').toLowerCase() : '';
    
    console.log(`Distribuição Linux detectada: ${id}`);
    
    if (id === 'ubuntu' || id === 'debian') {
      // Ubuntu/Debian
      execSync('sudo apt-get update', { stdio: 'inherit' });
      execSync('sudo apt-get install -y apt-transport-https ca-certificates curl gnupg lsb-release', { stdio: 'inherit' });
      execSync('curl -fsSL https://download.docker.com/linux/ubuntu/gpg | sudo gpg --dearmor -o /usr/share/keyrings/docker-archive-keyring.gpg', { stdio: 'inherit' });
      execSync(`echo "deb [arch=amd64 signed-by=/usr/share/keyrings/docker-archive-keyring.gpg] https://download.docker.com/linux/${id} $(lsb_release -cs) stable" | sudo tee /etc/apt/sources.list.d/docker.list > /dev/null`, { stdio: 'inherit' });
      execSync('sudo apt-get update', { stdio: 'inherit' });
      execSync('sudo apt-get install -y docker-ce docker-ce-cli containerd.io', { stdio: 'inherit' });
    } else if (id === 'centos' || id === 'rhel' || id === 'fedora' || id === 'ol') {
      // CentOS/RHEL/Fedora/Oracle Linux
      execSync('sudo yum install -y yum-utils', { stdio: 'inherit' });
      execSync('sudo yum-config-manager --add-repo https://download.docker.com/linux/centos/docker-ce.repo', { stdio: 'inherit' });
      execSync('sudo yum install -y docker-ce docker-ce-cli containerd.io', { stdio: 'inherit' });
      execSync('sudo systemctl start docker', { stdio: 'inherit' });
      execSync('sudo systemctl enable docker', { stdio: 'inherit' });
    } else {
      // Instalação genérica
      execSync('curl -fsSL https://get.docker.com | sh', { stdio: 'inherit' });
    }
    
    // Adicionar usuário atual ao grupo docker
    const currentUser = execSync('whoami').toString().trim();
    execSync(`sudo usermod -aG docker ${currentUser}`, { stdio: 'inherit' });
    console.log(`\n✅ Usuário ${currentUser} adicionado ao grupo docker.`);
    console.log('⚠️ Você pode precisar fazer logout e login novamente para que as alterações de grupo tenham efeito.');
  } else if (platform === 'darwin') {
    // macOS
    console.log('Para instalar o Docker no macOS, baixe e instale o Docker Desktop:');
    console.log('  https://www.docker.com/products/docker-desktop');
    
    const proceed = await question('\nPressione Enter após instalar o Docker...', '');
  } else if (platform === 'win32') {
    // Windows
    console.log('Para instalar o Docker no Windows, baixe e instale o Docker Desktop:');
    console.log('  https://www.docker.com/products/docker-desktop');
    
    const proceed = await question('\nPressione Enter após instalar o Docker...', '');
  } else {
    throw new Error(`Sistema operacional não suportado para instalação automática do Docker: ${platform}`);
  }
  
  // Verificar instalação
  try {
    const dockerVersion = execSync('docker --version').toString().trim();
    console.log(`\n✅ Docker instalado com sucesso: ${dockerVersion}`);
  } catch (error) {
    throw new Error('Falha ao verificar instalação do Docker. Por favor, instale manualmente.');
  }
}

// Instalar Docker Compose
async function installDockerComposeDependency() {
  console.log('\nInstalando Docker Compose...');
  
  const platform = os.platform();
  
  if (platform === 'linux') {
    // Linux
    execSync('sudo curl -L "https://github.com/docker/compose/releases/download/v2.20.3/docker-compose-$(uname -s)-$(uname -m)" -o /usr/local/bin/docker-compose', { stdio: 'inherit' });
    execSync('sudo chmod +x /usr/local/bin/docker-compose', { stdio: 'inherit' });
    execSync('sudo ln -sf /usr/local/bin/docker-compose /usr/bin/docker-compose', { stdio: 'inherit' });
  } else if (platform === 'darwin') {
    // macOS (já incluído no Docker Desktop)
    console.log('Docker Compose já deve estar incluído no Docker Desktop para macOS.');
  } else if (platform === 'win32') {
    // Windows (já incluído no Docker Desktop)
    console.log('Docker Compose já deve estar incluído no Docker Desktop para Windows.');
  } else {
    throw new Error(`Sistema operacional não suportado para instalação automática do Docker Compose: ${platform}`);
  }
  
  // Verificar instalação
  try {
    const composeVersion = execSync('docker-compose --version || docker compose version').toString().trim();
    console.log(`\n✅ Docker Compose instalado com sucesso: ${composeVersion}`);
  } catch (error) {
    throw new Error('Falha ao verificar instalação do Docker Compose. Por favor, instale manualmente.');
  }
}

// Instalar Trivy
async function installTrivyDependency() {
  console.log('\nInstalando Trivy...');
  
  try {
    // Executar script de instalação do Trivy
    execSync('node scripts/install-trivy.js', { stdio: 'inherit' });
  } catch (error) {
    console.error(`\n⚠️ Aviso: Não foi possível instalar o Trivy: ${error.message}`);
    console.log('Continuando sem o Trivy. A integração de segurança do Harbor será limitada.');
  }
}

// Baixar Harbor
async function downloadHarbor() {
  console.log('\nBaixando Harbor...');
  
  const tempDir = os.tmpdir();
  const harborPackageName = `harbor-offline-installer-v${HARBOR_VERSION}.tgz`;
  const harborPackagePath = path.join(tempDir, harborPackageName);
  
  // Verificar se o pacote já existe
  if (fs.existsSync(harborPackagePath)) {
    console.log(`Pacote ${harborPackageName} já existe em ${tempDir}.`);
    const redownload = await question('Deseja baixar novamente? (s/n) [n]: ', 'n');
    if (redownload.toLowerCase() !== 's') {
      return harborPackagePath;
    }
  }
  
  // Baixar pacote
  const downloadUrl = `https://github.com/goharbor/harbor/releases/download/v${HARBOR_VERSION}/${harborPackageName}`;
  console.log(`Baixando de ${downloadUrl}...`);
  
  await downloadFile(downloadUrl, harborPackagePath);
  console.log(`\n✅ Harbor baixado para ${harborPackagePath}`);
  
  return harborPackagePath;
}

// Instalar Harbor
async function installHarborPackage(packagePath, trivyInstalled) {
  console.log('\nInstalando Harbor...');
  
  // Criar diretório de instalação
  const installDir = '/opt/harbor';
  if (!fs.existsSync(installDir)) {
    execSync(`sudo mkdir -p ${installDir}`, { stdio: 'inherit' });
  }
  
  // Extrair pacote
  console.log(`Extraindo ${packagePath} para ${installDir}...`);
  execSync(`sudo tar -xzf ${packagePath} -C /opt`, { stdio: 'inherit' });
  
  // Configurar Harbor
  console.log('\nConfigurando Harbor...');
  
  // Copiar arquivo de configuração
  execSync('sudo cp /opt/harbor/harbor.yml.tmpl /opt/harbor/harbor.yml', { stdio: 'inherit' });
  
  // Obter configurações
  const hostname = await question('Hostname para o Harbor [localhost]: ', 'localhost');
  const httpPort = await question('Porta HTTP [80]: ', '80');
  const httpsPort = await question('Porta HTTPS [443]: ', '443');
  const adminPassword = await question('Senha de administrador [Harbor12345]: ', 'Harbor12345');
  
  // Atualizar arquivo de configuração
  let configContent = fs.readFileSync('/opt/harbor/harbor.yml', 'utf8');
  configContent = configContent.replace(/^hostname: .*/m, `hostname: ${hostname}`);
  configContent = configContent.replace(/^  port: .*/m, `  port: ${httpPort}`);
  configContent = configContent.replace(/^  port: .*/m, `  port: ${httpsPort}`);
  configContent = configContent.replace(/^harbor_admin_password: .*/m, `harbor_admin_password: ${adminPassword}`);
  
  // Configurar Trivy se instalado
  if (trivyInstalled) {
    console.log('\nConfigurando integração com Trivy...');
    
    // Garantir que o Trivy está habilitado na configuração
    if (!configContent.includes('trivy:')) {
      configContent += `
# Trivy scanner configuration
trivy:
  # enabled the flag to enable Trivy scanner
  enabled: true
  # gitHubToken the GitHub access token to download Trivy DB
  gitHubToken: ""
  # skipUpdate the flag to disable Trivy DB downloads from GitHub
  skipUpdate: false
  # insecure the flag to skip verifying registry certificate
  insecure: false
  # The duration before the cached repository expires (default: 1h)
  repoRefreshDuration: 1h
`;
    } else {
      configContent = configContent.replace(/^  enabled: .*/m, '  enabled: true');
    }
  }
  
  // Salvar configuração atualizada
  fs.writeFileSync('/tmp/harbor.yml', configContent);
  execSync('sudo mv /tmp/harbor.yml /opt/harbor/harbor.yml', { stdio: 'inherit' });
  
  // Executar script de instalação
  console.log('\nExecutando script de instalação do Harbor...');
  process.chdir('/opt/harbor');
  
  // Determinar quais componentes instalar
  let components = 'harbor.yml';
  if (trivyInstalled) {
    components += ' --with-trivy';
  }
  
  execSync(`sudo ./install.sh ${components}`, { stdio: 'inherit' });
  
  console.log('\n✅ Harbor instalado com sucesso');
}

// Configurar Harbor
async function configureHarbor() {
  console.log('\nConfigurando Harbor...');
  
  // Verificar se o Harbor está em execução
  try {
    execSync('docker ps | grep goharbor/harbor-portal');
    console.log('✅ Harbor está em execução');
  } catch (error) {
    console.log('⚠️ Harbor não parece estar em execução. Iniciando...');
    try {
      execSync('cd /opt/harbor && sudo docker-compose up -d', { stdio: 'inherit' });
    } catch (error) {
      console.error(`\n⚠️ Aviso: Não foi possível iniciar o Harbor: ${error.message}`);
      console.log('Por favor, inicie manualmente com: cd /opt/harbor && sudo docker-compose up -d');
    }
  }
  
  // Criar script de inicialização
  const serviceContent = `[Unit]
Description=Harbor Container Registry
After=docker.service
Requires=docker.service

[Service]
Type=oneshot
RemainAfterExit=yes
WorkingDirectory=/opt/harbor
ExecStart=/usr/local/bin/docker-compose up -d
ExecStop=/usr/local/bin/docker-compose down

[Install]
WantedBy=multi-user.target
`;
  
  fs.writeFileSync('/tmp/harbor.service', serviceContent);
  execSync('sudo mv /tmp/harbor.service /etc/systemd/system/', { stdio: 'inherit' });
  execSync('sudo systemctl daemon-reload', { stdio: 'inherit' });
  execSync('sudo systemctl enable harbor', { stdio: 'inherit' });
  
  console.log('✅ Serviço systemd criado para o Harbor');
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
    
    // Configurações do Harbor
    const harborUrl = 'https://localhost:8443';
    const harborUser = 'admin';
    const harborPassword = 'Harbor12345';
    
    // Atualizar ou adicionar configuração do Harbor
    if (envContent.includes('HARBOR_URL=')) {
      envContent = envContent.replace(/HARBOR_URL=.*$/m, `HARBOR_URL=${harborUrl}`);
      envContent = envContent.replace(/HARBOR_USER=.*$/m, `HARBOR_USER=${harborUser}`);
      envContent = envContent.replace(/HARBOR_PASSWORD=.*$/m, `HARBOR_PASSWORD=${harborPassword}`);
    } else {
      envContent += `\n# Configurações do Harbor\nHARBOR_URL=${harborUrl}\nHARBOR_USER=${harborUser}\nHARBOR_PASSWORD=${harborPassword}\n`;
    }
    
    // Salvar arquivo atualizado
    fs.writeFileSync(envPath, envContent);
    console.log(`✅ Arquivo .env atualizado com as configurações do Harbor: ${harborUrl}`);
  } catch (error) {
    console.error(`⚠️ Aviso: Não foi possível atualizar o arquivo .env: ${error.message}`);
    console.log('Por favor, atualize manualmente as configurações do Harbor no arquivo .env');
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
installHarbor();
