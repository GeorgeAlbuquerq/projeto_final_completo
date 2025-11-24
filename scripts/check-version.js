#!/usr/bin/env node

/**
 * Script de Verificação de Versão
 * Central de Segurança Positivo S+
 * 
 * Verifica a versão atual do sistema e compara com a versão em produção
 */

const fs = require('fs');
const path = require('path');

// Cores para terminal
const colors = {
    reset: '\x1b[0m',
    bright: '\x1b[1m',
    green: '\x1b[32m',
    yellow: '\x1b[33m',
    blue: '\x1b[34m',
    red: '\x1b[31m',
    cyan: '\x1b[36m'
};

function log(message, color = 'reset') {
    console.log(`${colors[color]}${message}${colors.reset}`);
}

function readVersion() {
    try {
        const versionPath = path.join(__dirname, '..', 'VERSION');
        const version = fs.readFileSync(versionPath, 'utf8').trim();
        return version;
    } catch (error) {
        return 'Desconhecida';
    }
}

function readLastUpdate() {
    try {
        const updatePath = path.join(__dirname, '..', 'LAST_UPDATE');
        const lastUpdate = fs.readFileSync(updatePath, 'utf8').trim();
        return lastUpdate;
    } catch (error) {
        return 'Desconhecida';
    }
}

function readChangelog() {
    try {
        const changelogPath = path.join(__dirname, '..', 'CHANGELOG.md');
        const changelog = fs.readFileSync(changelogPath, 'utf8');
        
        // Extrair última versão do changelog
        const match = changelog.match(/## \[([^\]]+)\] - ([^\n]+)/);
        if (match) {
            return {
                version: match[1],
                date: match[2]
            };
        }
        return null;
    } catch (error) {
        return null;
    }
}

function readPackageJson() {
    try {
        const packagePath = path.join(__dirname, '..', 'package.json');
        const packageJson = JSON.parse(fs.readFileSync(packagePath, 'utf8'));
        return {
            name: packageJson.name || 'Central de Segurança',
            version: packageJson.version || 'Desconhecida',
            description: packageJson.description || ''
        };
    } catch (error) {
        return {
            name: 'Central de Segurança',
            version: 'Desconhecida',
            description: ''
        };
    }
}

function checkFilesIntegrity() {
    const criticalFiles = [
        'routes/gestao-vulnerabilidades.js',
        'config/defectdojo.js',
        'utils/logger.js',
        'models/WorkflowSimplificado.js',
        'services/WorkflowAutomationService.js'
    ];
    
    const results = [];
    
    for (const file of criticalFiles) {
        const filePath = path.join(__dirname, '..', file);
        const exists = fs.existsSync(filePath);
        
        if (exists) {
            const content = fs.readFileSync(filePath, 'utf8');
            
            // Verificar se tem getFindings (erro antigo)
            const hasOldError = content.includes('getFindings');
            
            results.push({
                file,
                exists: true,
                hasError: hasOldError,
                size: content.length
            });
        } else {
            results.push({
                file,
                exists: false,
                hasError: false,
                size: 0
            });
        }
    }
    
    return results;
}

function main() {
    console.log('');
    log('═══════════════════════════════════════════════════════════', 'cyan');
    log('   Central de Segurança Positivo S+ - Verificação de Versão', 'bright');
    log('═══════════════════════════════════════════════════════════', 'cyan');
    console.log('');
    
    // Informações do sistema
    const version = readVersion();
    const lastUpdate = readLastUpdate();
    const changelog = readChangelog();
    const packageInfo = readPackageJson();
    
    log('📦 Informações do Sistema', 'bright');
    log('─────────────────────────────────────────────────────────', 'cyan');
    console.log(`  Nome:              ${packageInfo.name}`);
    console.log(`  Versão (VERSION):  ${version}`);
    console.log(`  Versão (package):  ${packageInfo.version}`);
    console.log(`  Última Atualização: ${lastUpdate}`);
    console.log('');
    
    // Verificar consistência de versão
    if (changelog) {
        if (changelog.version === version) {
            log(`  ✅ Versão consistente com CHANGELOG (${changelog.version})`, 'green');
        } else {
            log(`  ⚠️  Versão inconsistente! VERSION: ${version}, CHANGELOG: ${changelog.version}`, 'yellow');
        }
    }
    console.log('');
    
    // Verificar integridade dos arquivos
    log('🔍 Verificação de Integridade', 'bright');
    log('─────────────────────────────────────────────────────────', 'cyan');
    
    const integrity = checkFilesIntegrity();
    let hasErrors = false;
    
    for (const result of integrity) {
        if (!result.exists) {
            log(`  ❌ ${result.file} - AUSENTE`, 'red');
            hasErrors = true;
        } else if (result.hasError) {
            log(`  ⚠️  ${result.file} - CONTÉM ERRO (getFindings)`, 'yellow');
            hasErrors = true;
        } else {
            log(`  ✅ ${result.file} - OK (${result.size} bytes)`, 'green');
        }
    }
    console.log('');
    
    // Resumo
    log('📊 Resumo', 'bright');
    log('─────────────────────────────────────────────────────────', 'cyan');
    
    if (hasErrors) {
        log('  ⚠️  Sistema com problemas detectados', 'yellow');
        log('  Recomendação: Aplicar correções', 'yellow');
        console.log('');
        log('  Execute:', 'bright');
        log('    npm run fix-version', 'cyan');
    } else {
        log('  ✅ Sistema íntegro e atualizado', 'green');
        log(`  Versão: ${version}`, 'green');
        log(`  Atualizado em: ${lastUpdate}`, 'green');
    }
    
    console.log('');
    log('═══════════════════════════════════════════════════════════', 'cyan');
    console.log('');
    
    // Exit code
    process.exit(hasErrors ? 1 : 0);
}

// Executar
if (require.main === module) {
    main();
}

module.exports = { readVersion, readLastUpdate, checkFilesIntegrity };

