#!/usr/bin/env node

/**
 * Script de verificação pré-execução da Central de Segurança Integrada
 * Garante que os pré-requisitos mínimos (Node.js, dependências, .env) estão atendidos
 * antes de tentar iniciar a aplicação diretamente.
 */

console.log("\n=== VERIFICAÇÃO PRÉ-EXECUÇÃO ===\n");

const { execSync } = require("child_process");
const fs = require("fs");
const path = require("path");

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

async function runChecks() {
  logVerbose("Iniciando runChecks.");
  try {
    // 1. Verificar Node.js
    logVerbose("Etapa 1: Verificando Node.js...");
    await checkNodeJS();
    logVerbose("Etapa 1: Verificação do Node.js concluída.");

    // 2. Verificar Dependências (node_modules)
    logVerbose("Etapa 2: Verificando dependências (node_modules)...");
    await checkDependencies();
    logVerbose("Etapa 2: Verificação de dependências concluída.");

    // 3. Verificar Configuração (.env)
    logVerbose("Etapa 3: Verificando arquivo de configuração (.env)...");
    await checkEnvFile();
    logVerbose("Etapa 3: Verificação do .env concluída.");

    console.log("\n✅ Pré-requisitos verificados com sucesso. Pronto para iniciar a aplicação.\n");
    logVerbose("runChecks concluído com sucesso. Saindo com código 0.");
    process.exit(0); // Sucesso

  } catch (error) {
    console.error("\n❌ Erro durante a verificação pré-execução:", error.message);
    console.log("\n   Por favor, execute o script de instalação completo para configurar o ambiente:");
    console.log("   node scripts/install.js");
    logVerbose(`Erro em runChecks: ${error.message}. Saindo com código 1.`);
    process.exit(1); // Falha
  }
}

// 1. Verificar Node.js
async function checkNodeJS() {
  logVerbose("Iniciando checkNodeJS.");
  try {
    // Executa o script simplificado que apenas verifica a versão
    logVerbose("Executando script install-nodejs.js para verificar a versão...");
    execSync(`node "${path.join(__dirname, "install-nodejs.js")}" ${isVerbose ? "--verbose" : ""}`, { stdio: "inherit" });
    logVerbose("Verificação do Node.js via script concluída.");
  } catch (error) {
    // O script install-nodejs.js já imprime a mensagem de erro e sai com código 1 se falhar
    logVerbose("Erro detectado pelo script install-nodejs.js. Lançando exceção.");
    throw new Error("Verificação do Node.js falhou. Veja mensagens anteriores.");
  }
}

// 2. Verificar Dependências
async function checkDependencies() {
  logVerbose("Iniciando checkDependencies.");
  const nodeModulesPath = path.join(process.cwd(), "node_modules");
  logVerbose(`Verificando existência do diretório: ${nodeModulesPath}...`);

  if (!fs.existsSync(nodeModulesPath)) {
    logVerbose("Diretório node_modules não encontrado.");
    console.log("⚠️ Diretório node_modules não encontrado. Executando \"npm install\"...");
    try {
      logVerbose("Iniciando \"npm install\". Isso pode levar alguns minutos...");
      execSync("npm install", { stdio: isVerbose ? "inherit" : "pipe" });
      logVerbose("\"npm install\" concluído.");
      console.log("✅ Dependências instaladas com sucesso.");
    } catch (error) {
      logVerbose(`Erro durante \"npm install\": ${error.message}`);
      throw new Error(`Falha ao instalar dependências: ${error.message}`);
    }
  } else {
    logVerbose("Diretório node_modules encontrado.");
    console.log("✅ Dependências (node_modules) encontradas.");
  }
}

// 3. Verificar Arquivo .env
async function checkEnvFile() {
  logVerbose("Iniciando checkEnvFile.");
  const envPath = path.join(process.cwd(), ".env");
  logVerbose(`Verificando existência do arquivo: ${envPath}...`);

  if (!fs.existsSync(envPath)) {
    logVerbose("Arquivo .env não encontrado.");
    throw new Error("Arquivo de configuração .env não encontrado.");
  } else {
    logVerbose("Arquivo .env encontrado.");
    // Opcional: Verificar se variáveis essenciais existem no .env
    try {
        const envContent = fs.readFileSync(envPath, "utf8");
        if (!envContent.includes("PORT=") || !envContent.includes("MONGODB_URI=") || !envContent.includes("SESSION_SECRET=")) {
            logVerbose("Arquivo .env encontrado, mas pode estar faltando configurações essenciais (PORT, MONGODB_URI, SESSION_SECRET).");
            console.warn("⚠️ Arquivo .env encontrado, mas pode estar faltando configurações essenciais. Recomenda-se revisar o arquivo ou executar \"node scripts/install.js\".");
        } else {
            logVerbose("Arquivo .env encontrado e parece conter configurações essenciais.");
        }
    } catch (e) {
        logVerbose(`Erro ao ler o arquivo .env para verificação de conteúdo: ${e.message}`);
        console.warn(`⚠️ Não foi possível ler o conteúdo do arquivo .env para verificação: ${e.message}`);
    }
    console.log("✅ Arquivo de configuração (.env) encontrado.");
  }
}

// Iniciar verificações
logVerbose("Chamando runChecks.");
runChecks();

