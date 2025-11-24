/**
 * Controlador para a página de Integrações
 * Gerencia a configuração, execução e status das integrações com ferramentas externas,
 * orquestrando scripts Python dedicados.
 */
const config = require("../config/config"); // Configurações base (ex: DefectDojo URL/Key)
const defectDojoAPI = require("../config/defectdojo");
const fs = require("fs").promises;
const path = require("path");
const { spawn } = require("child_process");
const os = require("os");

// Remover requires dos serviços Node.js antigos
// const trivyService = require("../services/trivyService");
// const openvasService = require("../services/openvasService");

// Caminho para o arquivo .env
const ENV_PATH = path.join(__dirname, "../.env");

// Prefixo para variáveis de ambiente de configuração de integração
const ENV_PREFIX = "INTEGRATION_";

// Caminho para o ambiente virtual Python e scripts
const PYTHON_VENV_PATH = path.join(__dirname, "../python_scripts/venv/bin/python3");
const PYTHON_SCRIPTS_DIR = path.join(__dirname, "../python_scripts");
const DEFECTDOJO_IMPORTER_SCRIPT = path.join(PYTHON_SCRIPTS_DIR, "common/defectdojo_importer.py");

// Mapeamento de toolId para script scanner
const SCANNER_SCRIPTS = {
    openvas: path.join(PYTHON_SCRIPTS_DIR, "scanners/openvas_scanner.py"),
    zap: path.join(PYTHON_SCRIPTS_DIR, "scanners/zap_scanner.py"),
    trivy: path.join(PYTHON_SCRIPTS_DIR, "scanners/trivy_scanner.py"),
    metasploit: path.join(PYTHON_SCRIPTS_DIR, "scanners/metasploit_exporter.py"),
    wazuh: path.join(PYTHON_SCRIPTS_DIR, "scanners/wazuh_scanner.py")
};

// Mapeamento de toolId para tipo de scan DefectDojo
const DEFECTDOJO_SCAN_TYPES = {
    openvas: "OpenVAS Scan", // Ou "OpenVAS XML"
    zap: "ZAP Scan",
    trivy: "Trivy Scan",
    metasploit: "Metasploit Scan", // Ou "Metasploit XML"
    wazuh: "Wazuh",
    generic: "Generic Findings Import" // Para casos genéricos
};

/**
 * Carrega e parseia o arquivo .env, extraindo configurações de integração.
 * @returns {Promise<object>} Objeto com as configurações das integrações.
 */
async function loadEnvConfig() {
    const integrationsConfig = {};
    try {
        const data = await fs.readFile(ENV_PATH, "utf-8");
        const lines = data.split("\n");

        lines.forEach(line => {
            line = line.trim();
            if (line && !line.startsWith("#") && line.startsWith(ENV_PREFIX)) {
                const parts = line.substring(ENV_PREFIX.length).split("=");
                if (parts.length >= 2) {
                    const keyWithValue = parts[0];
                    const value = parts.slice(1).join("=").trim();
                    const keyParts = keyWithValue.split("_");
                    if (keyParts.length >= 2) {
                        const toolId = keyParts[0].toLowerCase();
                        const configKey = keyParts.slice(1).join("_").toLowerCase();
                        if (!integrationsConfig[toolId]) {
                            integrationsConfig[toolId] = {};
                        }
                        if (configKey === "enabled") {
                            integrationsConfig[toolId][configKey] = (value.toLowerCase() === "true");
                        } else {
                            integrationsConfig[toolId][configKey] = value;
                        }
                    }
                }
            }
        });
    } catch (error) {
        if (error.code !== "ENOENT") {
            console.error("Erro ao ler arquivo .env:", error);
        }
    }
    return integrationsConfig;
}

/**
 * Salva/Atualiza configurações de integração no arquivo .env.
 * @param {string} toolId - ID da ferramenta.
 * @param {object} newToolConfig - Novas configurações.
 * @param {boolean} [setEnabled] - Se definido, atualiza apenas o status enabled.
 */
async function saveEnvConfig(toolId, newToolConfig, setEnabled = undefined) {
    const upperToolId = toolId.toUpperCase();
    let lines = [];
    try {
        const data = await fs.readFile(ENV_PATH, "utf-8");
        lines = data.split("\n");
    } catch (error) {
        if (error.code !== "ENOENT") {
            console.error("Erro ao ler .env para salvar:", error);
            throw new Error("Falha ao ler arquivo .env para atualização.");
        }
    }

    const updatedKeys = new Set();
    const outputLines = [];

    lines.forEach(line => {
        const trimmedLine = line.trim();
        let keyUpdated = false;
        if (trimmedLine && !trimmedLine.startsWith("#") && trimmedLine.startsWith(ENV_PREFIX)) {
            const parts = trimmedLine.substring(ENV_PREFIX.length).split("=");
            if (parts.length >= 2) {
                const keyWithValue = parts[0];
                const keyParts = keyWithValue.split("_");
                if (keyParts.length >= 2 && keyParts[0].toUpperCase() === upperToolId) {
                    const configKey = keyParts.slice(1).join("_").toLowerCase();
                    if (setEnabled !== undefined && configKey === "enabled") {
                        outputLines.push(`${ENV_PREFIX}${upperToolId}_ENABLED=${setEnabled}`);
                        updatedKeys.add("enabled");
                        keyUpdated = true;
                    } else if (setEnabled === undefined && newToolConfig.hasOwnProperty(configKey)) {
                        const newValue = newToolConfig[configKey];
                        // Não salva senha/apikey vazia para evitar sobrescrever com placeholder
                        if ((configKey === "password" || configKey === "apikey") && newValue === "") {
                           outputLines.push(line); 
                        } else {
                            outputLines.push(`${ENV_PREFIX}${upperToolId}_${configKey.toUpperCase()}=${newValue}`);
                            updatedKeys.add(configKey);
                            keyUpdated = true;
                        }
                    } 
                }
            }
        }
        if (!keyUpdated) {
            outputLines.push(line); 
        }
    });

    // Adiciona chaves novas ou o enabled se não existiam
    if (setEnabled !== undefined) {
        if (!updatedKeys.has("enabled")) {
            outputLines.push(`${ENV_PREFIX}${upperToolId}_ENABLED=${setEnabled}`);
        }
    } else {
        for (const configKey in newToolConfig) {
            if (!updatedKeys.has(configKey)) {
                 const newValue = newToolConfig[configKey];
                 if (!((configKey === "password" || configKey === "apikey") && newValue === "")) {
                    outputLines.push(`${ENV_PREFIX}${upperToolId}_${configKey.toUpperCase()}=${newValue}`);
                 }
            }
        }
    }
    
    // Garante uma linha em branco no final se houver conteúdo
    if (outputLines.length > 0 && outputLines[outputLines.length - 1].trim() !== "") {
        outputLines.push("");
    }

    try {
        await fs.writeFile(ENV_PATH, outputLines.join("\n"), "utf-8");
    } catch (error) {
        console.error("Erro ao salvar arquivo .env:", error);
        throw new Error("Falha ao salvar configuração no arquivo .env.");
    }
}

/**
 * Executa um script Python e retorna o caminho do relatório final.
 * @param {string} scriptPath - Caminho para o script Python.
 * @param {Array<string>} scriptArgs - Argumentos para o script.
 * @returns {Promise<string|null>} Caminho do arquivo de relatório ou null em caso de erro.
 */
function runPythonScript(scriptPath, scriptArgs) {
    return new Promise((resolve, reject) => {
        console.log(`[NodeJS] Executando script Python: ${PYTHON_VENV_PATH} ${scriptPath} ${scriptArgs.join(" ")}`);
        const pythonProcess = spawn(PYTHON_VENV_PATH, [scriptPath, ...scriptArgs]);

        let stdoutData = "";
        let stderrData = "";
        let reportPath = null;

        pythonProcess.stdout.on("data", (data) => {
            const output = data.toString();
            stdoutData += output;
            console.log(`[Python STDOUT] ${output.trim()}`);
            // Procura pela linha de saída padronizada
            const match = output.match(/^RELATORIO_FINAL:(.*)$/m);
            if (match && match[1]) {
                reportPath = match[1].trim();
                console.log(`[NodeJS] Caminho do relatório recebido do Python: ${reportPath}`);
            }
        });

        pythonProcess.stderr.on("data", (data) => {
            const errorOutput = data.toString();
            stderrData += errorOutput;
            console.error(`[Python STDERR] ${errorOutput.trim()}`);
        });

        pythonProcess.on("close", (code) => {
            console.log(`[NodeJS] Script Python ${scriptPath} finalizado com código ${code}.`);
            if (code === 0 && reportPath) {
                resolve(reportPath);
            } else {
                let errorMsg = `Falha ao executar script Python ${scriptPath}. Código: ${code}.`;
                if (stderrData) {
                    errorMsg += ` Erro: ${stderrData.trim()}`;
                }
                reject(new Error(errorMsg));
            }
        });

        pythonProcess.on("error", (error) => {
            console.error(`[NodeJS] Erro ao iniciar script Python ${scriptPath}: ${error.message}`);
            reject(new Error(`Erro ao iniciar script Python: ${error.message}`));
        });
    });
}

/**
 * Renderiza a página principal de integrações.
 */
async function getIntegracoesIndex(req, res) {
    try {
        const integrationsConfig = await loadEnvConfig();
        // Filtra apenas as ferramentas suportadas pelos scripts Python
        const supportedTools = Object.keys(SCANNER_SCRIPTS);
        const viewConfig = {};
        supportedTools.forEach(toolId => {
            viewConfig[toolId] = integrationsConfig[toolId] || { enabled: false };
            // Adiciona nome amigável se não existir (pode vir do config.js original)
            if (!viewConfig[toolId].name) {
                 viewConfig[toolId].name = toolId.charAt(0).toUpperCase() + toolId.slice(1);
            }
        });

        res.render("integracoes", {
            title: "Integrações - Central de Segurança",
            activePage: "integracoes",
            user: req.user,
            config: viewConfig, // Passa apenas config das ferramentas suportadas
            errorMessage: req.flash("error")[0],
            successMessage: req.flash("success")[0]
        });
    } catch (error) {
        console.error("Erro ao carregar página de integrações:", error);
        req.flash("error", "Erro ao carregar configurações das integrações.");
        res.redirect("/"); 
    }
}

/**
 * Lida com a habilitação/desabilitação de uma integração.
 */
async function toggleIntegracao(req, res) {
    const toolId = req.params.toolId;
    if (!SCANNER_SCRIPTS[toolId]) {
        req.flash("error", `Ferramenta de integração inválida: ${toolId}.`);
        return res.redirect("/integracoes");
    }
    let currentState = false; 
    try {
        const currentConfig = await loadEnvConfig();
        currentState = currentConfig[toolId]?.enabled || false;
        const newState = !currentState;
        await saveEnvConfig(toolId, {}, newState); 
        req.flash("success", `Integração ${toolId} ${newState ? "habilitada" : "desabilitada"} com sucesso.`);
    } catch (error) {
        console.error(`Erro ao ${currentState ? "desabilitar" : "habilitar"} integração ${toolId}:`, error);
        req.flash("error", `Falha ao alterar status da integração ${toolId}.`);
    }
    res.redirect("/integracoes");
}

/**
 * Renderiza a página de configuração para uma integração específica.
 */
async function getConfigPage(req, res) {
    const toolId = req.params.toolId;
    if (!SCANNER_SCRIPTS[toolId]) {
        req.flash("error", `Ferramenta de integração inválida: ${toolId}.`);
        return res.redirect("/integracoes");
    }
    try {
        const integrationsConfig = await loadEnvConfig();
        const toolConfig = integrationsConfig[toolId] || {}; 
        const toolName = toolConfig.name || toolId.charAt(0).toUpperCase() + toolId.slice(1);

        res.render("integracao-config", { 
            title: `Configurar ${toolName} - Central de Segurança`,
            activePage: "integracoes",
            user: req.user,
            toolId: toolId,
            toolName: toolName,
            config: toolConfig, 
            errorMessage: req.flash("error")[0],
            successMessage: req.flash("success")[0]
        });
    } catch (error) {
         console.error(`Erro ao carregar página de configuração para ${toolId}:`, error);
        req.flash("error", `Erro ao carregar configuração para ${toolId}.`);
        res.redirect("/integracoes");
    }
}

/**
 * Salva a configuração de uma integração no .env.
 */
async function postConfig(req, res) {
    const toolId = req.params.toolId;
    if (!SCANNER_SCRIPTS[toolId]) {
        req.flash("error", `Ferramenta de integração inválida: ${toolId}.`);
        return res.redirect("/integracoes");
    }
    const newConfigData = req.body;
    try {
        await saveEnvConfig(toolId, newConfigData);
        req.flash("success", `Configuração para ${toolId} salva com sucesso no .env.`);
    } catch (error) {
        console.error(`Erro ao salvar configuração para ${toolId}:`, error);
        req.flash("error", `Falha ao salvar configuração para ${toolId}.`);
    }
    res.redirect(`/integracoes/${toolId}/config`); 
}

/**
 * Função genérica para renderizar formulário de execução de scan.
 */
async function getGenericRunForm(req, res, toolId, viewName) {
    const integrationsConfig = await loadEnvConfig();
    if (!integrationsConfig[toolId]?.enabled) {
        req.flash("error", `A integração ${toolId} está desabilitada.`);
        return res.redirect("/integracoes");
    }
    if (!config.defectdojo?.url || !config.defectdojo?.apiKey) {
         req.flash("warn", "URL ou Chave API do DefectDojo não configurados no .env principal. A importação pode falhar.");
    }
    
    const toolConfig = integrationsConfig[toolId] || {};
    const toolName = toolConfig.name || toolId.charAt(0).toUpperCase() + toolId.slice(1);
    let additionalData = {};

    try {
        // Carregar dados adicionais necessários para o formulário (ex: engajamentos, targets GVM)
        const engagementsData = await defectDojoAPI.getEngagements({ limit: 1000, active: true, related_fields: "product" });
        additionalData.engagements = engagementsData.results || [];

        // Específico para OpenVAS: Carregar targets, configs, scanners
        if (toolId === "openvas") {
            if (!toolConfig.host || !toolConfig.user || !toolConfig.password) {
                req.flash("warn", "Host, Usuário ou Senha do OpenVAS/GVM não configurados. Não é possível listar recursos.");
            } else {
                // Chamar script Python para listar recursos? Ou manter a lógica Node.js antiga?
                // Por simplicidade, vamos assumir que o usuário sabe os IDs ou os obtém de outra forma por enquanto.
                // Idealmente, o Node.js chamaria um script Python para listar recursos também.
                additionalData.targets = []; // TODO: Implementar listagem via script Python
                additionalData.scanConfigs = [];
                additionalData.scanners = [];
                req.flash("info", "Listagem de Targets/Configs/Scanners OpenVAS ainda não implementada via Python. Insira os UUIDs manualmente.");
            }
        }
        // Específico para Metasploit: Listar workspaces?
        if (toolId === "metasploit") {
             additionalData.workspaces = []; // TODO: Implementar listagem via script Python
             req.flash("info", "Listagem de Workspaces Metasploit ainda não implementada via Python. Insira o nome manualmente.");
        }
        // Específico para Wazuh: Listar agentes?
        if (toolId === "wazuh") {
             additionalData.agents = []; // TODO: Implementar listagem via script Python
             req.flash("info", "Listagem de Agentes Wazuh ainda não implementada via Python. Insira o ID ou deixe em branco para todos.");
        }

        res.render(viewName, { 
            title: `Executar Scan ${toolName} - Central de Segurança`,
            activePage: "integracoes",
            user: req.user,
            toolId: toolId,
            toolName: toolName,
            ...additionalData,
            errorMessage: req.flash("error")[0],
            successMessage: req.flash("success")[0]
        });
    } catch (error) {
        console.error(`Erro ao carregar formulário ${toolName} Run:`, error);
        req.flash("error", `Erro ao carregar dados: ${error.message}`);
        res.redirect("/integracoes");
    }
}

/**
 * Função genérica para lidar com a submissão de execução de scan.
 */
async function postGenericRun(req, res, toolId) {
    const integrationsConfig = await loadEnvConfig();
    if (!integrationsConfig[toolId]?.enabled) {
        req.flash("error", `A integração ${toolId} está desabilitada.`);
        return res.redirect("/integracoes");
    }
    if (!config.defectdojo?.url || !config.defectdojo?.apiKey) {
         req.flash("error", "URL ou Chave API do DefectDojo não configurados no .env principal. Não é possível importar o resultado.");
        return res.redirect(`/integracoes/${toolId}/run`);
    }

    const scriptPath = SCANNER_SCRIPTS[toolId];
    if (!scriptPath) {
        req.flash("error", `Script Python não encontrado para a ferramenta ${toolId}.`);
        return res.redirect("/integracoes");
    }

    const toolConfig = integrationsConfig[toolId] || {};
    const scriptArgs = [];
    const body = req.body;

    // Mapear campos do formulário para argumentos do script Python
    // Isso precisa ser ajustado para cada ferramenta
    switch (toolId) {
        case "trivy":
            if (!body.imageName) { req.flash("error", "Nome da Imagem é obrigatório."); return res.redirect(`/integracoes/${toolId}/run`); }
            scriptArgs.push("--image", body.imageName);
            if (body.severity) scriptArgs.push("--severity", body.severity);
            if (body.ignoreUnfixed === "on") scriptArgs.push("--ignore-unfixed");
            break;
        case "openvas":
            if (!body.targetId || !body.configId || !body.scannerId || !body.taskName) { req.flash("error", "Target ID, Config ID, Scanner ID e Nome da Tarefa são obrigatórios."); return res.redirect(`/integracoes/${toolId}/run`); }
            if (!toolConfig.host || !toolConfig.user || !toolConfig.password) { req.flash("error", "Configuração GVM (host, user, password) incompleta."); return res.redirect(`/integracoes/${toolId}/run`); }
            scriptArgs.push("--host", toolConfig.host, "--user", toolConfig.user, "--password", toolConfig.password);
            scriptArgs.push("--target-id", body.targetId, "--config-id", body.configId, "--scanner-id", body.scannerId, "--task-name", body.taskName);
            // TODO: Passar gvm-cli-path se configurado?
            break;
        case "zap":
            if (!body.targetUrl) { req.flash("error", "URL Alvo é obrigatória."); return res.redirect(`/integracoes/${toolId}/run`); }
            scriptArgs.push("--target-url", body.targetUrl);
            scriptArgs.push("--zap-url", toolConfig.url || "http://localhost:8080"); // Usa config ou padrão
            if (toolConfig.apikey) scriptArgs.push("--api-key", toolConfig.apikey);
            if (body.contextId) scriptArgs.push("--context-id", body.contextId);
            break;
        case "metasploit":
            if (!body.workspace) { req.flash("error", "Nome do Workspace é obrigatório."); return res.redirect(`/integracoes/${toolId}/run`); }
            if (!toolConfig.host || !toolConfig.password) { req.flash("error", "Configuração Metasploit RPC (host, password) incompleta."); return res.redirect(`/integracoes/${toolId}/run`); }
            scriptArgs.push("--host", toolConfig.host, "--password", toolConfig.password);
            if (toolConfig.port) scriptArgs.push("--port", toolConfig.port);
            if (toolConfig.user) scriptArgs.push("--user", toolConfig.user);
            if (toolConfig.ssl === "true") scriptArgs.push("--ssl");
            scriptArgs.push("--workspace", body.workspace);
            break;
        case "wazuh":
            if (!toolConfig.url || !toolConfig.user || !toolConfig.password) { req.flash("error", "Configuração Wazuh API (url, user, password) incompleta."); return res.redirect(`/integracoes/${toolId}/run`); }
            scriptArgs.push("--wazuh-url", toolConfig.url, "--user", toolConfig.user, "--password", toolConfig.password);
            if (body.agentId) scriptArgs.push("--agent-id", body.agentId);
            if (toolConfig.verifyssl === "false") scriptArgs.push("--insecure");
            break;
        default:
            req.flash("error", `Lógica de execução não implementada para ${toolId}.`);
            return res.redirect("/integracoes");
    }

    // Parâmetros comuns de importação DefectDojo
    const { engagementId, scanDate, tags, active, verified } = req.body;
    if (!engagementId) {
        req.flash("error", "ID do Engajamento DefectDojo é obrigatório para importação.");
        return res.redirect(`/integracoes/${toolId}/run`);
    }

    req.flash("success", `Iniciando execução da integração ${toolId}. O resultado será importado para o DefectDojo em segundo plano.`);
    res.redirect("/integracoes"); 

    // Executa em segundo plano
    (async () => {
        let reportPath = null;
        try {
            console.log(`[NodeJS BG] Iniciando script Python para ${toolId}...`);
            reportPath = await runPythonScript(scriptPath, scriptArgs);
            console.log(`[NodeJS BG] Script Python para ${toolId} concluído. Relatório: ${reportPath}`);

            // Importar para DefectDojo usando a API Node.js (ou chamar outro script Python)
            const scanType = DEFECTDOJO_SCAN_TYPES[toolId] || DEFECTDOJO_SCAN_TYPES.generic;
            console.log(`[NodeJS BG] Importando relatório ${reportPath} para DefectDojo. Engagement: ${engagementId}, Tipo: ${scanType}`);
            
            const importResult = await defectDojoAPI.importScan(
                reportPath,
                engagementId,
                scanType,
                active === "on",
                verified === "on",
                scanDate || null,
                null, // minimum_severity - deixar DefectDojo decidir ou pegar do form?
                tags || null
            );
            console.log(`[NodeJS BG] Importação ${toolId} para DefectDojo concluída:`, importResult);
            // TODO: Notificar usuário sobre sucesso via WebSocket ou similar?

        } catch (error) {
            console.error(`[NodeJS BG] Erro ao executar script ${toolId} ou importar para DefectDojo:`, error);
            // TODO: Notificar usuário sobre erro
        } finally {
            // Limpar relatório temporário
            if (reportPath) {
                try {
                    await fs.unlink(reportPath);
                    console.log(`[NodeJS BG] Relatório temporário ${reportPath} removido.`);
                } catch (unlinkError) {
                    console.error(`[NodeJS BG] Erro ao remover relatório temporário ${reportPath}:`, unlinkError);
                }
            }
        }
    })(); 
}

module.exports = {
    getIntegracoesIndex,
    toggleIntegracao, 
    getConfigPage,    
    postConfig,       
    // Rotas específicas para cada formulário de execução
    getTrivyRunForm: (req, res) => getGenericRunForm(req, res, "trivy", "integracao-trivy-run"),
    getOpenvasRunForm: (req, res) => getGenericRunForm(req, res, "openvas", "integracao-openvas-run"),
    getZapRunForm: (req, res) => getGenericRunForm(req, res, "zap", "integracao-zap-run"), // Precisa criar a view integracao-zap-run.ejs
    getMetasploitRunForm: (req, res) => getGenericRunForm(req, res, "metasploit", "integracao-metasploit-run"), // Precisa criar a view
    getWazuhRunForm: (req, res) => getGenericRunForm(req, res, "wazuh", "integracao-wazuh-run"), // Precisa criar a view
    // Rotas específicas para cada submissão de execução
    postTrivyRun: (req, res) => postGenericRun(req, res, "trivy"),
    postOpenvasRun: (req, res) => postGenericRun(req, res, "openvas"),
    postZapRun: (req, res) => postGenericRun(req, res, "zap"),
    postMetasploitRun: (req, res) => postGenericRun(req, res, "metasploit"),
    postWazuhRun: (req, res) => postGenericRun(req, res, "wazuh")
};

