#!/usr/bin/env node

/**
 * Script para VERIFICAÇÃO da versão do Node.js
 * Este script apenas verifica se a versão mínima requerida do Node.js está instalada.
 * NÃO TENTA INSTALAR OU ATUALIZAR O NODE.JS.
 */

console.log('\n=== VERIFICAÇÃO DA VERSÃO DO NODE.JS ===\n');

const { execSync } = require('child_process');

// --- Configuração do Modo Verbose ---
const args = process.argv.slice(2);
const isVerbose = args.includes('--verbose');

function logVerbose(message) {
  if (isVerbose) {
    console.log(`[VERBOSE] ${message}`);
  }
}

logVerbose('Modo verbose ativado.');
// -------------------------------------

const MIN_NODE_VERSION = 14;

// Função principal
function checkNodeJSVersion() {
  logVerbose('Iniciando checkNodeJSVersion.');
  try {
    console.log('Verificando instalação e versão do Node.js...');
    let currentNodeVersion = null;
    let nodeMajorVersion = 0;

    try {
      logVerbose('Executando "node --version"...');
      currentNodeVersion = execSync('node --version').toString().trim();
      logVerbose(`Versão detectada: ${currentNodeVersion}`);
      const versionMatch = currentNodeVersion.match(/v(\d+)\./);
      if (versionMatch) {
        nodeMajorVersion = parseInt(versionMatch[1]);
        logVerbose(`Versão Major detectada: ${nodeMajorVersion}`);
      } else {
          logVerbose('Não foi possível extrair a versão Major do Node.js.');
          throw new Error('Não foi possível determinar a versão Major do Node.js.');
      }
      console.log(`✅ Node.js encontrado: ${currentNodeVersion}`);

      if (nodeMajorVersion >= MIN_NODE_VERSION) {
        console.log(`✅ Versão ${currentNodeVersion} atende ao requisito mínimo (>= v${MIN_NODE_VERSION}.x).`);
        logVerbose('Verificação do Node.js concluída com sucesso.');
        process.exit(0); // Sucesso
      } else {
        logVerbose(`Versão ${currentNodeVersion} é inferior ao requisito mínimo.`);
        console.error(`❌ Erro: Versão do Node.js (${currentNodeVersion}) é inferior ao requisito mínimo (>= v${MIN_NODE_VERSION}.x).`);
        console.log('\n   Por favor, atualize o Node.js para a versão 14.x ou superior manualmente.');
        console.log('   Instruções: https://nodejs.org/');
        logVerbose('Saindo com erro (versão insuficiente).');
        process.exit(1); // Erro - versão insuficiente
      }
    } catch (error) {
      logVerbose(`Erro ao executar "node --version": ${error.message}`);
      console.error('❌ Erro: Node.js não encontrado ou não executável.');
      console.log('\n   Por favor, instale o Node.js (versão 14.x ou superior) manualmente.');
      console.log('   Instruções: https://nodejs.org/');
      logVerbose('Saindo com erro (Node.js não encontrado).');
      process.exit(1); // Erro - node não encontrado
    }

  } catch (error) {
    // Este catch é para erros inesperados no próprio script
    logVerbose(`Erro inesperado no script checkNodeJSVersion: ${error.message}`);
    console.error('\n❌ Erro inesperado durante a verificação do Node.js:', error.message);
    logVerbose('Saindo com erro (inesperado).');
    process.exit(1);
  }
}

// Iniciar verificação
logVerbose('Chamando checkNodeJSVersion.');
checkNodeJSVersion();

