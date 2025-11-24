#!/usr/bin/env node

/**
 * Script para instalação do Wazuh
 * Este script automatiza a instalação do Wazuh para monitoramento e análise de logs de segurança
 */

console.log('\n=== INSTALAÇÃO DO WAZUH ===\n');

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
const WAZUH_VERSION = '4.5.2';

// Função principal
async function installWazuh() {
  try {
    console.log('Detectando sistema operacional...');
    const platform = os.platform();
    const release = os.release();
    
    console.log(`Sistema detectado: ${platform} (${release})`);
    
    // Verificar se o Wazuh já está instalado
    let wazuhInstalled = false;
    try {
      if (fs.existsSync('/var/ossec') || fs.existsSync('/Library/Ossec') || fs.existsSync('C:\\Program Files (x86)\\ossec-agent')) {
        console.log('\nWazuh já está instalado.');
        wazuhInstalled = true;
        
        const reinstall = await question('Deseja reinstalar? (s/n) [n]: ', 'n');
        if (reinstall.toLowerCase() !== 's') {
          console.log('Instalação cancelada pelo usuário.');
          rl.close();
          return;
        }
      }
    } catch (error) {
      // Wazuh não está instalado, continuar com a instalação
    }
    
    // Selecionar componente a instalar
    console.log('\nO Wazuh possui diferentes componentes:');
    console.log('1. Wazuh Agent - Cliente para monitoramento de endpoints');
    console.log('2. Wazuh Manager - Servidor central para análise de logs');
    console.log('3. Wazuh Dashboard - Interface web para visualização de dados');
    
    const componentType = await question('\nQual componente deseja instalar? (1/2/3) [1]: ', '1');
    
    console.log(`\nIniciando instalação do Wazuh ${componentType === '1' ? 'Agent' : componentType === '2' ? 'Manager' : 'Dashboard'}...`);
    
    // Instalar com base no sistema operacional e componente selecionado
    if (platform === 'linux') {
      if (componentType === '1') {
        await installAgentOnLinux();
      } else if (componentType === '2') {
        await installManagerOnLinux();
      } else {
        await installDashboardOnLinux();
      }
    } else if (platform === 'darwin') {
      if (componentType === '1') {
        await installAgentOnMacOS();
      } else {
        console.log('⚠️ Wazuh Manager e Dashboard não são suportados nativamente no macOS.');
        console.log('Recomendamos usar Docker ou uma máquina virtual Linux para esses componentes.');
        rl.close();
        return;
      }
    } else if (platform === 'win32') {
      if (componentType === '1') {
        await installAgentOnWindows();
      } else {
        console.log('⚠️ Wazuh Manager e Dashboard não são suportados nativamente no Windows.');
        console.log('Recomendamos usar Docker ou uma máquina virtual Linux para esses componentes.');
        rl.close();
        return;
      }
    } else {
      throw new Error(`Sistema operacional não suportado: ${platform}`);
    }
    
    // Configurar Wazuh
    if (componentType === '1') {
      await configureWazuhAgent();
    } else if (componentType === '2') {
      await configureWazuhManager();
    } else {
      await configureWazuhDashboard();
    }
    
    // Atualizar arquivo .env
    updateEnvFile(componentType);
    
    console.log('\n=== INSTALAÇÃO CONCLUÍDA COM SUCESSO ===');
    
    if (componentType === '1') {
      console.log('\nPara verificar o status do Wazuh Agent:');
      if (platform === 'linux' || platform === 'darwin') {
        console.log('  sudo /var/ossec/bin/wazuh-control status');
      } else if (platform === 'win32') {
        console.log('  "C:\\Program Files (x86)\\ossec-agent\\wazuh-agent.exe" -t');
      }
    } else if (componentType === '2') {
      console.log('\nPara verificar o status do Wazuh Manager:');
      console.log('  sudo /var/ossec/bin/wazuh-control status');
    } else {
      console.log('\nPara acessar o Wazuh Dashboard:');
      console.log('  https://localhost:443');
    }
    
    rl.close();
  } catch (error) {
    console.error('\n❌ Erro durante a instalação:', error.message);
    console.log('\nPor favor, tente instalar manualmente seguindo as instruções em:');
    console.log('  https://documentation.wazuh.com/current/installation-guide/index.html');
    rl.close();
    process.exit(1);
  }
}

// Instalar Wazuh Agent no Linux
async function installAgentOnLinux() {
  try {
    // Detectar distribuição
    const osRelease = fs.readFileSync('/etc/os-release', 'utf8');
    const idMatch = osRelease.match(/^ID=(.*)$/m);
    const id = idMatch ? idMatch[1].replace(/"/g, '') : '';
    const versionMatch = osRelease.match(/^VERSION_ID=(.*)$/m);
    const version = versionMatch ? versionMatch[1].replace(/"/g, '') : '';
    
    console.log(`Distribuição Linux detectada: ${id} ${version}`);
    
    if (id === 'ubuntu' || id === 'debian') {
      // Ubuntu/Debian
      console.log('\nInstalando Wazuh Agent no Ubuntu/Debian...');
      
      // Adicionar repositório Wazuh
      console.log('\nAdicionando repositório Wazuh...');
      execSync('curl -s https://packages.wazuh.com/key/GPG-KEY-WAZUH | gpg --no-default-keyring --keyring gnupg-ring:/usr/share/keyrings/wazuh.gpg --import && chmod 644 /usr/share/keyrings/wazuh.gpg', { stdio: 'inherit' });
      execSync(`echo "deb [signed-by=/usr/share/keyrings/wazuh.gpg] https://packages.wazuh.com/4.x/apt/ stable main" | tee -a /etc/apt/sources.list.d/wazuh.list`, { stdio: 'inherit' });
      
      // Instalar Wazuh Agent
      console.log('\nInstalando Wazuh Agent...');
      execSync('apt-get update', { stdio: 'inherit' });
      execSync('apt-get install -y wazuh-agent', { stdio: 'inherit' });
    } else if (id === 'centos' || id === 'rhel' || id === 'fedora') {
      // CentOS/RHEL/Fedora
      console.log('\nInstalando Wazuh Agent no CentOS/RHEL/Fedora...');
      
      // Adicionar repositório Wazuh
      console.log('\nAdicionando repositório Wazuh...');
      execSync(`rpm --import https://packages.wazuh.com/key/GPG-KEY-WAZUH`, { stdio: 'inherit' });
      execSync(`cat > /etc/yum.repos.d/wazuh.repo << EOF
[wazuh]
gpgcheck=1
gpgkey=https://packages.wazuh.com/key/GPG-KEY-WAZUH
enabled=1
name=Wazuh repository
baseurl=https://packages.wazuh.com/4.x/yum/
protect=1
EOF`, { stdio: 'inherit' });
      
      // Instalar Wazuh Agent
      console.log('\nInstalando Wazuh Agent...');
      execSync('yum -y install wazuh-agent', { stdio: 'inherit' });
    } else {
      // Outras distribuições
      console.log('\nDistribuição não suportada diretamente. Tentando instalação genérica...');
      
      // Baixar e instalar pacote
      console.log('\nBaixando pacote Wazuh Agent...');
      const tempDir = os.tmpdir();
      const packagePath = path.join(tempDir, 'wazuh-agent.rpm');
      
      await downloadFile(`https://packages.wazuh.com/4.x/yum/wazuh-agent-${WAZUH_VERSION}-1.x86_64.rpm`, packagePath);
      
      console.log('\nInstalando pacote...');
      execSync(`rpm -i ${packagePath}`, { stdio: 'inherit' });
    }
    
    console.log('✅ Wazuh Agent instalado com sucesso');
  } catch (error) {
    throw new Error(`Falha ao instalar Wazuh Agent no Linux: ${error.message}`);
  }
}

// Instalar Wazuh Manager no Linux
async function installManagerOnLinux() {
  try {
    // Detectar distribuição
    const osRelease = fs.readFileSync('/etc/os-release', 'utf8');
    const idMatch = osRelease.match(/^ID=(.*)$/m);
    const id = idMatch ? idMatch[1].replace(/"/g, '') : '';
    const versionMatch = osRelease.match(/^VERSION_ID=(.*)$/m);
    const version = versionMatch ? versionMatch[1].replace(/"/g, '') : '';
    
    console.log(`Distribuição Linux detectada: ${id} ${version}`);
    
    // Verificar requisitos
    console.log('\nVerificando requisitos do sistema...');
    const memInfo = fs.readFileSync('/proc/meminfo', 'utf8');
    const memTotalMatch = memInfo.match(/MemTotal:\s+(\d+)/);
    const memTotal = memTotalMatch ? parseInt(memTotalMatch[1]) : 0;
    
    if (memTotal < 2 * 1024 * 1024) { // 2GB em KB
      console.log('⚠️ Aviso: O Wazuh Manager requer pelo menos 2GB de RAM.');
      const proceed = await question('Deseja continuar mesmo assim? (s/n) [n]: ', 'n');
      if (proceed.toLowerCase() !== 's') {
        console.log('Instalação cancelada pelo usuário.');
        rl.close();
        process.exit(0);
      }
    }
    
    if (id === 'ubuntu' || id === 'debian') {
      // Ubuntu/Debian
      console.log('\nInstalando Wazuh Manager no Ubuntu/Debian...');
      
      // Adicionar repositório Wazuh
      console.log('\nAdicionando repositório Wazuh...');
      execSync('curl -s https://packages.wazuh.com/key/GPG-KEY-WAZUH | gpg --no-default-keyring --keyring gnupg-ring:/usr/share/keyrings/wazuh.gpg --import && chmod 644 /usr/share/keyrings/wazuh.gpg', { stdio: 'inherit' });
      execSync(`echo "deb [signed-by=/usr/share/keyrings/wazuh.gpg] https://packages.wazuh.com/4.x/apt/ stable main" | tee -a /etc/apt/sources.list.d/wazuh.list`, { stdio: 'inherit' });
      
      // Instalar Wazuh Manager
      console.log('\nInstalando Wazuh Manager...');
      execSync('apt-get update', { stdio: 'inherit' });
      execSync('apt-get install -y wazuh-manager', { stdio: 'inherit' });
    } else if (id === 'centos' || id === 'rhel' || id === 'fedora') {
      // CentOS/RHEL/Fedora
      console.log('\nInstalando Wazuh Manager no CentOS/RHEL/Fedora...');
      
      // Adicionar repositório Wazuh
      console.log('\nAdicionando repositório Wazuh...');
      execSync(`rpm --import https://packages.wazuh.com/key/GPG-KEY-WAZUH`, { stdio: 'inherit' });
      execSync(`cat > /etc/yum.repos.d/wazuh.repo << EOF
[wazuh]
gpgcheck=1
gpgkey=https://packages.wazuh.com/key/GPG-KEY-WAZUH
enabled=1
name=Wazuh repository
baseurl=https://packages.wazuh.com/4.x/yum/
protect=1
EOF`, { stdio: 'inherit' });
      
      // Instalar Wazuh Manager
      console.log('\nInstalando Wazuh Manager...');
      execSync('yum -y install wazuh-manager', { stdio: 'inherit' });
    } else {
      // Outras distribuições
      console.log('\nDistribuição não suportada diretamente. Tentando instalação genérica...');
      
      // Baixar e instalar pacote
      console.log('\nBaixando pacote Wazuh Manager...');
      const tempDir = os.tmpdir();
      const packagePath = path.join(tempDir, 'wazuh-manager.rpm');
      
      await downloadFile(`https://packages.wazuh.com/4.x/yum/wazuh-manager-${WAZUH_VERSION}-1.x86_64.rpm`, packagePath);
      
      console.log('\nInstalando pacote...');
      execSync(`rpm -i ${packagePath}`, { stdio: 'inherit' });
    }
    
    // Iniciar serviço
    console.log('\nIniciando serviço Wazuh Manager...');
    execSync('systemctl daemon-reload', { stdio: 'inherit' });
    execSync('systemctl enable wazuh-manager', { stdio: 'inherit' });
    execSync('systemctl start wazuh-manager', { stdio: 'inherit' });
    
    console.log('✅ Wazuh Manager instalado com sucesso');
  } catch (error) {
    throw new Error(`Falha ao instalar Wazuh Manager no Linux: ${error.message}`);
  }
}

// Instalar Wazuh Dashboard no Linux
async function installDashboardOnLinux() {
  try {
    // Detectar distribuição
    const osRelease = fs.readFileSync('/etc/os-release', 'utf8');
    const idMatch = osRelease.match(/^ID=(.*)$/m);
    const id = idMatch ? idMatch[1].replace(/"/g, '') : '';
    const versionMatch = osRelease.match(/^VERSION_ID=(.*)$/m);
    const version = versionMatch ? versionMatch[1].replace(/"/g, '') : '';
    
    console.log(`Distribuição Linux detectada: ${id} ${version}`);
    
    // Verificar requisitos
    console.log('\nVerificando requisitos do sistema...');
    const memInfo = fs.readFileSync('/proc/meminfo', 'utf8');
    const memTotalMatch = memInfo.match(/MemTotal:\s+(\d+)/);
    const memTotal = memTotalMatch ? parseInt(memTotalMatch[1]) : 0;
    
    if (memTotal < 4 * 1024 * 1024) { // 4GB em KB
      console.log('⚠️ Aviso: O Wazuh Dashboard requer pelo menos 4GB de RAM.');
      const proceed = await question('Deseja continuar mesmo assim? (s/n) [n]: ', 'n');
      if (proceed.toLowerCase() !== 's') {
        console.log('Instalação cancelada pelo usuário.');
        rl.close();
        process.exit(0);
      }
    }
    
    // Verificar se o Wazuh Manager está instalado
    if (!fs.existsSync('/var/ossec')) {
      console.log('⚠️ Aviso: O Wazuh Manager não parece estar instalado.');
      console.log('O Wazuh Dashboard requer o Wazuh Manager para funcionar corretamente.');
      
      const installManager = await question('Deseja instalar o Wazuh Manager primeiro? (s/n) [s]: ', 's');
      if (installManager.toLowerCase() === 's') {
        await installManagerOnLinux();
      }
    }
    
    if (id === 'ubuntu' || id === 'debian') {
      // Ubuntu/Debian
      console.log('\nInstalando Wazuh Dashboard no Ubuntu/Debian...');
      
      // Instalar dependências
      console.log('\nInstalando dependências...');
      execSync('apt-get update', { stdio: 'inherit' });
      execSync('apt-get install -y curl apt-transport-https unzip wget libcap2-bin software-properties-common lsb-release gnupg', { stdio: 'inherit' });
      
      // Adicionar repositório Elastic
      console.log('\nAdicionando repositório Elastic...');
      execSync('curl -s https://artifacts.elastic.co/GPG-KEY-elasticsearch | gpg --no-default-keyring --keyring gnupg-ring:/usr/share/keyrings/elasticsearch.gpg --import && chmod 644 /usr/share/keyrings/elasticsearch.gpg', { stdio: 'inherit' });
      execSync('echo "deb [signed-by=/usr/share/keyrings/elasticsearch.gpg] https://artifacts.elastic.co/packages/7.x/apt stable main" | tee /etc/apt/sources.list.d/elastic-7.x.list', { stdio: 'inherit' });
      
      // Adicionar repositório Wazuh
      console.log('\nAdicionando repositório Wazuh...');
      execSync('curl -s https://packages.wazuh.com/key/GPG-KEY-WAZUH | gpg --no-default-keyring --keyring gnupg-ring:/usr/share/keyrings/wazuh.gpg --import && chmod 644 /usr/share/keyrings/wazuh.gpg', { stdio: 'inherit' });
      execSync(`echo "deb [signed-by=/usr/share/keyrings/wazuh.gpg] https://packages.wazuh.com/4.x/apt/ stable main" | tee -a /etc/apt/sources.list.d/wazuh.list`, { stdio: 'inherit' });
      
      // Instalar Elasticsearch
      console.log('\nInstalando Elasticsearch...');
      execSync('apt-get update', { stdio: 'inherit' });
      execSync('apt-get install -y elasticsearch=7.17.9', { stdio: 'inherit' });
      
      // Configurar Elasticsearch
      console.log('\nConfigurando Elasticsearch...');
      execSync('systemctl daemon-reload', { stdio: 'inherit' });
      execSync('systemctl enable elasticsearch', { stdio: 'inherit' });
      execSync('systemctl start elasticsearch', { stdio: 'inherit' });
      
      // Instalar Wazuh Dashboard
      console.log('\nInstalando Wazuh Dashboard...');
      execSync('apt-get install -y wazuh-dashboard', { stdio: 'inherit' });
      
      // Iniciar serviço
      console.log('\nIniciando serviço Wazuh Dashboard...');
      execSync('systemctl daemon-reload', { stdio: 'inherit' });
      execSync('systemctl enable wazuh-dashboard', { stdio: 'inherit' });
      execSync('systemctl start wazuh-dashboard', { stdio: 'inherit' });
    } else if (id === 'centos' || id === 'rhel' || id === 'fedora') {
      // CentOS/RHEL/Fedora
      console.log('\nInstalando Wazuh Dashboard no CentOS/RHEL/Fedora...');
      
      // Adicionar repositório Elastic
      console.log('\nAdicionando repositório Elastic...');
      execSync(`rpm --import https://artifacts.elastic.co/GPG-KEY-elasticsearch`, { stdio: 'inherit' });
      execSync(`cat > /etc/yum.repos.d/elastic.repo << EOF
[elasticsearch-7.x]
name=Elasticsearch repository for 7.x packages
baseurl=https://artifacts.elastic.co/packages/7.x/yum
gpgcheck=1
gpgkey=https://artifacts.elastic.co/GPG-KEY-elasticsearch
enabled=1
autorefresh=1
type=rpm-md
EOF`, { stdio: 'inherit' });
      
      // Adicionar repositório Wazuh
      console.log('\nAdicionando repositório Wazuh...');
      execSync(`rpm --import https://packages.wazuh.com/key/GPG-KEY-WAZUH`, { stdio: 'inherit' });
      execSync(`cat > /etc/yum.repos.d/wazuh.repo << EOF
[wazuh]
gpgcheck=1
gpgkey=https://packages.wazuh.com/key/GPG-KEY-WAZUH
enabled=1
name=Wazuh repository
baseurl=https://packages.wazuh.com/4.x/yum/
protect=1
EOF`, { stdio: 'inherit' });
      
      // Instalar Elasticsearch
      console.log('\nInstalando Elasticsearch...');
      execSync('yum -y install elasticsearch-7.17.9', { stdio: 'inherit' });
      
      // Configurar Elasticsearch
      console.log('\nConfigurando Elasticsearch...');
      execSync('systemctl daemon-reload', { stdio: 'inherit' });
      execSync('systemctl enable elasticsearch', { stdio: 'inherit' });
      execSync('systemctl start elasticsearch', { stdio: 'inherit' });
      
      // Instalar Wazuh Dashboard
      console.log('\nInstalando Wazuh Dashboard...');
      execSync('yum -y install wazuh-dashboard', { stdio: 'inherit' });
      
      // Iniciar serviço
      console.log('\nIniciando serviço Wazuh Dashboard...');
      execSync('systemctl daemon-reload', { stdio: 'inherit' });
      execSync('systemctl enable wazuh-dashboard', { stdio: 'inherit' });
      execSync('systemctl start wazuh-dashboard', { stdio: 'inherit' });
    } else {
      throw new Error(`Distribuição ${id} não suportada para instalação do Wazuh Dashboard`);
    }
    
    console.log('✅ Wazuh Dashboard instalado com sucesso');
  } catch (error) {
    throw new Error(`Falha ao instalar Wazuh Dashboard no Linux: ${error.message}`);
  }
}

// Instalar Wazuh Agent no macOS
async function installAgentOnMacOS() {
  try {
    console.log('\nInstalando Wazuh Agent no macOS...');
    
    // Baixar pacote
    console.log('\nBaixando pacote Wazuh Agent...');
    const packagePath = path.join(os.tmpdir(), 'wazuh-agent.pkg');
    
    await downloadFile(`https://packages.wazuh.com/4.x/macos/wazuh-agent-${WAZUH_VERSION}-1.pkg`, packagePath);
    
    // Instalar pacote
    console.log('\nInstalando pacote...');
    execSync(`sudo installer -pkg ${packagePath} -target /`, { stdio: 'inherit' });
    
    // Limpar arquivos temporários
    fs.unlinkSync(packagePath);
    
    console.log('✅ Wazuh Agent instalado com sucesso');
  } catch (error) {
    throw new Error(`Falha ao instalar Wazuh Agent no macOS: ${error.message}`);
  }
}

// Instalar Wazuh Agent no Windows
async function installAgentOnWindows() {
  try {
    console.log('\nInstalando Wazuh Agent no Windows...');
    
    // Baixar instalador
    console.log('\nBaixando instalador Wazuh Agent...');
    const downloadDir = path.join(os.homedir(), 'Downloads');
    const installerPath = path.join(downloadDir, 'wazuh-agent.msi');
    
    await downloadFile(`https://packages.wazuh.com/4.x/windows/wazuh-agent-${WAZUH_VERSION}-1.msi`, installerPath);
    
    // Executar instalador
    console.log('\nExecutando instalador...');
    console.log('Por favor, siga as instruções do instalador.');
    execSync(`msiexec.exe /i "${installerPath}" /q WAZUH_MANAGER="127.0.0.1" WAZUH_REGISTRATION_SERVER="127.0.0.1"`, { stdio: 'inherit' });
    
    // Iniciar serviço
    console.log('\nIniciando serviço Wazuh Agent...');
    execSync('net start wazuh', { stdio: 'inherit' });
    
    console.log('✅ Wazuh Agent instalado com sucesso');
  } catch (error) {
    throw new Error(`Falha ao instalar Wazuh Agent no Windows: ${error.message}`);
  }
}

// Configurar Wazuh Agent
async function configureWazuhAgent() {
  try {
    console.log('\nConfigurando Wazuh Agent...');
    
    // Obter endereço do Wazuh Manager
    const managerAddress = await question('\nDigite o endereço IP ou hostname do Wazuh Manager [127.0.0.1]: ', '127.0.0.1');
    
    // Configurar endereço do Manager
    console.log(`\nConfigurando conexão com o Wazuh Manager (${managerAddress})...`);
    
    const platform = os.platform();
    
    if (platform === 'linux' || platform === 'darwin') {
      // Linux/macOS
      execSync(`sudo /var/ossec/bin/wazuh-control stop`, { stdio: 'inherit' });
      
      // Atualizar ossec.conf
      const ossecConfPath = '/var/ossec/etc/ossec.conf';
      let ossecConf = fs.readFileSync(ossecConfPath, 'utf8');
      
      // Atualizar ou adicionar configuração do Manager
      if (ossecConf.includes('<server>')) {
        ossecConf = ossecConf.replace(/<server>.*?<\/server>/s, `<server>\n    <address>${managerAddress}</address>\n    <port>1514</port>\n    <protocol>tcp</protocol>\n  </server>`);
      } else if (ossecConf.includes('<client>')) {
        ossecConf = ossecConf.replace(/<client>.*?<\/client>/s, `<client>\n    <server>\n      <address>${managerAddress}</address>\n      <port>1514</port>\n      <protocol>tcp</protocol>\n    </server>\n  </client>`);
      }
      
      fs.writeFileSync(ossecConfPath, ossecConf);
      
      // Iniciar agente
      execSync(`sudo /var/ossec/bin/wazuh-control start`, { stdio: 'inherit' });
    } else if (platform === 'win32') {
      // Windows
      execSync(`net stop wazuh`, { stdio: 'inherit' });
      
      // Atualizar ossec.conf
      const ossecConfPath = 'C:\\Program Files (x86)\\ossec-agent\\ossec.conf';
      let ossecConf = fs.readFileSync(ossecConfPath, 'utf8');
      
      // Atualizar ou adicionar configuração do Manager
      if (ossecConf.includes('<server>')) {
        ossecConf = ossecConf.replace(/<server>.*?<\/server>/s, `<server>\n    <address>${managerAddress}</address>\n    <port>1514</port>\n    <protocol>tcp</protocol>\n  </server>`);
      } else if (ossecConf.includes('<client>')) {
        ossecConf = ossecConf.replace(/<client>.*?<\/client>/s, `<client>\n    <server>\n      <address>${managerAddress}</address>\n      <port>1514</port>\n      <protocol>tcp</protocol>\n    </server>\n  </client>`);
      }
      
      fs.writeFileSync(ossecConfPath, ossecConf);
      
      // Iniciar agente
      execSync(`net start wazuh`, { stdio: 'inherit' });
    }
    
    console.log('✅ Wazuh Agent configurado com sucesso');
  } catch (error) {
    console.error(`\n⚠️ Aviso: Não foi possível configurar o Wazuh Agent completamente: ${error.message}`);
    console.log('   Você pode configurar manualmente após a instalação.');
  }
}

// Configurar Wazuh Manager
async function configureWazuhManager() {
  try {
    console.log('\nConfigurando Wazuh Manager...');
    
    // Verificar status do serviço
    execSync('systemctl status wazuh-manager', { stdio: 'inherit' });
    
    // Obter senha para API
    const apiUser = await question('\nDigite o nome de usuário para a API do Wazuh [wazuh-wui]: ', 'wazuh-wui');
    const apiPassword = await question('Digite a senha para a API do Wazuh [wazuh-wui]: ', 'wazuh-wui');
    
    // Configurar API
    console.log('\nConfigurando API do Wazuh...');
    execSync(`/var/ossec/bin/wazuh-control stop`, { stdio: 'inherit' });
    
    // Criar usuário da API
    execSync(`/var/ossec/framework/python/bin/python3 /var/ossec/framework/scripts/wazuh-api.py configure_api -u ${apiUser} -p ${apiPassword}`, { stdio: 'inherit' });
    
    // Iniciar serviço
    execSync(`/var/ossec/bin/wazuh-control start`, { stdio: 'inherit' });
    
    console.log('✅ Wazuh Manager configurado com sucesso');
  } catch (error) {
    console.error(`\n⚠️ Aviso: Não foi possível configurar o Wazuh Manager completamente: ${error.message}`);
    console.log('   Você pode configurar manualmente após a instalação.');
  }
}

// Configurar Wazuh Dashboard
async function configureWazuhDashboard() {
  try {
    console.log('\nConfigurando Wazuh Dashboard...');
    
    // Verificar status do serviço
    execSync('systemctl status wazuh-dashboard', { stdio: 'inherit' });
    
    // Obter credenciais de acesso
    const dashboardUser = await question('\nDigite o nome de usuário para o Wazuh Dashboard [admin]: ', 'admin');
    const dashboardPassword = await question('Digite a senha para o Wazuh Dashboard [admin]: ', 'admin');
    
    // Configurar credenciais
    console.log('\nConfigurando credenciais do Wazuh Dashboard...');
    execSync(`cd /usr/share/wazuh-dashboard/bin && ./dashboard-creds -u ${dashboardUser} -p ${dashboardPassword}`, { stdio: 'inherit' });
    
    // Reiniciar serviço
    execSync('systemctl restart wazuh-dashboard', { stdio: 'inherit' });
    
    console.log('✅ Wazuh Dashboard configurado com sucesso');
    console.log(`\nAcesse o Wazuh Dashboard em: https://localhost:443`);
    console.log(`Usuário: ${dashboardUser}`);
    console.log(`Senha: ${dashboardPassword}`);
  } catch (error) {
    console.error(`\n⚠️ Aviso: Não foi possível configurar o Wazuh Dashboard completamente: ${error.message}`);
    console.log('   Você pode configurar manualmente após a instalação.');
  }
}

// Atualizar arquivo .env
function updateEnvFile(componentType) {
  try {
    const envPath = path.join(process.cwd(), '.env');
    
    // Verificar se o arquivo .env existe
    if (!fs.existsSync(envPath)) {
      console.log('Arquivo .env não encontrado. Criando novo arquivo...');
      fs.writeFileSync(envPath, '# Configurações da Central de Segurança Integrada\n\n');
    }
    
    // Ler conteúdo atual
    let envContent = fs.readFileSync(envPath, 'utf8');
    
    // Configurações do Wazuh
    let wazuhConfig = '';
    
    if (componentType === '1') {
      // Wazuh Agent
      const platform = os.platform();
      const agentPath = platform === 'win32' 
        ? 'C:\\Program Files (x86)\\ossec-agent\\wazuh-agent.exe'
        : '/var/ossec/bin/wazuh-control';
      
      wazuhConfig = `\n# Configurações do Wazuh Agent\nWAZUH_AGENT_PATH=${agentPath}\nWAZUH_MANAGER=127.0.0.1\n`;
    } else if (componentType === '2') {
      // Wazuh Manager
      wazuhConfig = `\n# Configurações do Wazuh Manager\nWAZUH_MANAGER_PATH=/var/ossec/bin/wazuh-control\nWAZUH_API_URL=https://localhost:55000\nWAZUH_API_USER=wazuh-wui\nWAZUH_API_PASSWORD=wazuh-wui\n`;
    } else {
      // Wazuh Dashboard
      wazuhConfig = `\n# Configurações do Wazuh Dashboard\nWAZUH_DASHBOARD_URL=https://localhost:443\nWAZUH_DASHBOARD_USER=admin\nWAZUH_DASHBOARD_PASSWORD=admin\n`;
    }
    
    // Atualizar ou adicionar configuração do Wazuh
    if (envContent.includes('WAZUH_')) {
      // Substituir configurações existentes
      const regex = /\n# Configurações do Wazuh.*?\n\n/s;
      if (regex.test(envContent)) {
        envContent = envContent.replace(regex, wazuhConfig + '\n');
      } else {
        envContent += wazuhConfig;
      }
    } else {
      // Adicionar novas configurações
      envContent += wazuhConfig;
    }
    
    // Salvar arquivo atualizado
    fs.writeFileSync(envPath, envContent);
    console.log(`✅ Arquivo .env atualizado com as configurações do Wazuh`);
  } catch (error) {
    console.error(`⚠️ Aviso: Não foi possível atualizar o arquivo .env: ${error.message}`);
    console.log('Por favor, atualize manualmente as configurações do Wazuh no arquivo .env');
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
installWazuh();
