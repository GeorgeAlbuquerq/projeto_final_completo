const { spawn } = require("child_process");
const path = require("path");
const fs = require("fs").promises;
const os = require("os");

// Diretório para salvar relatórios temporários
const REPORTS_DIR = path.join(__dirname, "../reports/trivy");

/**
 * Garante que o diretório de relatórios exista.
 */
async function ensureReportsDir() {
    try {
        await fs.mkdir(REPORTS_DIR, { recursive: true });
    } catch (error) {
        console.error(`Erro ao criar diretório de relatórios Trivy (${REPORTS_DIR}):`, error);
        throw new Error("Falha ao preparar diretório para relatórios Trivy.");
    }
}

/**
 * Executa o scan do Trivy em uma imagem de contêiner.
 * @param {string} imageName - Nome da imagem a ser escaneada (ex: "alpine:3.10").
 * @param {object} options - Opções adicionais para o scan.
 * @param {string} [options.severity] - Severidades a serem reportadas (ex: "HIGH,CRITICAL").
 * @param {boolean} [options.ignoreUnfixed] - Ignorar vulnerabilidades sem correção disponível.
 * @param {string} [options.outputFileName] - Nome do arquivo de saída (sem extensão).
 * @returns {Promise<object>} Objeto com o caminho do relatório e stream de saída/erro.
 */
async function scanImage(imageName, options = {}) {
    await ensureReportsDir(); // Garante que o diretório exista

    const reportFileName = options.outputFileName || `trivy-report-${imageName.replace(/[:\/]/g, "_")}-${Date.now()}.json`;
    const reportFilePath = path.join(REPORTS_DIR, reportFileName);

    const args = [
        "image", // Comando para escanear imagem
        "--format", "json", // Formato de saída
        "--output", reportFilePath, // Arquivo de saída
        "--quiet" // Suprimir logs do Trivy, focar no relatório JSON
    ];

    if (options.severity) {
        args.push("--severity", options.severity);
    }

    if (options.ignoreUnfixed) {
        args.push("--ignore-unfixed");
    }
    
    // Adiciona o nome da imagem ao final
    args.push(imageName);

    console.log(`[Trivy Service] Executando: trivy ${args.join(" ")}`);

    return new Promise((resolve, reject) => {
        const child = spawn("trivy", args);
        let stdoutData = "";
        let stderrData = "";

        child.stdout.on("data", (data) => {
            const output = data.toString();
            stdoutData += output;
            console.log(`[Trivy Scan ${imageName} - STDOUT] ${output.trim()}`);
        });

        child.stderr.on("data", (data) => {
            const output = data.toString();
            stderrData += output;
            console.error(`[Trivy Scan ${imageName} - STDERR] ${output.trim()}`);
        });

        child.on("close", async (code) => {
            console.log(`[Trivy Scan ${imageName}] Finalizado com código ${code}.`);
            if (code === 0) {
                try {
                    // Verificar se o arquivo de relatório foi criado e não está vazio
                    const stats = await fs.stat(reportFilePath);
                    if (stats.size > 0) {
                        resolve({
                            success: true,
                            message: `Scan da imagem '${imageName}' concluído com sucesso. Relatório salvo em ${reportFilePath}`,
                            reportPath: reportFilePath,
                            stdout: stdoutData,
                            stderr: stderrData
                        });
                    } else {
                        reject(new Error(`Scan da imagem '${imageName}' concluído, mas o arquivo de relatório está vazio.`));
                    }
                } catch (statError) {
                     reject(new Error(`Scan da imagem '${imageName}' concluído, mas falha ao verificar o arquivo de relatório: ${statError.message}`));
                }
            } else {
                reject(new Error(`Falha no scan da imagem '${imageName}'. Código de saída: ${code}. Erro: ${stderrData}`));
            }
        });

        child.on("error", (error) => {
            console.error(`[Trivy Scan ${imageName}] Erro ao iniciar: ${error.message}`);
            reject(new Error(`Erro ao iniciar o scan Trivy para '${imageName}': ${error.message}`));
        });
    });
}

module.exports = {
    scanImage
};

