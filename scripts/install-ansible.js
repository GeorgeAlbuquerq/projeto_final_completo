#!/usr/bin/env node

/**
 * Script para instalação do Ansible
 * Este script automatiza a instalação do Ansible em diferentes sistemas operacionais
 */

console.log('\n=== INSTALAÇÃO DO ANSIBLE ===\n');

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
async function installAnsible() {
  try {
    console.log('Detectando sistema operacional...');
    const platform = os.platform();
    const release = os.release();
    
    console.log(`Sistema detectado: ${platform} (${release})`);
    
    // Verificar se o Ansible já está instalado
    try {
      const ansibleVersion = execSync('ansible --version').toString().trim().split('\n')[0];
      console.log(`\nAnsible já está instalado: ${ansibleVersion}`);
      
      const reinstall = await question('Deseja reinstalar? (s/n) [n]: ', 'n');
      if (reinstall.toLowerCase() !== 's') {
        console.log('Instalação cancelada pelo usuário.');
        rl.close();
        return;
      }
    } catch (error) {
      // Ansible não está instalado, continuar com a instalação
    }
    
    console.log('\nIniciando instalação do Ansible...');
    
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
    const ansibleVersion = execSync('ansible --version').toString().trim().split('\n')[0];
    console.log(`\n✅ Ansible instalado com sucesso: ${ansibleVersion}`);
    
    // Configurar diretórios do Ansible
    await setupAnsibleDirectories();
    
    // Atualizar arquivo .env
    updateEnvFile();
    
    console.log('\n=== INSTALAÇÃO CONCLUÍDA COM SUCESSO ===');
    console.log('\nPara verificar a instalação, execute:');
    console.log('  ansible --version');
    console.log('\nPara testar a conexão com hosts locais, execute:');
    console.log('  ansible localhost -m ping');
    
    rl.close();
  } catch (error) {
    console.error('\n❌ Erro durante a instalação:', error.message);
    console.log('\nPor favor, tente instalar manualmente seguindo as instruções em:');
    console.log('  https://docs.ansible.com/ansible/latest/installation_guide/intro_installation.html');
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
      execSync('sudo apt-get install -y software-properties-common', { stdio: 'inherit' });
      execSync('sudo apt-add-repository --yes --update ppa:ansible/ansible', { stdio: 'inherit' });
      execSync('sudo apt-get install -y ansible', { stdio: 'inherit' });
    } else if (id === 'centos' || id === 'rhel') {
      // CentOS/RHEL
      console.log('Instalando no CentOS/RHEL...');
      execSync('sudo yum install -y epel-release', { stdio: 'inherit' });
      execSync('sudo yum install -y ansible', { stdio: 'inherit' });
    } else if (id === 'fedora') {
      // Fedora
      console.log('Instalando no Fedora...');
      execSync('sudo dnf install -y ansible', { stdio: 'inherit' });
    } else if (id === 'alpine') {
      // Alpine
      console.log('Instalando no Alpine...');
      execSync('sudo apk add ansible', { stdio: 'inherit' });
    } else {
      // Instalação via pip (genérica)
      console.log('Usando instalação via pip...');
      execSync('sudo apt-get update || sudo yum update -y || sudo dnf update -y || true', { stdio: 'inherit' });
      execSync('sudo apt-get install -y python3-pip || sudo yum install -y python3-pip || sudo dnf install -y python3-pip || true', { stdio: 'inherit' });
      execSync('sudo pip3 install ansible', { stdio: 'inherit' });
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
    
    // Instalar Ansible via Homebrew
    execSync('brew install ansible', { stdio: 'inherit' });
  } catch (error) {
    throw new Error(`Falha ao instalar no macOS: ${error.message}`);
  }
}

// Instalar no Windows
async function installOnWindows() {
  try {
    console.log('Instalando no Windows...');
    console.log('Nota: O Ansible não é oficialmente suportado no Windows como controlador.');
    console.log('Instalando via WSL (Windows Subsystem for Linux)...');
    
    // Verificar se o WSL está instalado
    try {
      execSync('wsl --status');
    } catch (error) {
      console.log('WSL não encontrado. Instalando WSL...');
      execSync('powershell -Command "Start-Process powershell -Verb RunAs -ArgumentList \'-Command Enable-WindowsOptionalFeature -Online -FeatureName Microsoft-Windows-Subsystem-Linux\'', { stdio: 'inherit' });
      
      console.log('\nPor favor, reinicie o computador e execute este script novamente após a reinicialização.');
      console.log('Após reiniciar, você precisará instalar uma distribuição Linux do Microsoft Store.');
      
      rl.close();
      process.exit(0);
    }
    
    // Verificar se há uma distribuição Linux instalada
    try {
      execSync('wsl -l');
    } catch (error) {
      console.log('Nenhuma distribuição Linux encontrada no WSL.');
      console.log('Por favor, instale uma distribuição Linux do Microsoft Store e execute este script novamente.');
      
      rl.close();
      process.exit(0);
    }
    
    // Instalar Ansible no WSL
    console.log('Instalando Ansible no WSL...');
    execSync('wsl sudo apt-get update', { stdio: 'inherit' });
    execSync('wsl sudo apt-get install -y software-properties-common', { stdio: 'inherit' });
    execSync('wsl sudo apt-add-repository --yes --update ppa:ansible/ansible', { stdio: 'inherit' });
    execSync('wsl sudo apt-get install -y ansible', { stdio: 'inherit' });
    
    // Criar script wrapper para facilitar o uso
    const wrapperPath = path.join(process.env.USERPROFILE, 'ansible-wrapper.bat');
    const wrapperContent = '@echo off\nwsl ansible %*';
    fs.writeFileSync(wrapperPath, wrapperContent);
    
    console.log(`\nCriado script wrapper em ${wrapperPath}`);
    console.log('Para usar o Ansible no Windows, execute:');
    console.log('  ansible-wrapper.bat <comandos>');
  } catch (error) {
    throw new Error(`Falha ao instalar no Windows: ${error.message}`);
  }
}

// Configurar diretórios do Ansible
async function setupAnsibleDirectories() {
  try {
    console.log('\nConfigurando diretórios do Ansible...');
    
    // Determinar o diretório base do Ansible
    let ansibleDir;
    if (os.platform() === 'win32') {
      ansibleDir = path.join(process.env.USERPROFILE, '.ansible');
    } else {
      ansibleDir = path.join(os.homedir(), '.ansible');
    }
    
    // Criar diretórios
    const dirs = [
      ansibleDir,
      path.join(ansibleDir, 'playbooks'),
      path.join(ansibleDir, 'roles'),
      path.join(ansibleDir, 'inventory')
    ];
    
    for (const dir of dirs) {
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
        console.log(`Criado diretório: ${dir}`);
      }
    }
    
    // Criar arquivo de inventário padrão
    const inventoryPath = path.join(ansibleDir, 'inventory', 'hosts');
    if (!fs.existsSync(inventoryPath)) {
      const inventoryContent = `# Inventário padrão do Ansible
# Gerado automaticamente em ${new Date().toISOString()}

[local]
localhost ansible_connection=local

[webservers]
# exemplo-web-1 ansible_host=192.168.1.101
# exemplo-web-2 ansible_host=192.168.1.102

[dbservers]
# exemplo-db-1 ansible_host=192.168.1.201
# exemplo-db-2 ansible_host=192.168.1.202

[all:vars]
ansible_python_interpreter=/usr/bin/python3
`;
      fs.writeFileSync(inventoryPath, inventoryContent);
      console.log(`Criado arquivo de inventário padrão: ${inventoryPath}`);
    }
    
    // Criar playbook de exemplo
    const playbookPath = path.join(ansibleDir, 'playbooks', 'exemplo.yml');
    if (!fs.existsSync(playbookPath)) {
      const playbookContent = `---
# Playbook de exemplo
# Gerado automaticamente em ${new Date().toISOString()}

- name: Playbook de exemplo
  hosts: localhost
  become: no
  
  tasks:
    - name: Verificar versão do Ansible
      debug:
        msg: "Ansible {{ ansible_version.full }} está funcionando corretamente!"
    
    - name: Obter informações do sistema
      setup:
      register: system_info
    
    - name: Mostrar informações do sistema
      debug:
        msg: "Sistema operacional: {{ system_info.ansible_facts.ansible_distribution }} {{ system_info.ansible_facts.ansible_distribution_version }}"
`;
      fs.writeFileSync(playbookPath, playbookContent);
      console.log(`Criado playbook de exemplo: ${playbookPath}`);
    }
    
    // Criar arquivo de configuração
    const configPath = path.join(ansibleDir, 'ansible.cfg');
    if (!fs.existsSync(configPath)) {
      const configContent = `# Configuração do Ansible
# Gerado automaticamente em ${new Date().toISOString()}

[defaults]
inventory = ${path.join(ansibleDir, 'inventory', 'hosts')}
roles_path = ${path.join(ansibleDir, 'roles')}
host_key_checking = False
retry_files_enabled = False
stdout_callback = yaml
bin_ansible_callbacks = True

[privilege_escalation]
become = True
become_method = sudo
become_user = root
become_ask_pass = False
`;
      fs.writeFileSync(configPath, configContent);
      console.log(`Criado arquivo de configuração: ${configPath}`);
    }
    
    console.log('✅ Diretórios do Ansible configurados com sucesso');
    
    return ansibleDir;
  } catch (error) {
    console.error(`⚠️ Aviso: Não foi possível configurar diretórios do Ansible: ${error.message}`);
    console.log('Por favor, configure manualmente os diretórios do Ansible');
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
    
    // Obter caminho do Ansible
    let ansiblePath = '';
    try {
      ansiblePath = execSync('which ansible').toString().trim();
    } catch (error) {
      // No Windows, usar o wrapper
      if (os.platform() === 'win32') {
        ansiblePath = path.join(process.env.USERPROFILE, 'ansible-wrapper.bat');
      } else {
        ansiblePath = '/usr/bin/ansible';
      }
    }
    
    // Atualizar ou adicionar configuração do Ansible
    if (envContent.includes('ANSIBLE_PATH=')) {
      envContent = envContent.replace(/ANSIBLE_PATH=.*$/m, `ANSIBLE_PATH=${ansiblePath}`);
    } else {
      envContent += `\n# Configurações do Ansible\nANSIBLE_PATH=${ansiblePath}\n`;
    }
    
    // Salvar arquivo atualizado
    fs.writeFileSync(envPath, envContent);
    console.log(`✅ Arquivo .env atualizado com o caminho do Ansible: ${ansiblePath}`);
  } catch (error) {
    console.error(`⚠️ Aviso: Não foi possível atualizar o arquivo .env: ${error.message}`);
    console.log('Por favor, atualize manualmente o caminho do Ansible no arquivo .env');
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
installAnsible();
