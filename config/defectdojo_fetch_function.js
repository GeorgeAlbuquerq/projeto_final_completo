const axios = require('axios');
const fs = require('fs');
const https = require('https');
const path = require('path');

// Configuração da API do DefectDojo
const API_URL = process.env.DEFECTDOJO_URL || 'https://defectdojo.example.com/api/v2';
const API_TOKEN = process.env.DEFECTDOJO_API_TOKEN || 'token_padrao';

// NOTA DE SEGURANÇA: Esta configuração desabilita a verificação SSL para contornar problemas
// de certificado com o DefectDojo. Em um ambiente de produção ideal, deve-se usar certificados válidos.
const httpsAgent = new https.Agent({ 
    rejectUnauthorized: false 
});
console.log(`[DefectDojo API] Usando modo de compatibilidade SSL (verificação desativada) para o DefectDojo`);

// Criar cliente Axios com configuração personalizada
const defectDojoClient = axios.create({
    baseURL: API_URL,
    headers: {
        'Authorization': `Token ${API_TOKEN}`,
        'Accept': 'application/json',
        'Content-Type': 'application/json'
    },
    httpsAgent: httpsAgent,
    timeout: 30000
});

/**
 * Função genérica para buscar dados da API DefectDojo
 * @param {string} endpoint - O endpoint da API a ser chamado
 * @param {string} method - Método HTTP (get, post, put, delete)
 * @param {object} data - Dados para enviar no corpo da requisição (para POST/PUT)
 * @param {object} params - Parâmetros de query string
 * @returns {Promise<object>} - Dados da resposta da API
 */
async function fetchDefectDojoData(endpoint, method = "get", data = null, params = {}) {
    try {
        console.log(`[DefectDojo API] Chamando ${method.toUpperCase()} ${endpoint} com params: ${JSON.stringify(params)}`);
        const response = await defectDojoClient.request({
            url: endpoint,
            method: method,
            data: data,
            params: params
        });
        console.log(`[DefectDojo API] Sucesso ao chamar ${endpoint}. Status: ${response.status}`);
        return response.data;
    } catch (error) {
        console.error(`[DefectDojo API] Erro ao chamar ${endpoint}:`, error.response ? `${error.response.status} - ${JSON.stringify(error.response.data)}` : error.message);
        // Retornar um objeto padrão em caso de erro 404 ou outros para não quebrar a aplicação
        if (error.response && error.response.status === 404) {
            console.warn(`[DefectDojo API] Endpoint ${endpoint} não encontrado (404). Retornando dados vazios.`);
            return { results: [], count: 0 }; // Estrutura comum para listagens
        }
        // Para outros erros, lançar para ser tratado no controller
        throw new Error(`Erro na API DefectDojo (${endpoint}): ${error.message}`);
    }
}

module.exports = { fetchDefectDojoData, defectDojoClient };
