#!/usr/bin/env node

/**
 * Script principal de instalação da Central de Segurança Integrada v4.7 (Melhorado)
 * Este script coordena a instalação de todos os componentes do sistema, garantindo opcionalidade.
 * 
 * Uso: node scripts/install.js [--verbose]
 */

console.log("\n=================================================================");
console.log("=== INSTALAÇÃO DA CENTRAL DE SEGURANÇA INTEGRADA v4.7 (Melhorado) ===");
console.log("=================================================================\n");

const { execSync, exec } = require("child_process");
const fs = require("fs");
const path = require("path");
const readline = require("readline");
const os = require("os");

// --- Configuração do Modo Verbose ---
const args = process.argv.slice(2);
const isVerbose = args.includes("--verbose");

function logVerbose(message) {
  if (isVerbose) {
    console.log(`[VERBOSE] ${message}`);
  }
}

logVerbose("Modo verbose ativado.");
// -------------------------------------

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout,
});

const MIN_NODE_VERSION_REQUIRED = 14;

// Mapeamento de componentes e seus scripts de instalação
const optionalComponents = {
  mongodb: { name: "MongoDB (Banco de Dados)", script: "install-mongodb.js", customInstall: installMongoDatabaseServer },
  openvas: { name: "OpenVAS (Scanner de Rede)", script: "install-openvas.js" },
  zap: { name: "OWASP ZAP (Scanner Web)", script: "install-owasp-zap.js" },
  metasploit: { name: "Metasploit Framework (Pentest)", script: "install-metasploit.js" },
  trivy: { name: "Trivy (Scanner de Imagem/FS)", script: "install-trivy.js" },
  harbor: { name: "Harbor + Trivy (Registry + Scanner)", script: "install-harbor.js" },
  ansible: { name: "Ansible (Automação)", script: "install-ansible.js" },
  wazuh: { name: "Wazuh (Monitoramento)", script: "install-wazuh.js" },
};

// Função principal
async function installSystem() {
  try {
    console.log("Bem-vindo ao instalador da Central de Segurança Integrada v4.7\n");
    console.log("Este script irá guiá-lo através do processo de instalação.");
    console.log("Você poderá escolher quais componentes opcionais deseja instalar.");
    console.log("Para ver mais detalhes durante a execução, rode com: node scripts/install.js --verbose\n");

    logVerbose("Iniciando a função principal installSystem.");

    // 1. Verificar/Instalar Node.js
    logVerbose("Etapa 1: Chamando ensureNodeJS...");
    await executeStep(ensureNodeJS, "Verificar/Instalar Node.js");
    logVerbose("Etapa 1: ensureNodeJS concluída.");

    // 2. Verificar Ambiente Adicional
    logVerbose("Etapa 2: Chamando checkAdditionalEnvironment...");
    await executeStep(checkAdditionalEnvironment, "Verificar Ambiente Adicional");
    logVerbose("Etapa 2: checkAdditionalEnvironment concluída.");

    // 3. Instalar dependências do Node.js (npm install)
    logVerbose("Etapa 3: Chamando installNodeDependencies...");
    await executeStep(installNodeDependencies, "Instalar Dependências do Projeto (npm install)");
    logVerbose("Etapa 3: installNodeDependencies concluída.");

    // 4. Configurar ambiente (.env)
    logVerbose("Etapa 4: Chamando setupEnvironment...");
    await executeStep(setupEnvironment, "Configurar Arquivo de Ambiente (.env)");
    logVerbose("Etapa 4: setupEnvironment concluída.");

    // 5. Oferecer instalação de componentes opcionais
    logVerbose("Etapa 5: Chamando installOptionalComponentsMenu...");
    await executeStep(installOptionalComponentsMenu, "Instalar Componentes Opcionais");
    logVerbose("Etapa 5: installOptionalComponentsMenu concluída.");

    // 6. Inicializar banco de dados (se MongoDB foi instalado ou já existe)
    logVerbose("Etapa 6: Chamando initializeDatabase...");
    await executeStep(initializeDatabase, "Inicializar Banco de Dados");
    logVerbose("Etapa 6: initializeDatabase concluída.");

    // 7. Finalizar instalação
    console.log("\n=======================================");
    console.log("=== INSTALAÇÃO CONCLUÍDA COM SUCESSO ===");
    console.log("=======================================\n");
    console.log("Para iniciar a aplicação, execute:");
    console.log("  npm run dev");
    console.log("\nPara acessar a aplicação, abra em seu navegador:");
    // Ler a porta do .env se possível, senão usar padrão
    let port = 4000;
    try {
        logVerbose("Lendo porta do arquivo .env para mensagem final...");
        const envContent = fs.readFileSync(path.join(process.cwd(), ".env"), "utf8");
        const portMatch = envContent.match(/^PORT=(\d+)/m);
        if (portMatch) port = portMatch[1];
        logVerbose(`Porta encontrada: ${port}`);
    } catch (e) { 
        logVerbose(`Erro ao ler .env para porta: ${e.message}. Usando porta padrão 4000.`);
        /* Ignorar erro se .env não existir ou for inválido */ 
    }
    console.log(`  http://localhost:${port}`);
    console.log("\nCredenciais padrão (se o banco foi inicializado):");
    console.log("  Usuário: admin");
    console.log("  Senha: admin");
    console.log("\nLembre-se de verificar e atualizar as credenciais e configurações no arquivo .env conforme necessário, especialmente após a instalação de componentes opcionais.");

    logVerbose("Fechando interface readline.");
    rl.close();
  } catch (error) {
    console.error("\n=====================================");
    console.error("=== ❌ ERRO FATAL NA INSTALAÇÃO ===");
    console.error("=====================================\n");
    console.error(`Erro: ${error.message}`);
    if (isVerbose && error.stack) {
        console.error("\nStack Trace:");
        console.error(error.stack);
    }
    if (error.stderr) {
        console.error("\nSaída de Erro (stderr):");
        console.error(error.stderr);
    }
    console.log("\nPor favor, corrija o erro e tente novamente ou instale manualmente seguindo as instruções no README.md");
    logVerbose("Fechando interface readline devido a erro.");
    rl.close();
    process.exit(1);
  }
}

// Função wrapper para executar etapas com feedback
async function executeStep(stepFunction, stepName) {
    console.log(`\n--- Etapa: ${stepName} ---`);
    try {
        await stepFunction();
        console.log(`✅ Etapa "${stepName}" concluída com sucesso.`);
    } catch (error) {
        console.error(`\n❌ Erro na etapa "${stepName}": ${error.message}`);
        // Anexar stderr ao erro se disponível, para melhor diagnóstico
        if (error.stderr) {
            error.message += `\nStderr: ${error.stderr}`;
        }
        throw error; // Re-lança o erro para interromper a instalação
    }
}

// 1. Garantir Node.js
async function ensureNodeJS() {
    logVerbose("Iniciando ensureNodeJS.");
    try {
        // Tenta executar o script dedicado de instalação/verificação do Node.js
        logVerbose("Tentando executar script install-nodejs.js...");
        await runScript("install-nodejs.js", false); // false para não lançar erro se o script falhar
        logVerbose("Script install-nodejs.js executado (ou pulado).");
        
        // Verifica novamente após a tentativa de instalação
        logVerbose("Verificando versão do Node.js via 'node --version'...");
        const nodeVersion = execSync("node --version").toString().trim();
        logVerbose(`Versão detectada: ${nodeVersion}`);
        const versionMatch = nodeVersion.match(/v(\d+)\./);
        if (!versionMatch || parseInt(versionMatch[1]) < MIN_NODE_VERSION_REQUIRED) {
            throw new Error(`Versão do Node.js (${nodeVersion}) não atende ao requisito mínimo (>= v${MIN_NODE_VERSION_REQUIRED}.x) após tentativa de instalação.`);
        }
        console.log(`   Node.js ${nodeVersion} verificado.`);
    } catch (error) {
        console.error("\n   Erro ao verificar/instalar Node.js:", error.message);
        console.log("   Por favor, instale o Node.js (versão 14.x ou superior) manualmente e tente novamente.");
        console.log("   Instruções: https://nodejs.org/");
        logVerbose("Erro em ensureNodeJS. Lançando exceção.");
        throw error; // Interrompe a instalação
    }
    logVerbose("ensureNodeJS concluído com sucesso.");
}

// 2. Verificar Ambiente Adicional
async function checkAdditionalEnvironment() {
  logVerbose("Iniciando checkAdditionalEnvironment.");

  // Verificar npm
  try {
    logVerbose("Verificando versão do npm via 'npm --version'...");
    const npmVersion = execSync("npm --version").toString().trim();
    console.log(`   npm instalado: ${npmVersion}`);
  } catch (error) {
    logVerbose("Erro ao verificar npm. Lançando exceção.");
    throw new Error("npm não encontrado. O npm é necessário e geralmente vem com o Node.js.");
  }

  // Verificar sistema operacional
  logVerbose("Verificando sistema operacional via os.platform() e os.release()...");
  const platform = os.platform();
  const release = os.release();
  console.log(`   Sistema operacional: ${platform} (${release})`);
  if (platform === 'linux') {
      try {
          logVerbose("Tentando ler /etc/os-release para detalhes da distribuição Linux...");
          const osRelease = fs.readFileSync("/etc/os-release", "utf8");
          const prettyNameMatch = osRelease.match(/^PRETTY_NAME="(.*)"$/m);
          if (prettyNameMatch) {
              console.log(`     Distribuição: ${prettyNameMatch[1]}`);
              logVerbose(`Distribuição detectada: ${prettyNameMatch[1]}`);
          }
      } catch (e) { 
          logVerbose(`Não foi possível ler /etc/os-release: ${e.message}`);
          /* Ignorar se /etc/os-release não existir */ 
      }
  }

  // Verificar espaço em disco (informativo)
  try {
    let diskSpaceCmd;
    if (platform === "win32") {
      diskSpaceCmd = "wmic logicaldisk get freespace,caption";
    } else {
      diskSpaceCmd = "df -h /";
    }
    logVerbose(`Verificando espaço em disco via comando: ${diskSpaceCmd}...`);
    const diskSpace = execSync(diskSpaceCmd).toString();
    console.log("   Espaço em disco disponível (partição raiz/principal):");
    console.log(diskSpace.split('\n').map(line => `     ${line}`).join('\n')); // Indentar saída
  } catch (error) {
    logVerbose(`Não foi possível verificar espaço em disco: ${error.message}`);
    console.log("   ⚠️ Não foi possível verificar o espaço em disco.");
  }

  logVerbose("checkAdditionalEnvironment concluído com sucesso.");
}

// 3. Instalar dependências do Node.js
async function installNodeDependencies() {
  logVerbose("Iniciando installNodeDependencies.");

  const installDeps = await question("Deseja instalar as dependências do Node.js (executar 'npm install')? (s/n) [s]: ", "s");
  if (installDeps.toLowerCase() !== "s") {
    logVerbose("Usuário optou por não instalar dependências.");
    console.log("   Instalação de dependências ignorada pelo usuário.");
    return;
  }

  try {
    console.log("   Executando 'npm install'... (Isso pode levar alguns minutos)");
    logVerbose("Iniciando 'npm install'...");
    // Usar spawn para melhor feedback em tempo real, se necessário, mas execSync é mais simples aqui
    execSync("npm install", { stdio: isVerbose ? "inherit" : "pipe" }); // Mostrar output apenas em modo verbose
    logVerbose("'npm install' concluído.");
    console.log("   Dependências do Node.js instaladas com sucesso.");
  } catch (error) {
    logVerbose(`Erro durante 'npm install': ${error.message}`);
    // Anexar stderr ao erro
    error.stderr = error.stderr ? error.stderr.toString() : 'N/A';
    throw new Error(`Falha ao instalar dependências do Node.js: ${error.message}`);
  }
  logVerbose("installNodeDependencies concluído com sucesso.");
}

// 4. Configurar ambiente (.env)
async function setupEnvironment() {
  logVerbose("Iniciando setupEnvironment.");

  const envPath = path.join(process.cwd(), ".env");
  let envConfig = {};
  let envExists = fs.existsSync(envPath);
  logVerbose(`Verificando existência do arquivo .env em ${envPath}. Existe: ${envExists}`);

  if (envExists) {
    console.log("   Arquivo .env encontrado.");
    logVerbose("Lendo configurações do .env existente...");
    envConfig = parseEnvFile(envPath);
    const updateEnv = await question("   Deseja revisar/atualizar as configurações no arquivo .env? (s/n) [n]: ", "n");
    if (updateEnv.toLowerCase() !== "s") {
      logVerbose("Usuário optou por não atualizar o .env.");
      console.log("   Configuração do .env mantida.");
      // Criar diretórios essenciais mesmo se não atualizar .env
      createEssentialDirs();
      logVerbose("setupEnvironment concluído (sem atualização do .env).");
      return;
    }
    // Fazer backup do arquivo .env atual
    const backupPath = path.join(process.cwd(), `.env.backup.${Date.now()}`);
    logVerbose(`Criando backup do .env em ${backupPath}...`);
    fs.copyFileSync(envPath, backupPath);
    console.log(`      Backup do arquivo .env criado em ${backupPath}`);
  } else {
    console.log("   Arquivo .env não encontrado. Vamos criar um novo.");
  }

  // Perguntas de configuração
  logVerbose("Iniciando perguntas para configuração do .env...");
  console.log("   Por favor, forneça as seguintes configurações (pressione Enter para usar o valor padrão):");
  const port = await question(`     Porta para a aplicação [${envConfig.PORT || 4000}]: `, envConfig.PORT || "4000");
  const mongoUri = await question(`     URI de conexão com o MongoDB [${envConfig.MONGODB_URI || 'mongodb://localhost:27017/centralSeguranca'}]: `, envConfig.MONGODB_URI || "mongodb://localhost:27017/centralSeguranca");
  const sessionSecret = envConfig.SESSION_SECRET || generateRandomString(32);
  console.log(`     SESSION_SECRET: ${sessionSecret} (Gerado automaticamente ou mantido)`);
  const logLevel = await question(`     Nível de log (error, warn, info, debug) [${envConfig.LOG_LEVEL || 'info'}]: `, envConfig.LOG_LEVEL || "info");

  console.log("\n   Configurações opcionais (deixe em branco se não usar):");
  const defectDojoUrl = await question(`     URL da API do DefectDojo (v2) [${envConfig.DEFECTDOJO_URL || ''}]: `, envConfig.DEFECTDOJO_URL || "");
  const defectDojoToken = await question(`     Token da API do DefectDojo [${envConfig.DEFECTDOJO_TOKEN || ''}]: `, envConfig.DEFECTDOJO_TOKEN || "");
  logVerbose("Perguntas para configuração do .env concluídas.");

  // Construir conteúdo do .env
  logVerbose("Construindo novo conteúdo do arquivo .env...");
  let envContent = `# Configurações da Central de Segurança Integrada
# Atualizado/Gerado em ${new Date().toISOString()}

# Configurações Básicas
PORT=${port}
NODE_ENV=${envConfig.NODE_ENV || 'development'} # Mude para 'production' em produção
MONGODB_URI=${mongoUri}
SESSION_SECRET=${sessionSecret}
LOG_LEVEL=${logLevel}
`;

  if (defectDojoUrl) {
    envContent += `
# Configurações do DefectDojo
DEFECTDOJO_URL=${defectDojoUrl}
DEFECTDOJO_TOKEN=${defectDojoToken}
`;
  }

  // Adicionar outras configurações existentes que não foram perguntadas (preservar)
  logVerbose("Preservando configurações antigas do .env (se existirem)...");
  const knownKeys = ["PORT", "NODE_ENV", "MONGODB_URI", "SESSION_SECRET", "LOG_LEVEL", "DEFECTDOJO_URL", "DEFECTDOJO_TOKEN"];
  for (const key in envConfig) {
      if (!knownKeys.includes(key) && !key.startsWith("#")) { // Preservar chaves desconhecidas e comentários
          envContent += `\n${key}=${envConfig[key]}`; 
          logVerbose(`   Preservando chave: ${key}`);
      }
  }
  // Adicionar placeholders para ferramentas se não existirem
  logVerbose("Adicionando placeholders comentados para configurações de ferramentas...");
  const toolPlaceholders = {
      TRIVY_PATH: "trivy",
      ANSIBLE_PATH: "ansible",
      OPENVAS_URL: "https://localhost:9392",
      OPENVAS_USERNAME: "seu_usuario_openvas",
      OPENVAS_PASSWORD: "sua_senha_openvas",
      ZAP_API_URL: "http://localhost:8080",
      ZAP_API_KEY: "sua_chave_api_zap",
      METASPLOIT_PATH: "msfconsole",
      WAZUH_MANAGER: "127.0.0.1",
      WAZUH_API_URL: "https://localhost:55000",
      WAZUH_API_USER: "seu_usuario_api_wazuh",
      WAZUH_API_PASSWORD: "sua_senha_api_wazuh",
      HARBOR_URL: "https://localhost:8443",
      HARBOR_USER: "seu_usuario_harbor",
      HARBOR_PASSWORD: "sua_senha_harbor"
  };

  for (const key in toolPlaceholders) {
      if (!envContent.includes(`${key}=`)) {
          envContent += `\n# ${key}=${toolPlaceholders[key]}`; // Adicionar como comentário se não existir
          logVerbose(`   Adicionando placeholder para: ${key}`);
      }
  }

  logVerbose(`Gravando conteúdo final no arquivo .env em ${envPath}...`);
  fs.writeFileSync(envPath, envContent.trim() + '\n');
  console.log(`   Arquivo .env ${envExists ? 'atualizado' : 'criado'} com sucesso.`);

  // Criar diretórios essenciais
  createEssentialDirs();

  logVerbose("setupEnvironment concluído com sucesso.");
}

// Função auxiliar para criar diretórios essenciais
function createEssentialDirs() {
    logVerbose("Iniciando createEssentialDirs.");
    const dirs = [
        path.join(process.cwd(), "logs"),
        path.join(process.cwd(), "uploads"),
        path.join(process.cwd(), "uploads", "reports") // Diretório para relatórios
    ];

    logVerbose("Verificando/Criando diretórios essenciais (logs, uploads, uploads/reports)...");
    for (const dir of dirs) {
        logVerbose(`Verificando diretório: ${dir}...`);
        if (!fs.existsSync(dir)) {
            logVerbose(`Diretório ${dir} não existe. Criando...`);
            fs.mkdirSync(dir, { recursive: true });
            console.log(`      Diretório criado: ${dir}`);
        } else {
            logVerbose(`Diretório ${dir} já existe.`);
        }
    }
    logVerbose("createEssentialDirs concluído.");
}

// 5. Instalar componentes opcionais (Menu Interativo)
async function installOptionalComponentsMenu() {
  logVerbose("Iniciando installOptionalComponentsMenu.");

  const choices = Object.entries(optionalComponents).map(([key, value], index) => ({ 
      key: key,
      name: `${index + 1}. ${value.name}`,
      script: value.script,
      customInstall: value.customInstall
  }));

  console.log("   Selecione os componentes opcionais que deseja instalar (separados por vírgula, ex: 1,3,5) ou deixe em branco para nenhum:");
  choices.forEach(choice => console.log(`     ${choice.name}`));
  const selection = await question("   Sua escolha: ");

  const selectedIndices = selection.split(',').map(s => parseInt(s.trim()) - 1).filter(index => !isNaN(index) && index >= 0 && index < choices.length);

  if (selectedIndices.length === 0) {
    logVerbose("Nenhum componente opcional selecionado.");
    console.log("   Nenhum componente opcional selecionado para instalação.");
    return;
  }

  console.log("\n   Instalando componentes selecionados...");
  for (const index of selectedIndices) {
    const component = choices[index];
    console.log(`\n   --- Instalando ${component.name} ---`);
    logVerbose(`Iniciando instalação do componente: ${component.key}`);
    try {
      if (component.customInstall) {
        logVerbose(`Executando instalação customizada para ${component.key}...`);
        await component.customInstall();
      } else if (component.script) {
        logVerbose(`Executando script de instalação: ${component.script}...`);
        await runScript(component.script);
      } else {
        console.log(`      ⚠️ Nenhuma ação de instalação definida para ${component.name}.`);
        logVerbose(`Nenhum script ou função customizada para ${component.key}.`);
      }
      console.log(`   ✅ ${component.name} instalado com sucesso.`);
      logVerbose(`Componente ${component.key} instalado.`);
    } catch (error) {
      console.error(`   ❌ Erro ao instalar ${component.name}: ${error.message}`);
      logVerbose(`Erro na instalação do componente ${component.key}: ${error.stack}`);
      const continueInstall = await question(`   Falha ao instalar ${component.name}. Deseja continuar com os outros componentes? (s/n) [s]: `, "s");
      if (continueInstall.toLowerCase() !== "s") {
        logVerbose("Usuário optou por interromper a instalação após falha em componente opcional.");
        throw new Error(`Instalação interrompida pelo usuário após falha em ${component.name}.`);
      }
      logVerbose("Usuário optou por continuar a instalação após falha em componente opcional.");
    }
  }
  logVerbose("installOptionalComponentsMenu concluído.");
}

// 6. Inicializar Banco de Dados
async function initializeDatabase() {
    logVerbose("Iniciando initializeDatabase.");
    
    // Verificar se MongoDB está acessível (lendo do .env)
    let mongoUri;
    try {
        const envContent = fs.readFileSync(path.join(process.cwd(), ".env"), "utf8");
        const mongoMatch = envContent.match(/^MONGODB_URI=(.*)$/m);
        if (mongoMatch) mongoUri = mongoMatch[1];
    } catch (e) {
        logVerbose(`Não foi possível ler MONGODB_URI do .env: ${e.message}`);
        console.log("   ⚠️ Não foi possível ler a URI do MongoDB do arquivo .env. Pulando inicialização do banco.");
        return;
    }

    if (!mongoUri) {
        console.log("   ⚠️ URI do MongoDB não definida no arquivo .env. Pulando inicialização do banco.");
        return;
    }

    const initDb = await question("   Deseja tentar inicializar o banco de dados MongoDB (criar usuário admin inicial)? (s/n) [s]: ", "s");
    if (initDb.toLowerCase() !== "s") {
        logVerbose("Usuário optou por não inicializar o banco de dados.");
        console.log("   Inicialização do banco de dados ignorada pelo usuário.");
        return;
    }

    try {
        console.log("   Executando script de inicialização do MongoDB...");
        logVerbose("Executando script: init-mongodb.js...");
        // Usar exec para rodar o script node separadamente
        await new Promise((resolve, reject) => {
            const initScriptPath = path.join(__dirname, "init-mongodb.js");
            const child = exec(`node "${initScriptPath}"`, (error, stdout, stderr) => {
                if (error) {
                    // Anexar stderr ao erro
                    error.stderr = stderr;
                    return reject(error);
                }
                console.log("      Output do script:");
                console.log(stdout.split('\n').map(line => `        ${line}`).join('\n')); // Indentar saída
                if (stderr) {
                    console.error("      Stderr do script:");
                    console.error(stderr.split('\n').map(line => `        ${line}`).join('\n'));
                }
                resolve();
            });
        });
        logVerbose("Script init-mongodb.js concluído.");
        console.log("   Script de inicialização do banco de dados executado.");
        console.log("   Verifique a saída acima para confirmar se o usuário 'admin' foi criado ou já existia.");
    } catch (error) {
        logVerbose(`Erro ao executar init-mongodb.js: ${error.message}`);
        console.error(`   ❌ Falha ao executar o script de inicialização do MongoDB: ${error.message}`);
        if (error.stderr) {
            console.error("      Stderr:", error.stderr);
        }
        console.log("   A aplicação pode não funcionar corretamente sem o usuário inicial.");
        console.log("   Você pode tentar executar o script manualmente: node scripts/init-mongodb.js");
        // Não interromper a instalação principal por falha na inicialização do DB
    }
    logVerbose("initializeDatabase concluído.");
}

// --- Funções Auxiliares ---

// Executar um script de instalação
async function runScript(scriptName, throwOnError = true) {
  const scriptPath = path.join(__dirname, scriptName);
  logVerbose(`Tentando executar script: ${scriptPath}`);
  try {
    // Usar exec para rodar o script node separadamente
    await new Promise((resolve, reject) => {
        const child = exec(`node "${scriptPath}"`, (error, stdout, stderr) => {
            if (error) {
                // Anexar stderr ao erro
                error.stderr = stderr;
                return reject(error);
            }
            if (isVerbose) {
                console.log(`[Output ${scriptName}]\n${stdout}`);
                if (stderr) {
                    console.error(`[Stderr ${scriptName}]\n${stderr}`);
                }
            }
            resolve();
        });
    });
    logVerbose(`Script ${scriptName} executado com sucesso.`);
  } catch (error) {
    logVerbose(`Erro ao executar ${scriptName}: ${error.message}`);
    if (throwOnError) {
      throw new Error(`Falha ao executar o script ${scriptName}: ${error.message}`);
    }
    console.log(`   ⚠️ Aviso: Falha ao executar o script ${scriptName}. Detalhes: ${error.message}`);
    if (error.stderr && isVerbose) {
        console.error("      Stderr:", error.stderr);
    }
  }
}

// Instalação customizada do MongoDB (exemplo, pode ser adaptado)
async function installMongoDatabaseServer() {
    logVerbose("Iniciando instalação customizada do MongoDB Server...");
    console.log("   Tentando instalar o servidor MongoDB...");
    try {
        await runScript("install-mongodb.js");
        console.log("   Servidor MongoDB instalado/verificado.");
    } catch (error) {
        console.error(`   ❌ Falha ao instalar o servidor MongoDB: ${error.message}`);
        console.log("      Certifique-se de ter o MongoDB Server instalado e rodando ou instale manualmente.");
        console.log("      Instruções: https://www.mongodb.com/try/download/community");
        // Não lançar erro aqui, permitir continuar sem o servidor local se o usuário fornecer URI externa
    }
    logVerbose("Instalação customizada do MongoDB Server concluída (ou falhou).");
}

// Função auxiliar para perguntas
function question(prompt, defaultValue = '') {
  return new Promise((resolve) => {
    rl.question(prompt, (answer) => {
      resolve(answer.trim() || defaultValue);
    });
  });
}

// Função para parsear arquivo .env simples
function parseEnvFile(filePath) {
    logVerbose(`Parseando arquivo .env: ${filePath}`);
    const env = {};
    try {
        const content = fs.readFileSync(filePath, "utf8");
        content.split('\n').forEach(line => {
            const trimmedLine = line.trim();
            if (trimmedLine && !trimmedLine.startsWith('#')) {
                const match = trimmedLine.match(/^([^=]+)=(.*)$/);
                if (match) {
                    const key = match[1].trim();
                    const value = match[2].trim();
                    env[key] = value;
                    logVerbose(`   Encontrado: ${key}=${key.includes("SECRET") || key.includes("TOKEN") || key.includes("PASSWORD") ? "******" : value}`);
                }
            }
        });
    } catch (e) {
        logVerbose(`Erro ao parsear .env: ${e.message}`);
        // Ignorar erro se o arquivo não existir ou for inválido
    }
    return env;
}

// Função para gerar string aleatória
function generateRandomString(length) {
    logVerbose(`Gerando string aleatória de ${length} caracteres...`);
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!@#$%^&*()_+~`|}{[]:;?><,./-=';
    let result = '';
    for (let i = 0; i < length; i++) {
        result += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    logVerbose("String aleatória gerada.");
    return result;
}

// Iniciar instalação
installSystem();

