const { spawn } = require("child_process");
const path = require("path");
const fs = require("fs").promises;
const os = require("os");
// const config = require("../config/config"); // Config agora é passada como argumento
const xml2js = require("xml2js"); // Para parsear XML

// Caminho para o executável gvm-cli dentro do venv (ajustar se necessário)
const GVM_CLI_PATH = path.join(os.homedir(), "gvm_venv/bin/gvm-cli"); 

// Diretório para salvar relatórios temporários
const REPORTS_DIR = path.join(__dirname, "../reports/openvas");

/**
 * Função auxiliar para parsear XML.
 */
async function parseXml(xmlString) {
    try {
        // ignoreAttrs: false, mergeAttrs: true para melhor estrutura
        return await xml2js.parseStringPromise(xmlString, { explicitArray: false, mergeAttrs: true, ignoreAttrs: false });
    } catch (parseError) {
        console.error("Erro ao parsear XML:", parseError);
        throw new Error("Falha ao processar resposta XML do GVM.");
    }
}

/**
 * Garante que o diretório de relatórios exista.
 */
async function ensureReportsDir() {
    try {
        await fs.mkdir(REPORTS_DIR, { recursive: true });
    } catch (error) {
        console.error(`Erro ao criar diretório de relatórios OpenVAS (${REPORTS_DIR}):`, error);
        throw new Error("Falha ao preparar diretório para relatórios OpenVAS.");
    }
}

/**
 * Verifica se o gvm-cli está acessível.
 */
async function checkGvmCli() {
    try {
        await fs.access(GVM_CLI_PATH, fs.constants.X_OK);
        return true;
    } catch (error) {
        console.error(`[OpenVAS Service] Erro ao acessar gvm-cli em ${GVM_CLI_PATH}: ${error.message}`);
        console.error("[OpenVAS Service] Verifique se o gvm-tools está instalado corretamente no virtualenv 'gvm_venv' no diretório home ou ajuste GVM_CLI_PATH.");
        return false;
    }
}

/**
 * Executa um comando gvm-cli.
 * @param {Array<string>} args - Argumentos para o comando gvm-cli.
 * @param {boolean} isXmlOutput - Se a saída esperada é XML (para parsing posterior).
 * @param {object} config - Objeto de configuração contendo host, user, password.
 * @returns {Promise<string>} Saída do comando.
 */
async function executeGvmCommand(args, isXmlOutput = false, config = {}) {
    const cliExists = await checkGvmCli();
    if (!cliExists) {
        throw new Error(`Comando gvm-cli não encontrado ou não executável em ${GVM_CLI_PATH}. Verifique a instalação do gvm-tools.`);
    }

    return new Promise((resolve, reject) => {
        const gvmHost = config?.host;
        const gvmUser = config?.user;
        const gvmPassword = config?.password;

        if (!gvmHost || !gvmUser || !gvmPassword) {
            return reject(new Error("Credenciais ou host do OpenVAS/GVM não configurados (passados via config)."));
        }

        const connectionArgs = [
            "--protocol", "GMP", 
            "--hostname", gvmHost,
            "--gmp-username", gvmUser,
            "--gmp-password", gvmPassword
        ];
        
        const fullArgs = [...connectionArgs, ...args];

        console.log(`[OpenVAS Service] Executando: ${GVM_CLI_PATH} ${fullArgs.map(arg => arg.includes("password") ? "--gmp-password ****" : arg).join(" ")}`);

        const child = spawn(GVM_CLI_PATH, fullArgs);
        let stdoutData = "";
        let stderrData = "";

        child.stdout.on("data", (data) => {
            stdoutData += data.toString();
        });

        child.stderr.on("data", (data) => {
            stderrData += data.toString();
        });

        child.on("close", (code) => {
            console.log(`[OpenVAS Service] Comando gvm-cli finalizado com código ${code}.`);
            if (stderrData.includes("Login failed") || stderrData.includes("Failed to authenticate")) {
                 return reject(new Error(`Falha no login do OpenVAS/GVM. Verifique as credenciais e o host.`));
            }
            if (stderrData.includes("Failed to connect") || stderrData.includes("Unable to connect")) {
                return reject(new Error(`Falha ao conectar ao host GVM ${gvmHost}. Verifique o host e a conectividade.`));
            }
             if (stderrData.includes("FileNotFoundError") && stderrData.includes("gvm-cli")) {
                return reject(new Error(`Comando gvm-cli não encontrado. Verifique a instalação e o PATH.`));
            }

            if (code === 0) {
                const cleanedOutput = stdoutData.trim();
                resolve(cleanedOutput);
            } else {
                let errorMsg = `Falha ao executar comando gvm-cli. Código: ${code}.`;
                if (stderrData) {
                    errorMsg += ` Erro: ${stderrData.trim()}`;
                } else if (stdoutData) {
                    errorMsg += ` Saída: ${stdoutData.trim()}`;
                }
                reject(new Error(errorMsg));
            }
        });

        child.on("error", (error) => {
            console.error(`[OpenVAS Service] Erro ao iniciar gvm-cli: ${error.message}`);
            if (error.code === 'ENOENT') {
                 reject(new Error(`Comando gvm-cli não encontrado em ${GVM_CLI_PATH}. Verifique a instalação do gvm-tools.`));
            } else {
                reject(new Error(`Erro ao iniciar gvm-cli: ${error.message}`));
            }
        });
    });
}

/**
 * Lista recursos do GVM (targets, configs, scanners, report_formats).
 * @param {string} resourceType - Tipo de recurso (targets, configs, scanners, report_formats).
 * @param {object} config - Objeto de configuração contendo host, user, password.
 * @returns {Promise<string>} Saída XML com a lista de recursos.
 */
async function listResources(resourceType, config = {}) {
    const commandMap = {
        targets: "get-targets",
        configs: "get-scan-configs", 
        scanners: "get-scanners",
        report_formats: "get-report-formats"
    };
    const command = commandMap[resourceType];
    if (!command) {
        throw new Error(`Tipo de recurso inválido: ${resourceType}`);
    }
    return executeGvmCommand(["--xml", command], true, config);
}

/**
 * Encontra o ID do formato de relatório XML.
 * @param {object} config - Objeto de configuração contendo host, user, password.
 * @returns {Promise<string|null>} UUID do formato XML ou null se não encontrado.
 */
async function findXmlReportFormatId(config = {}) {
    try {
        const formatsXml = await listResources("report_formats", config);
        const formatsJson = await parseXml(formatsXml);
        let reportFormats = formatsJson.get_report_formats_response?.report_format;
        
        if (reportFormats && !Array.isArray(reportFormats)) {
            reportFormats = [reportFormats];
        }

        if (!reportFormats || reportFormats.length === 0) {
            console.warn("[OpenVAS Service] Nenhum formato de relatório encontrado.");
            return null;
        }

        const xmlFormat = reportFormats.find(format => 
            format.name?.toLowerCase().includes("xml") && 
            format.extension?.toLowerCase() === "xml" &&
            format.content_type?.toLowerCase().includes("text/xml")
        );

        if (xmlFormat && xmlFormat.id) {
            console.log(`[OpenVAS Service] Encontrado formato XML Report Format ID: ${xmlFormat.id}`);
            return xmlFormat.id;
        } else {
            console.warn("[OpenVAS Service] Formato de relatório XML não encontrado explicitamente. Tentando encontrar pelo nome 'XML'.");
            const fallbackXml = reportFormats.find(format => format.name?.toUpperCase() === "XML");
            if (fallbackXml && fallbackXml.id) {
                console.log(`[OpenVAS Service] Encontrado formato XML (fallback) Report Format ID: ${fallbackXml.id}`);
                return fallbackXml.id;
            }
        }

        console.error("[OpenVAS Service] Não foi possível encontrar o ID do formato de relatório XML.");
        return null;
    } catch (error) {
        console.error("[OpenVAS Service] Erro ao buscar formatos de relatório:", error);
        throw new Error("Falha ao buscar formatos de relatório do GVM.");
    }
}

/**
 * Cria um novo target no GVM.
 * @param {string} name - Nome do target.
 * @param {string} hosts - Lista de hosts (separados por vírgula).
 * @param {string} [comment] - Comentário opcional.
 * @param {object} config - Objeto de configuração contendo host, user, password.
 * @returns {Promise<string>} Saída XML com o resultado da criação.
 */
async function createTarget(name, hosts, comment = "", config = {}) {
    const args = ["create-target", "--name", name, "--hosts", hosts];
    if (comment) {
        args.push("--comment", comment);
    }
    return executeGvmCommand(args, true, config);
}

/**
 * Inicia um novo scan (criando uma tarefa).
 * @param {string} targetId - UUID do target.
 * @param {string} configId - UUID da configuração de scan.
 * @param {string} scannerId - UUID do scanner.
 * @param {string} taskName - Nome para a tarefa de scan.
 * @param {object} config - Objeto de configuração contendo host, user, password.
 * @returns {Promise<string>} Saída XML com o resultado da criação da tarefa.
 */
async function startScan(targetId, configId, scannerId, taskName, config = {}) {
    const args = [
        "create-task", 
        "--name", taskName, 
        "--target", targetId, 
        "--config", configId, 
        "--scanner", scannerId,
        "--start-task" // Garante que a tarefa inicie imediatamente
    ];
    return executeGvmCommand(args, true, config);
}

/**
 * Obtém o status e detalhes de um scan (task).
 * @param {string} taskId - UUID da tarefa.
 * @param {object} config - Objeto de configuração contendo host, user, password.
 * @returns {Promise<object>} Objeto JSON com os detalhes da tarefa.
 */
async function getScanStatus(taskId, config = {}) {
    const taskXml = await executeGvmCommand(["--xml", "get-task", "--task-id", taskId], true, config);
    const taskJson = await parseXml(taskXml);
    return taskJson.get_tasks_response?.task;
}

/**
 * Lista os relatórios disponíveis para um scan (task) concluído.
 * @param {string} taskId - UUID da tarefa.
 * @param {object} config - Objeto de configuração contendo host, user, password.
 * @returns {Promise<Array<object>>} Array de objetos de relatório.
 */
async function listScanReports(taskId, config = {}) {
    const reportsXml = await executeGvmCommand(["--xml", "get-reports", "--task-id", taskId, "--details"], true, config);
    const reportsJson = await parseXml(reportsXml);
    let reports = reportsJson.get_reports_response?.report;
    if (reports && !Array.isArray(reports)) {
        reports = [reports];
    }
    return reports || [];
}

/**
 * Baixa um relatório de scan.
 * @param {string} reportId - UUID do relatório.
 * @param {string} formatId - UUID do formato do relatório (ex: XML).
 * @param {string} [outputFileName] - Nome do arquivo de saída (sem extensão).
 * @param {object} config - Objeto de configuração contendo host, user, password.
 * @returns {Promise<string>} Caminho para o arquivo de relatório baixado.
 */
async function downloadReport(reportId, formatId, outputFileName = null, config = {}) {
    await ensureReportsDir();
    const fileName = outputFileName || `openvas-report-${reportId}.xml`; // Assume XML por padrão
    const filePath = path.join(REPORTS_DIR, fileName);
    
    const args = [
        "get-report", 
        "--report-id", reportId, 
        "--format", formatId, 
        "--file", filePath
    ];
    
    await executeGvmCommand(args, false, config); // Passa false para isXmlOutput
    
    try {
        const stats = await fs.stat(filePath);
        if (stats.size > 0) {
            console.log(`[OpenVAS Service] Relatório baixado com sucesso: ${filePath}`);
            return filePath;
        } else {
            try { await fs.unlink(filePath); } catch (e) {}
            throw new Error(`Relatório ${reportId} baixado, mas o arquivo está vazio: ${filePath}`);
        }
    } catch (error) {
        if (error.code !== 'ENOENT') {
             throw new Error(`Falha ao verificar o relatório ${reportId} em ${filePath}: ${error.message}`);
        }
         throw new Error(`Falha ao baixar ou encontrar o relatório ${reportId} em ${filePath}`);
    }
}

module.exports = {
    listResources,
    findXmlReportFormatId,
    createTarget,
    startScan,
    getScanStatus,
    listScanReports,
    downloadReport
};

