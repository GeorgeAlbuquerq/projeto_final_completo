#!/usr/bin/env node

/**
 * Script para instalação do OpenVAS
 * Este script automatiza a instalação do OpenVAS (GVM - Greenbone Vulnerability Management)
 */

console.log('\n=== INSTALAÇÃO DO OPENVAS (GREENBONE VULNERABILITY MANAGEMENT) ===\n');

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
async function installOpenVAS() {
  try {
    console.log('Detectando sistema operacional...');
    const platform = os.platform();
    const release = os.release();
    
    console.log(`Sistema detectado: ${platform} (${release})`);
    
    // Verificar se o OpenVAS já está instalado
    try {
      const gvmdVersion = execSync('gvmd --version').toString().trim();
      console.log(`\nOpenVAS/GVM já está instalado: ${gvmdVersion}`);
      
      const reinstall = await question('Deseja reinstalar? (s/n) [n]: ', 'n');
      if (reinstall.toLowerCase() !== 's') {
        console.log('Instalação cancelada pelo usuário.');
        rl.close();
        return;
      }
    } catch (error) {
      // OpenVAS não está instalado, continuar com a instalação
    }
    
    console.log('\nIniciando instalação do OpenVAS/GVM...');
    console.log('Nota: A instalação do OpenVAS pode levar bastante tempo (30-60 minutos).');
    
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
    try {
      const gvmdVersion = execSync('gvmd --version').toString().trim();
      console.log(`\n✅ OpenVAS/GVM instalado com sucesso: ${gvmdVersion}`);
    } catch (error) {
      console.log('\n⚠️ Não foi possível verificar a versão do OpenVAS/GVM.');
      console.log('   A instalação pode ter sido concluída, mas é necessário reiniciar o sistema ou verificar manualmente.');
    }
    
    // Configurar OpenVAS
    await configureOpenVAS();
    
    // Atualizar arquivo .env com placeholders
    updateEnvFileWithPlaceholders();
    
    console.log('\n=== INSTALAÇÃO CONCLUÍDA COM SUCESSO ===');
    console.log('\nIMPORTANTE: Verifique a saída do setup do OpenVAS (gvm-setup ou similar) para as credenciais de administrador geradas.');
    console.log('            Atualize as variáveis OPENVAS_USERNAME e OPENVAS_PASSWORD no arquivo .env com as credenciais corretas.');
    console.log('\nPara verificar o status do OpenVAS, execute:');
    console.log('  sudo gvm-check-setup');
    console.log('\nPara acessar a interface web do OpenVAS:');
    console.log('  https://localhost:9392');
    
    rl.close();
  } catch (error) {
    console.error('\n❌ Erro durante a instalação:', error.message);
    console.log('\nPor favor, tente instalar manualmente seguindo as instruções em:');
    console.log('  https://greenbone.github.io/docs/latest/');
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
      
      // Adicionar repositório PPA do Greenbone
      console.log('\nAdicionando repositório PPA do Greenbone...');
      execSync('sudo apt-get update', { stdio: 'inherit' });
      execSync('sudo apt-get install -y software-properties-common', { stdio: 'inherit' });
      execSync('sudo add-apt-repository -y ppa:mrazavi/gvm', { stdio: 'inherit' });
      
      // Instalar OpenVAS/GVM
      console.log('\nInstalando OpenVAS/GVM...');
      execSync('sudo apt-get update', { stdio: 'inherit' });
      execSync('sudo apt-get install -y gvm', { stdio: 'inherit' });
      
      // Configurar banco de dados e usuário (gvm-setup geralmente mostra a senha gerada)
      console.log('\nConfigurando banco de dados e usuário inicial (gvm-setup)...');
      console.log('   *** Preste atenção à senha gerada para o usuário admin ***');
      execSync('sudo gvm-setup', { stdio: 'inherit' });
      
      // Iniciar serviços
      console.log('\nIniciando serviços...');
      execSync('sudo systemctl enable gvmd', { stdio: 'inherit' });
      execSync('sudo systemctl enable ospd-openvas', { stdio: 'inherit' });
      execSync('sudo systemctl start gvmd', { stdio: 'inherit' });
      execSync('sudo systemctl start ospd-openvas', { stdio: 'inherit' });
    } else if (id === 'centos' || id === 'rhel' || id === 'fedora') {
      // CentOS/RHEL/Fedora - Instalação manual é complexa e propensa a erros
      console.log('Instalação manual no CentOS/RHEL/Fedora não é recomendada por este script.');
      console.log('Recomendamos usar a instalação via PPA no Ubuntu/Debian ou Docker.');
      throw new Error('Instalação manual em CentOS/RHEL/Fedora não suportada pelo script.');
      // O código de compilação anterior foi removido por ser complexo e difícil de manter.
    } else {
      console.log('Distribuição não suportada para instalação automatizada do OpenVAS.');
      console.log('Por favor, instale o OpenVAS manualmente seguindo as instruções em:');
      console.log('  https://greenbone.github.io/docs/latest/');
      throw new Error('Distribuição Linux não suportada.');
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
    
    // Instalar OpenVAS via Homebrew
    console.log('\nInstalando OpenVAS via Homebrew (isso pode levar algum tempo)...');
    execSync('brew install gvm', { stdio: 'inherit' });
    
    // Configurar OpenVAS (gvm-setup geralmente mostra a senha gerada)
    console.log('\nConfigurando OpenVAS (gvm-setup)...');
    console.log('   *** Preste atenção à senha gerada para o usuário admin ***');
    execSync('brew services start redis', { stdio: 'inherit' });
    execSync('gvm-setup', { stdio: 'inherit' });
    
    // Iniciar serviços
    console.log('\nIniciando serviços...');
    execSync('brew services start gvm', { stdio: 'inherit' });
  } catch (error) {
    throw new Error(`Falha ao instalar no macOS: ${error.message}`);
  }
}

// Instalar no Windows
async function installOnWindows() {
  try {
    console.log('Instalando no Windows...');
    console.log('Nota: O OpenVAS não é oficialmente suportado no Windows como servidor.');
    console.log('Recomendamos usar uma máquina virtual Linux ou Docker para executar o OpenVAS.');
    
    const useDocker = await question('\nDeseja instalar o OpenVAS usando Docker? (s/n) [s]: ', 's');
    if (useDocker.toLowerCase() !== 's') {
      console.log('Instalação cancelada pelo usuário.');
      return;
    }
    
    // Verificar se o Docker está instalado
    try {
      execSync('docker --version');
    } catch (error) {
      console.log('Docker não encontrado. Por favor, instale o Docker Desktop para Windows:');
      console.log('  https://www.docker.com/products/docker-desktop');
      throw new Error('Docker é necessário para instalar o OpenVAS no Windows');
    }
    
    // Baixar e executar o contêiner do OpenVAS
    console.log('\nBaixando e executando o contêiner do OpenVAS (securecompliance/gvm)...');
    execSync('docker pull securecompliance/gvm', { stdio: 'inherit' });
    // Mapear portas e montar volume para persistência de dados
    execSync('docker volume create gvm-data', { stdio: 'inherit' });
    execSync('docker run -d --name openvas -p 9392:9392 -p 9390:9390 -v gvm-data:/var/lib/gvm securecompliance/gvm', { stdio: 'inherit' });
    
    console.log('\nO contêiner do OpenVAS está sendo iniciado. Isso pode levar alguns minutos.');
    console.log('Para verificar o status, execute:');
    console.log('  docker logs -f openvas');
    console.log('\nPara acessar a interface web do OpenVAS:');
    console.log('  https://localhost:9392');
    console.log('  Usuário padrão (pode ser alterado na primeira execução): admin');
    console.log('  Senha padrão (pode ser alterada na primeira execução): admin');
    console.log('  *** Verifique os logs do contêiner para a senha real se ela for gerada ***');

  } catch (error) {
    throw new Error(`Falha ao instalar no Windows: ${error.message}`);
  }
}

// Configurar OpenVAS (principalmente atualização de feeds)
async function configureOpenVAS() {
  try {
    console.log('\nConfigurando OpenVAS (Atualizando Feeds)...');
    
    // Atualizar feeds de vulnerabilidades
    console.log('\nAtualizando feeds de vulnerabilidades (isso pode levar MUITO tempo)...');
    try {
      // Tentar executar com sudo se for Linux/macOS
      const sudoPrefix = (os.platform() === 'linux' || os.platform() === 'darwin') ? 'sudo ' : '';
      execSync(`${sudoPrefix}greenbone-feed-sync --type GVMD_DATA`, { stdio: 'inherit' });
      execSync(`${sudoPrefix}greenbone-feed-sync --type SCAP`, { stdio: 'inherit' });
      execSync(`${sudoPrefix}greenbone-feed-sync --type CERT`, { stdio: 'inherit' });
    } catch (error) {
      console.log('\n⚠️ Não foi possível atualizar os feeds de vulnerabilidades automaticamente.');
      console.log('   Você pode atualizá-los manualmente após a instalação com:');
      console.log('   sudo greenbone-feed-sync');
    }
    
    // Verificar configuração
    console.log('\nVerificando configuração do OpenVAS...');
    try {
      const sudoPrefix = (os.platform() === 'linux' || os.platform() === 'darwin') ? 'sudo ' : '';
      execSync(`${sudoPrefix}gvm-check-setup`, { stdio: 'inherit' });
    } catch (error) {
      console.log('\n⚠️ Verificação de configuração falhou. Isso pode ser normal durante a instalação inicial.');
      console.log('   Você pode verificar a configuração manualmente após a instalação com:');
      console.log('   sudo gvm-check-setup');
    }
    
    console.log('\n✅ Configuração básica do OpenVAS concluída (Feeds atualizados/verificados).');
  } catch (error) {
    console.error(`\n⚠️ Aviso: Não foi possível configurar o OpenVAS completamente: ${error.message}`);
    console.log('   Você pode configurar manualmente após a instalação.');
  }
}

// Atualizar arquivo .env com placeholders
function updateEnvFileWithPlaceholders() {
  try {
    const envPath = path.join(process.cwd(), '.env');
    
    // Verificar se o arquivo .env existe
    if (!fs.existsSync(envPath)) {
      console.log('Arquivo .env não encontrado. Criando novo arquivo...');
      fs.writeFileSync(envPath, '# Configurações da Central de Segurança Integrada\n\n');
    }
    
    // Ler conteúdo atual
    let envContent = fs.readFileSync(envPath, 'utf8');
    
    // Definir URL padrão
    let openvasUrl = 'https://localhost:9392';
    
    // Adicionar/Atualizar placeholders comentados para OpenVAS no .env
    const openvasConfig = `
# --- Configurações do OpenVAS --- 
# Verifique a saída do setup (gvm-setup) ou logs para as credenciais corretas
# OPENVAS_URL=${openvasUrl}
# OPENVAS_USERNAME=admin_gerado_pelo_setup
# OPENVAS_PASSWORD=senha_gerada_pelo_setup
`;

    // Remover configurações antigas do OpenVAS se existirem
    envContent = envContent.replace(/^#?OPENVAS_URL=.*$/gm, '');
    envContent = envContent.replace(/^#?OPENVAS_USERNAME=.*$/gm, '');
    envContent = envContent.replace(/^#?OPENVAS_PASSWORD=.*$/gm, '');
    envContent = envContent.replace(/^# --- Configurações do OpenVAS ---.*$/gm, '');
    envContent = envContent.replace(/\n{3,}/g, '\n\n'); // Limpar linhas em branco extras

    // Adicionar os novos placeholders comentados
    envContent += openvasConfig;
    
    // Salvar arquivo atualizado
    fs.writeFileSync(envPath, envContent.trim() + '\n'); // Adicionar uma nova linha no final
    console.log(`✅ Placeholders para OpenVAS adicionados/atualizados no arquivo .env.`);
    console.log(`   Lembre-se de descomentar e preencher OPENVAS_USERNAME e OPENVAS_PASSWORD com as credenciais corretas.`);

  } catch (error) {
    console.error(`⚠️ Aviso: Não foi possível atualizar o arquivo .env: ${error.message}`);
    console.log('Por favor, adicione manualmente as configurações do OpenVAS no arquivo .env');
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
installOpenVAS();

