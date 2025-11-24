/**
 * Utilitário para importação automática de relatórios de ferramentas de segurança para o DefectDojo
 * Este módulo facilita a importação de relatórios de várias ferramentas de segurança
 */

const fsPromises = require("fs").promises;
const path = require("path");
const FormData = require("form-data");
const defectDojoAPI = require("../config/defectdojo");
const { spawn } = require("child_process");

// Mapeamento de ferramentas para tipos de scan no DefectDojo
const SCAN_TYPE_MAPPING = {
    "openvas": "OpenVAS CSV", // Atenção: O script original usava omp que gera CSV, mas o python usa gvm-cli que gera XML. Ajustar se necessário.
    "zap": "ZAP Scan",
    "trivy": "Trivy Scan",
    "metasploit": "Metasploit XML",
    "harbor": "Harbor Vulnerability",
    "wazuh": "Generic Findings Import"
};

/**
 * Função auxiliar para executar um comando externo usando spawn
 * @param {string} command - O comando a ser executado
 * @param {string[]} args - Argumentos para o comando
 * @param {number} timeout - Timeout em milissegundos
 * @returns {Promise<string>} - Saída padrão (stdout)
 */
function executeCommand(command, args, timeout) {
    return new Promise((resolve, reject) => {
        // Não logar argumentos que possam conter senhas
        console.log(`[CMD] Executando: ${command} ${args.map(arg => arg.includes("password") || arg.includes("key") || arg.includes("-w") ? "******" : arg).join(" ")}`);
        const process = spawn(command, args, { shell: true }); // Usar shell:true pode ser necessário para comandos como omp ou zap-cli que podem não estar no PATH direto
        let stdoutData = "";
        let stderrData = "";
        let timedOut = false;

        const timer = setTimeout(() => {
            timedOut = true;
            process.kill("SIGKILL");
            reject(new Error(`Comando excedeu o timeout de ${timeout / 1000} segundos.`));
        }, timeout);

        process.stdout.on("data", (data) => {
            stdoutData += data.toString();
            // Evitar logar stdout excessivo ou potencialmente sensível
            // console.log(`[stdout] ${data.toString().trim()}`);
        });

        process.stderr.on("data", (data) => {
            stderrData += data.toString();
            console.error(`[stderr] ${data.toString().trim()}`);
        });

        process.on("close", (code) => {
            clearTimeout(timer);
            if (timedOut) return; // Rejeição já tratada pelo timeout

            if (code === 0) {
                console.log(`[CMD] Comando concluído com sucesso (código: ${code}).`);
                resolve(stdoutData);
            } else {
                console.error(`[CMD] Comando falhou (código: ${code}).`);
                const error = new Error(`Comando falhou com código ${code}. Stderr: ${stderrData}`);
                error.stderr = stderrData;
                error.stdout = stdoutData;
                reject(error);
            }
        });

        process.on("error", (err) => {
            clearTimeout(timer);
            console.error("[CMD] Erro ao iniciar o comando:", err);
            reject(new Error(`Erro ao iniciar o comando '${command}': ${err.message}`));
        });
    });
}

/**
 * Classe para gerenciar a importação de relatórios
 */
class ReportImporter {
    /**
     * Construtor
     * @param {Object} options - Opções de configuração
     * @param {string} options.reportsDir - Diretório para armazenar relatórios
     * @param {string} options.defaultEngagementId - ID do engagement padrão no DefectDojo
     */
    constructor(options = {}) {
        this.reportsDir = options.reportsDir || path.join(process.cwd(), "uploads", "reports");
        this.defaultEngagementId = options.defaultEngagementId || 1;
    }

    /**
     * Garante que o diretório de relatórios exista.
     * Deve ser chamado antes de usar outros métodos que dependem do diretório.
     */
    async ensureReportsDirExists() {
        try {
            await fsPromises.access(this.reportsDir);
            // Diretório já existe, não logar para evitar verbosidade
            // console.log(`[INFO] Diretório de relatórios já existe: ${this.reportsDir}`);
        } catch (error) {
            if (error.code === "ENOENT") {
                try {
                    await fsPromises.mkdir(this.reportsDir, { recursive: true });
                    console.log(`[INFO] Diretório de relatórios criado: ${this.reportsDir}`);
                } catch (mkdirError) {
                    console.error(`[ERROR] Falha ao criar diretório de relatórios ${this.reportsDir}:`, mkdirError);
                    throw mkdirError;
                }
            } else {
                console.error(`[ERROR] Erro ao acessar diretório de relatórios ${this.reportsDir}:`, error);
                throw error;
            }
        }
    }

    /**
     * Importa um relatório para o DefectDojo
     * @param {string} filePath - Caminho do arquivo de relatório
     * @param {string} toolName - Nome da ferramenta que gerou o relatório
     * @param {Object} options - Opções adicionais
     * @returns {Promise<Object>} - Resultado da importação
     */
    async importReport(filePath, toolName, options = {}) {
        try {
            // Verificar se o arquivo existe
            try {
                await fsPromises.access(filePath);
            } catch (error) {
                throw new Error(`Arquivo não encontrado: ${filePath}`);
            }

            // Determinar o tipo de scan com base na ferramenta
            const scanType = SCAN_TYPE_MAPPING[toolName.toLowerCase()] || "Generic Findings Import";

            // Configurar opções de importação
            const importOptions = {
                engagementId: options.engagementId || this.defaultEngagementId,
                scanDate: options.scanDate || new Date().toISOString().split("T")[0],
                tags: options.tags || toolName,
                active: options.active !== undefined ? options.active : true,
                verified: options.verified !== undefined ? options.verified : true,
                closeOldFindings: options.closeOldFindings !== undefined ? options.closeOldFindings : false,
                pushToJira: options.pushToJira !== undefined ? options.pushToJira : false
            };

            console.log(`[INFO] Importando relatório de ${toolName} para o DefectDojo`);
            console.log(`   Arquivo: ${filePath}`);
            console.log(`   Tipo de Scan: ${scanType}`);

            // Importar o relatório usando a API do DefectDojo
            // Assumindo que defectDojoAPI.importScanReport é assíncrono e retorna uma Promise
            const result = await defectDojoAPI.importScanReport(
                filePath,
                scanType,
                importOptions.engagementId,
                importOptions.scanDate,
                importOptions.tags,
                importOptions.active,
                importOptions.verified,
                importOptions.closeOldFindings,
                importOptions.pushToJira
            );

            console.log(`[INFO] Relatório importado com sucesso. Test ID: ${result.test}`);
            return result;
        } catch (error) {
            console.error(`[ERROR] Falha ao importar relatório de ${toolName}:`, error.message);
            // Log mais detalhado do erro da API, se disponível
            if (error.response && error.response.data) {
                console.error("[ERROR] Detalhes da API DefectDojo:", error.response.data);
            }
            throw error;
        }
    }

    /**
     * Executa um scan com o OpenVAS (usando omp - exemplo) e importa o relatório
     * @param {Object} options - Opções do scan (incluindo user, password, target)
     * @returns {Promise<Object>} - Resultado da importação
     */
    async runAndImportOpenVASScan(options = {}) {
        await this.ensureReportsDirExists();
        const target = options.target || "localhost";
        // Obter credenciais das opções, que devem vir da configuração segura (.env)
        const user = options.user;
        const password = options.password;
        const reportName = `openvas_scan_${new Date().toISOString().replace(/[:.]/g, "-")}.csv`;
        const reportPath = path.join(this.reportsDir, reportName);
        const timeout = options.timeout || 600000; // 10 minutos padrão

        // Validar se as credenciais foram fornecidas
        if (!user || !password) {
            throw new Error("Credenciais (user, password) do OpenVAS não fornecidas nas opções.");
        }

        console.log(`[INFO] Executando scan do OpenVAS (omp) em ${target}`);

        // Comando OMP (exemplo, pode precisar de ajustes)
        // As credenciais são passadas como argumentos, o que ainda é um risco se o comando for logado em outro lugar.
        // Idealmente, usar gvm-cli com arquivo de configuração ou variáveis de ambiente se possível.
        const command = "omp";
        const args = [
            "-u", user,
            "-w", password, // Passando a senha como argumento
            "-T", target,
            "-f", "csv" // Gera CSV
            // Adicionar outras opções do omp conforme necessário
        ];

        try {
            const stdout = await executeCommand(command, args, timeout);
            // Salvar a saída CSV no arquivo
            await fsPromises.writeFile(reportPath, stdout);
            console.log(`[INFO] Relatório OpenVAS salvo em: ${reportPath}`);

            // Importar o relatório
            return await this.importReport(reportPath, "openvas", options);
        } catch (error) {
            console.error("[ERROR] Falha ao executar e importar scan do OpenVAS:", error.message);
            // Tentar limpar o arquivo de relatório parcial se existir
            try { await fsPromises.unlink(reportPath); } catch (e) { /* Ignorar erro na limpeza */ }
            throw new Error(`Falha ao executar scan do OpenVAS. Verifique a instalação, configuração e credenciais. Detalhes: ${error.message}`);
        }
    }

    /**
     * Executa um scan com o OWASP ZAP (usando zap-cli - exemplo) e importa o relatório
     * @param {Object} options - Opções do scan (incluindo target, zapApiKey, zapUrl)
     * @returns {Promise<Object>} - Resultado da importação
     */
    async runAndImportZAPScan(options = {}) {
        await this.ensureReportsDirExists();
        const target = options.target || "http://localhost";
        // Obter chave API e URL das opções, que devem vir da configuração segura (.env)
        const zapApiKey = options.zapApiKey;
        const zapUrl = options.zapUrl || "http://localhost:8080"; // URL da API do ZAP
        const reportFormat = options.reportFormat || "xml"; // xml ou json
        const reportName = `zap_scan_${new Date().toISOString().replace(/[:.]/g, "-")}.${reportFormat}`;
        const reportPath = path.join(this.reportsDir, reportName);
        const timeout = options.timeout || 600000; // 10 minutos padrão

        // Validar se a chave API foi fornecida
        if (!zapApiKey) {
            throw new Error("Chave API (zapApiKey) do ZAP não fornecida nas opções.");
        }

        console.log(`[INFO] Executando scan do OWASP ZAP (zap-cli) em ${target}`);

        // Comando zap-cli (exemplo)
        const command = "zap-cli";
        const args = [
            "--zap-url", zapUrl,
            "--api-key", zapApiKey, // Passando a chave API como argumento
            "quick-scan",
            "-s", "all", // Tipos de scan (ex: ajaxSpider, activeScan)
            "-r", reportPath,
            "-f", reportFormat,
            target
        ];

        try {
            await executeCommand(command, args, timeout);
            console.log(`[INFO] Relatório ZAP salvo em: ${reportPath}`);

            // Importar o relatório
            return await this.importReport(reportPath, "zap", options);
        } catch (error) {
            console.error("[ERROR] Falha ao executar e importar scan do OWASP ZAP:", error.message);
            try { await fsPromises.unlink(reportPath); } catch (e) { /* Ignorar erro na limpeza */ }
            throw new Error(`Falha ao executar scan do OWASP ZAP. Verifique a instalação, configuração e API key. Detalhes: ${error.message}`);
        }
    }

    /**
     * Executa um scan com o Trivy e importa o relatório
     * @param {Object} options - Opções do scan (incluindo target, scanType: image/fs/repo)
     * @returns {Promise<Object>} - Resultado da importação
     */
    async runAndImportTrivyScan(options = {}) {
        await this.ensureReportsDirExists();
        const target = options.target || "alpine:latest";
        const scanType = options.scanType || "image"; // image, fs, repo
        const reportName = `trivy_scan_${new Date().toISOString().replace(/[:.]/g, "-")}.json`;
        const reportPath = path.join(this.reportsDir, reportName);
        const timeout = options.timeout || 300000; // 5 minutos padrão

        console.log(`[INFO] Executando scan do Trivy (${scanType}) em ${target}`);

        // Comando Trivy
        const command = "trivy";
        const args = [
            scanType,
            "-f", "json",
            "-o", reportPath,
            target
        ];

        try {
            await executeCommand(command, args, timeout);
            console.log(`[INFO] Relatório Trivy salvo em: ${reportPath}`);

            // Importar o relatório
            return await this.importReport(reportPath, "trivy", options);
        } catch (error) {
            console.error("[ERROR] Falha ao executar e importar scan do Trivy:", error.message);
            try { await fsPromises.unlink(reportPath); } catch (e) { /* Ignorar erro na limpeza */ }
            throw new Error(`Falha ao executar scan do Trivy. Verifique a instalação. Detalhes: ${error.message}`);
        }
    }

    /**
     * Importa um relatório existente para o DefectDojo
     * @param {string} filePath - Caminho do arquivo de relatório
     * @param {string} toolName - Nome da ferramenta que gerou o relatório
     * @param {Object} options - Opções adicionais
     * @returns {Promise<Object>} - Resultado da importação
     */
    async importExistingReport(filePath, toolName, options = {}) {
        await this.ensureReportsDirExists();
        try {
            // Verificar se o arquivo existe
            try {
                await fsPromises.access(filePath);
            } catch (error) {
                throw new Error(`Arquivo não encontrado: ${filePath}`);
            }

            // Copiar o arquivo para o diretório de relatórios
            const fileName = path.basename(filePath);
            const destPath = path.join(this.reportsDir, fileName);

            if (filePath !== destPath) {
                await fsPromises.copyFile(filePath, destPath);
                console.log(`[INFO] Arquivo copiado para ${destPath}`);
            }

            // Importar o relatório
            return await this.importReport(destPath, toolName, options);
        } catch (error) {
            console.error(`[ERROR] Falha ao importar relatório existente de ${toolName}:`, error.message);
            throw error;
        }
    }
}

module.exports = ReportImporter;

