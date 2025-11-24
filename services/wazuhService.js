const axios = require("axios");
const config = require("../config/config");

// Variável para armazenar o token JWT e seu tempo de expiração
let jwtToken = null;
let tokenExpiresAt = null;

// Configuração da instância Axios para a API Wazuh
const wazuhApi = axios.create({
    baseURL: config.wazuh?.url || process.env.WAZUH_API_URL,
    timeout: 15000, // Timeout de 15 segundos
    headers: {
        "Content-Type": "application/json"
    },
    // Ignorar verificação SSL se configurado (NÃO RECOMENDADO PARA PRODUÇÃO)
    httpsAgent: new (require("https").Agent)({
        rejectUnauthorized: !(config.wazuh?.ignoreSSL || process.env.WAZUH_IGNORE_SSL === "true")
    })
});

/**
 * Obtém um token JWT válido, autenticando se necessário ou se o token expirou.
 * @returns {Promise<string>} O token JWT.
 */
async function getAuthToken() {
    const now = Date.now();
    // Adicionar uma margem de segurança (ex: 60 segundos) antes da expiração real
    if (jwtToken && tokenExpiresAt && now < tokenExpiresAt - 60000) {
        return jwtToken;
    }

    console.log("[Wazuh Service] Autenticando na API Wazuh...");
    const username = config.wazuh?.user || process.env.WAZUH_API_USER;
    const password = config.wazuh?.password || process.env.WAZUH_API_PASSWORD;

    if (!wazuhApi.defaults.baseURL || !username || !password) {
        throw new Error("URL, usuário ou senha da API Wazuh não configurados.");
    }

    try {
        const response = await wazuhApi.post("/security/user/authenticate", null, {
            auth: {
                username: username,
                password: password
            }
        });

        if (response.data && response.data.data && response.data.data.token) {
            jwtToken = response.data.data.token;
            // Calcular tempo de expiração (assumindo que a API retorna expiração ou usar um padrão)
            // A API Wazuh não parece retornar expiração no token, usar um tempo padrão (ex: 15 min)
            tokenExpiresAt = now + (15 * 60 * 1000);
            console.log("[Wazuh Service] Autenticação bem-sucedida.");
            return jwtToken;
        } else {
            throw new Error("Resposta de autenticação inválida da API Wazuh.");
        }
    } catch (error) {
        console.error("[Wazuh Service] Erro de autenticação:", error.response?.data || error.message);
        jwtToken = null; // Resetar token em caso de falha
        tokenExpiresAt = null;
        throw new Error(`Falha na autenticação da API Wazuh: ${error.response?.data?.error?.message || error.message}`);
    }
}

/**
 * Faz uma requisição autenticada para a API Wazuh.
 * @param {string} method - Método HTTP (get, post, put, delete).
 * @param {string} endpoint - Endpoint da API (ex: "/agents").
 * @param {object} [params] - Parâmetros de query para requisições GET.
 * @param {object} [data] - Corpo da requisição para POST/PUT.
 * @returns {Promise<object>} Dados da resposta da API.
 */
async function makeRequest(method, endpoint, params = {}, data = null) {
    const token = await getAuthToken();
    try {
        const response = await wazuhApi({
            method: method,
            url: endpoint,
            headers: {
                "Authorization": `Bearer ${token}`
            },
            params: params,
            data: data
        });
        return response.data; // Retorna apenas os dados da resposta
    } catch (error) {
        console.error(`[Wazuh Service] Erro na requisição ${method.toUpperCase()} ${endpoint}:`, error.response?.data || error.message);
        // Verificar se o erro foi token expirado (401 Unauthorized)
        if (error.response && error.response.status === 401) {
            console.log("[Wazuh Service] Token possivelmente expirado, tentando reautenticar...");
            jwtToken = null; // Forçar reautenticação na próxima chamada
            tokenExpiresAt = null;
            // Poderia tentar refazer a requisição aqui, mas por simplicidade vamos lançar o erro
        }
        throw new Error(`Erro na API Wazuh (${method.toUpperCase()} ${endpoint}): ${error.response?.data?.error?.message || error.message}`);
    }
}

// --- Funções Específicas --- 

/**
 * Obtém informações gerais sobre o status do Wazuh.
 * @returns {Promise<object>} Status da API e do manager.
 */
async function getStatus() {
    return makeRequest("get", "/manager/status");
}

/**
 * Lista os agentes registrados.
 * @param {object} [queryParams] - Parâmetros de filtro, paginação, etc. (ex: { limit: 10, offset: 0, status: "active" })
 * @returns {Promise<object>} Lista de agentes.
 */
async function listAgents(queryParams = {}) {
    return makeRequest("get", "/agents", queryParams);
}

/**
 * Obtém detalhes de um agente específico.
 * @param {string} agentId - ID do agente.
 * @returns {Promise<object>} Detalhes do agente.
 */
async function getAgentDetails(agentId) {
    return makeRequest("get", `/agents/${agentId}`);
}

/**
 * Obtém um resumo dos agentes por status.
 * @returns {Promise<object>} Resumo dos agentes.
 */
async function getAgentsSummaryStatus() {
    return makeRequest("get", "/agents/summary/status");
}

/**
 * Obtém os últimos alertas de segurança.
 * @param {object} [queryParams] - Parâmetros de filtro, paginação, etc. (ex: { limit: 50, q: "level>=10" })
 * @returns {Promise<object>} Lista de alertas.
 */
async function getAlerts(queryParams = {}) {
    return makeRequest("get", "/alerts", queryParams);
}

module.exports = {
    getStatus,
    listAgents,
    getAgentDetails,
    getAgentsSummaryStatus,
    getAlerts
};

