const { spawn } = require("child_process");
const path = require("path");
const fs = require("fs").promises;

const ANSIBLE_DIR = path.join(__dirname, "../ansible");
const PLAYBOOKS_DIR = path.join(ANSIBLE_DIR, "playbooks");
const INVENTORY_FILE = path.join(ANSIBLE_DIR, "inventory/hosts.ini");

// Simulação de histórico em memória (para modo demonstração)
let executionHistory = [];
let nextExecutionId = 1;

/**
 * Lista os playbooks disponíveis no diretório.
 * @returns {Promise<Array<object>>} Lista de playbooks com nome e caminho.
 */
async function listPlaybooks() {
    try {
        const files = await fs.readdir(PLAYBOOKS_DIR);
        const playbooks = files
            .filter(file => file.endsWith(".yml") || file.endsWith(".yaml"))
            .map(file => ({
                id: path.basename(file, path.extname(file)), // Usar nome do arquivo como ID
                nome: path.basename(file),
                path: path.join(PLAYBOOKS_DIR, file),
                descricao: "Descrição a ser adicionada no playbook ou via metadados" // Placeholder
            }));
        return playbooks;
    } catch (error) {
        if (error.code === "ENOENT") {
            console.warn(`Diretório de playbooks não encontrado: ${PLAYBOOKS_DIR}`);
            return []; // Retorna vazio se o diretório não existe
        }
        console.error("Erro ao listar playbooks:", error);
        throw new Error("Falha ao listar playbooks Ansible.");
    }
}

/**
 * Executa um playbook Ansible.
 * @param {string} playbookName - Nome do arquivo do playbook (ex: "corrigir_sql_injection.yml").
 * @param {string} inventory - Caminho para o arquivo de inventário (opcional, padrão: hosts.ini).
 * @param {object} extraVars - Variáveis extras para passar ao playbook (opcional).
 * @param {string} targetHosts - Hosts ou grupo alvo do inventário (opcional, padrão: all).
 * @returns {Promise<object>} Objeto com ID da execução e stream de saída/erro.
 */
async function executePlaybook(playbookName, inventory = INVENTORY_FILE, extraVars = {}, targetHosts = "all") {
    const playbookPath = path.join(PLAYBOOKS_DIR, playbookName);
    
    try {
        // Verificar se o playbook existe
        await fs.access(playbookPath);
    } catch (error) {
        console.error(`Playbook não encontrado: ${playbookPath}`);
        throw new Error(`Playbook '${playbookName}' não encontrado.`);
    }

    const executionId = nextExecutionId++;
    const startTime = new Date();
    let stdoutData = "";
    let stderrData = "";
    let finalStatus = "Em execução";

    const args = [
        playbookPath,
        "-i", inventory
    ];

    if (targetHosts && targetHosts !== "all") {
        args.push("--limit", targetHosts);
    }

    if (Object.keys(extraVars).length > 0) {
        args.push("--extra-vars", JSON.stringify(extraVars));
    }

    console.log(`[Ansible Service] Executando: ansible-playbook ${args.join(" ")}`);

    const child = spawn("ansible-playbook", args, {
        cwd: ANSIBLE_DIR // Definir diretório de trabalho para o Ansible
    });

    // Registrar início da execução no histórico
    const executionEntry = {
        id: executionId,
        playbook: playbookName,
        target: targetHosts,
        extraVars: extraVars,
        dataInicio: startTime,
        dataFim: null,
        status: finalStatus,
        stdout: "",
        stderr: ""
    };
    executionHistory.push(executionEntry);

    child.stdout.on("data", (data) => {
        const output = data.toString();
        stdoutData += output;
        executionEntry.stdout += output;
        console.log(`[Ansible Playbook ${executionId} - STDOUT] ${output.trim()}`);
    });

    child.stderr.on("data", (data) => {
        const output = data.toString();
        stderrData += output;
        executionEntry.stderr += output;
        console.error(`[Ansible Playbook ${executionId} - STDERR] ${output.trim()}`);
    });

    child.on("close", (code) => {
        const endTime = new Date();
        finalStatus = code === 0 ? "Sucesso" : "Falha";
        executionEntry.dataFim = endTime;
        executionEntry.status = finalStatus;
        console.log(`[Ansible Playbook ${executionId}] Finalizado com código ${code}. Status: ${finalStatus}`);
    });

    child.on("error", (error) => {
        const endTime = new Date();
        finalStatus = "Erro";
        stderrData += `Erro ao iniciar o processo: ${error.message}`;
        executionEntry.dataFim = endTime;
        executionEntry.status = finalStatus;
        executionEntry.stderr = stderrData;
        console.error(`[Ansible Playbook ${executionId}] Erro ao iniciar: ${error.message}`);
    });

    // Retorna imediatamente com o ID da execução
    // O status e os logs serão atualizados no histórico
    return { 
        executionId: executionId,
        message: `Execução do playbook '${playbookName}' iniciada com ID ${executionId}.`
    };
}

/**
 * Obtém o histórico de execuções.
 * @returns {Promise<Array<object>>} Lista de execuções.
 */
async function getExecutionHistory() {
    // Retorna uma cópia para evitar modificação externa
    return [...executionHistory].sort((a, b) => b.id - a.id); // Ordena do mais recente para o mais antigo
}

/**
 * Obtém os detalhes de uma execução específica.
 * @param {number} executionId - ID da execução.
 * @returns {Promise<object|null>} Detalhes da execução ou null se não encontrada.
 */
async function getExecutionDetails(executionId) {
    const execution = executionHistory.find(exec => exec.id === parseInt(executionId, 10));
    return execution || null;
}

module.exports = {
    listPlaybooks,
    executePlaybook,
    getExecutionHistory,
    getExecutionDetails
};

