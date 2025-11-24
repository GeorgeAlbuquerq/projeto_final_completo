const axios = require("axios");
const FormData = require("form-data");
const fs = require("fs");
const https = require("https");
const path = require("path");
const config = require("./config");

// Configuração da API do DefectDojo
const API_URL = process.env.DEFECTDOJO_URL || "https://defectdojo.example.com/api/v2";
const API_TOKEN = process.env.DEFECTDOJO_API_TOKEN || "token_padrao";

// Caminho para o certificado SSL
const CERT_PATH = path.join(__dirname, "..", "certs", "fullchain.pem");

/**
 * Função para fazer requisições à API do DefectDojo
 * @param {string} endpoint - Endpoint da API
 * @param {string} method - Método HTTP (get, post, put, delete)
 * @param {object} data - Dados para enviar (para POST e PUT)
 * @param {object} params - Parâmetros de consulta (para GET)
 * @returns {Promise<object>} - Resposta da API
 */
async function fetchDefectDojoData(endpoint, method = "get", data = null, params = {}) {
    const requestId = Math.random().toString(36).substr(2, 9); // ID único para rastrear requisição
    
    try {
        // Configurar headers
        const headers = {
            "Authorization": `Token ${API_TOKEN}`,
            "Accept": "application/json"
        };

        // Se não for FormData, adicionar Content-Type
        if (data && !(data instanceof FormData)) {
            headers["Content-Type"] = "application/json";
        }

        // Configurar timeout
        const timeout = params.timeout || 30000;
        delete params.timeout;

        // Criar agente HTTPS que ignora erros de certificado especificamente para o DefectDojo
        // NOTA DE SEGURANÇA: Esta configuração desabilita a verificação SSL para contornar problemas
        // de certificado. Em um ambiente de produção ideal, deve-se usar certificados válidos.
        const httpsAgent = new https.Agent({
            rejectUnauthorized: false
        });

        // Configurar requisição
        const config = {
            method: method,
            url: `${API_URL}/${endpoint}`,
            headers: headers,
            timeout: timeout,
            httpsAgent: httpsAgent
        };

        // Adicionar parâmetros ou dados conforme o método
        if (method.toLowerCase() === "get" && params) {
            config.params = params;
        } else if (["post", "put", "patch"].includes(method.toLowerCase()) && data) {
            config.data = data;
        }

        // Log detalhado da requisição
        console.log(`[DefectDojo API] [${requestId}] ===== INICIANDO REQUISIÇÃO =====`);
        console.log(`[DefectDojo API] [${requestId}] Método: ${method.toUpperCase()}`);
        console.log(`[DefectDojo API] [${requestId}] URL: ${config.url}`);
        console.log(`[DefectDojo API] [${requestId}] Parâmetros:`, params);
        console.log(`[DefectDojo API] [${requestId}] Headers:`, { ...headers, Authorization: "Token [HIDDEN]" });
        console.log(`[DefectDojo API] [${requestId}] Timeout: ${timeout}ms`);

        const startTime = Date.now();

        // Fazer requisição
        const response = await axios(config);
        
        const endTime = Date.now();
        const duration = endTime - startTime;

        // Log detalhado da resposta
        console.log(`[DefectDojo API] [${requestId}] ===== RESPOSTA RECEBIDA =====`);
        console.log(`[DefectDojo API] [${requestId}] Status: ${response.status} ${response.statusText}`);
        console.log(`[DefectDojo API] [${requestId}] Duração: ${duration}ms`);
        console.log(`[DefectDojo API] [${requestId}] Content-Type: ${response.headers['content-type']}`);
        
        // Log do conteúdo da resposta (limitado para não poluir)
        if (response.data) {
            if (typeof response.data === 'object') {
                const keys = Object.keys(response.data);
                console.log(`[DefectDojo API] [${requestId}] Chaves da resposta:`, keys);
                
                // Log específico para contagens
                if (response.data.count !== undefined) {
                    console.log(`[DefectDojo API] [${requestId}] Count: ${response.data.count}`);
                }
                
                if (response.data.results && Array.isArray(response.data.results)) {
                    console.log(`[DefectDojo API] [${requestId}] Results length: ${response.data.results.length}`);
                    
                    // Log de algumas amostras dos resultados
                    if (response.data.results.length > 0) {
                        console.log(`[DefectDojo API] [${requestId}] Primeira amostra:`, {
                            id: response.data.results[0].id,
                            keys: Object.keys(response.data.results[0])
                        });
                    }
                }
            } else {
                console.log(`[DefectDojo API] [${requestId}] Tipo de resposta: ${typeof response.data}`);
            }
        }

        console.log(`[DefectDojo API] [${requestId}] ===== REQUISIÇÃO CONCLUÍDA COM SUCESSO =====`);

        return response.data;
    } catch (error) {
        const errorId = Math.random().toString(36).substr(2, 9);
        
        // Log detalhado do erro
        console.error(`[DefectDojo API] [${requestId}] ===== ERRO NA REQUISIÇÃO =====`);
        console.error(`[DefectDojo API] [${requestId}] Error ID: ${errorId}`);
        console.error(`[DefectDojo API] [${requestId}] Endpoint: ${endpoint}`);
        console.error(`[DefectDojo API] [${requestId}] Método: ${method}`);
        console.error(`[DefectDojo API] [${requestId}] Parâmetros:`, params);
        console.error(`[DefectDojo API] [${requestId}] Erro: ${error.message}`);
        
        // Se houver resposta de erro, logar detalhes
        if (error.response) {
            console.error(`[DefectDojo API] [${requestId}] Status do erro: ${error.response.status}`);
            console.error(`[DefectDojo API] [${requestId}] Headers do erro:`, error.response.headers);
            console.error(`[DefectDojo API] [${requestId}] Dados do erro:`, error.response.data);
            
            throw new Error(`Erro na API DefectDojo (${error.response.status}): ${JSON.stringify(error.response.data)}`);
        } else if (error.request) {
            console.error(`[DefectDojo API] [${requestId}] Erro de rede - sem resposta do servidor`);
            console.error(`[DefectDojo API] [${requestId}] Request config:`, error.config);
            
            throw new Error(`Erro de rede ao conectar com DefectDojo: ${error.message}`);
        } else {
            console.error(`[DefectDojo API] [${requestId}] Erro de configuração:`, error.config);
            
            throw new Error(`Erro de configuração na requisição: ${error.message}`);
        }
    }
}

// API do DefectDojo
const defectDojoAPI = {
    /**
     * Obtém vulnerabilidades com filtros
     * @param {object} filtros - Filtros para a API
     * @returns {Promise<object>} - Lista de vulnerabilidades e contagem total
     */
    getVulnerabilidades: async function(filtros = {}) {
        const defaultParams = {
            limit: filtros.limit || 25,
            offset: filtros.offset || 0,
            ordering: filtros.ordering || "-date"
        };

        // Remover filtros padrão de status para permitir busca mais ampla se necessário
        // O chamador deve especificar explicitamente os filtros de status desejados.
        // if (filtros.active === undefined) {
        //     defaultParams.active = true;
        // }
        // if (filtros.is_mitigated === undefined) {
        //     defaultParams.is_mitigated = false;
        // }
        // if (filtros.risk_accepted === undefined) {
        //     defaultParams.risk_accepted = false;
        // }

        const params = { ...defaultParams, ...filtros };
        return fetchDefectDojoData("findings/", "get", null, params);
    },

    /**
     * Obtém detalhes de uma vulnerabilidade específica
     * @param {number} id - ID da vulnerabilidade
     * @param {object} params - Parâmetros adicionais para a API
     * @returns {Promise<object>} - Detalhes da vulnerabilidade
     */
    getVulnerabilidadeDetalhes: async function(id, params = {}) {
        return fetchDefectDojoData(`findings/${id}/`, "get", null, params);
    },

    /**
     * Obtém detalhes de uma vulnerabilidade específica (alias para getVulnerabilidadeDetalhes)
     * @param {number} id - ID da vulnerabilidade
     * @param {object} params - Parâmetros adicionais para a API
     * @returns {Promise<object>} - Detalhes da vulnerabilidade
     */
    getVulnerabilidade: async function(id, params = {}) {
        return this.getVulnerabilidadeDetalhes(id, params);
    },

    /**
     * Atualiza uma vulnerabilidade
     * @param {number} id - ID da vulnerabilidade
     * @param {object} data - Dados para atualizar
     * @returns {Promise<object>} - Vulnerabilidade atualizada
     */
    atualizarVulnerabilidade: async function(id, data) {
        return fetchDefectDojoData(`findings/${id}/`, "patch", data);
    },

    /**
     * Obtém produtos com filtros
     * @param {object} filtros - Filtros para a API
     * @returns {Promise<object>} - Lista de produtos e contagem total
     */
    getProducts: async function(filtros = {}) {
        const defaultParams = {
            limit: filtros.limit || 100,
            offset: filtros.offset || 0
        };
        const params = { ...defaultParams, ...filtros };
        console.log(`[DefectDojo API] Buscando produtos com parâmetros:`, params);
        const result = await fetchDefectDojoData("products/", "get", null, params);
        console.log(`[DefectDojo API] Produtos encontrados: ${result.count || 0}`);
        return result;
    },

    /**
     * Obtém detalhes de um produto específico
     * @param {number} id - ID do produto
     * @param {object} params - Parâmetros adicionais para a API
     * @returns {Promise<object>} - Detalhes do produto
     */
    getProductDetalhes: async function(id, params = {}) {
        return fetchDefectDojoData(`products/${id}/`, "get", null, params);
    },

    /**
     * Obtém engajamentos com filtros
     * @param {object} filtros - Filtros para a API
     * @returns {Promise<object>} - Lista de engajamentos e contagem total
     */
    getEngagements: async function(filtros = {}) {
        const defaultParams = {
            limit: filtros.limit || 100,
            offset: filtros.offset || 0
        };
        const params = { ...defaultParams, ...filtros };
        console.log(`[DefectDojo API] Buscando engajamentos com parâmetros:`, params);
        const result = await fetchDefectDojoData("engagements/", "get", null, params);
        console.log(`[DefectDojo API] Engajamentos encontrados: ${result.count || 0}`);
        return result;
    },

    /**
     * Obtém detalhes de um engajamento específico
     * @param {number} id - ID do engajamento
     * @param {object} params - Parâmetros adicionais para a API
     * @returns {Promise<object>} - Detalhes do engajamento
     */
    getEngagementDetalhes: async function(id, params = {}) {
        return fetchDefectDojoData(`engagements/${id}/`, "get", null, params);
    },

    /**
     * Obtém testes com filtros
     * @param {object} filtros - Filtros para a API
     * @returns {Promise<object>} - Lista de testes e contagem total
     */
    getTests: async function(filtros = {}) {
        const defaultParams = {
            limit: filtros.limit || 100,
            offset: filtros.offset || 0
        };
        const params = { ...defaultParams, ...filtros };
        console.log(`[DefectDojo API] Buscando testes com parâmetros:`, params);
        const result = await fetchDefectDojoData("tests/", "get", null, params);
        console.log(`[DefectDojo API] Testes encontrados: ${result.count || 0}`);
        return result;
    },

    /**
     * Obtém detalhes de um teste específico
     * @param {number} id - ID do teste
     * @param {object} params - Parâmetros adicionais para a API
     * @returns {Promise<object>} - Detalhes do teste
     */
    getTestDetalhes: async function(id, params = {}) {
        return fetchDefectDojoData(`tests/${id}/`, "get", null, params);
    },

    /**
     * Obtém notas com filtros
     * @param {object} filtros - Filtros para a API
     * @returns {Promise<object>} - Lista de notas e contagem total
     */
    getNotas: async function(filtros = {}) {
        console.log("[DefectDojo API - getNotas] Filtros recebidos:", JSON.stringify(filtros)); // Log para depuração
        const defaultParams = {
            limit: filtros.limit || 100,
            offset: filtros.offset || 0,
            ordering: filtros.ordering || "-date" // Adicionado ordenação padrão aqui também
        };
        // Garantir que o filtro 'finding' seja incluído se presente
        const params = { ...defaultParams, ...filtros };
        console.log("[DefectDojo API - getNotas] Parâmetros finais para fetch:", JSON.stringify(params)); // Log para depuração
        return fetchDefectDojoData("notes/", "get", null, params);
    },

    /**
     * Obtém detalhes de uma nota específica
     * @param {number} id - ID da nota
     * @param {object} params - Parâmetros adicionais para a API
     * @returns {Promise<object>} - Detalhes da nota
     */
    getNotaDetalhes: async function(id, params = {}) {
        return fetchDefectDojoData(`notes/${id}/`, "get", null, params);
    },

    /**
     * Adiciona uma nota a uma vulnerabilidade específica
     * @param {number} findingId - ID da vulnerabilidade (finding)
     * @param {object} data - Dados da nota (ex: { entry: "Texto da nota", private: false })
     * @returns {Promise<object>} - Nota adicionada
     */
    adicionarNota: async function(findingId, data) {
        // Corrigido para usar o endpoint correto: POST /findings/:id/notes/
        return fetchDefectDojoData(`findings/${findingId}/notes/`, "post", data);
    },

    /**
     * Faz upload de um arquivo (evidência) para uma vulnerabilidade específica
     * @param {number} findingId - ID da vulnerabilidade (finding)
     * @param {string} filePath - Caminho completo para o arquivo temporário a ser enviado
     * @param {string} title - Título/nome original do arquivo para exibição no DefectDojo
     * @returns {Promise<object>} - Resposta da API sobre o upload
     */
    uploadArquivoVulnerabilidade: async function(findingId, filePath, title) {
        const formData = new FormData();
        formData.append("title", title); // Título do arquivo
        formData.append("file", fs.createReadStream(filePath)); // Stream do arquivo

        // O endpoint para adicionar arquivos a um finding é /findings/{id}/files/
        return fetchDefectDojoData(`findings/${findingId}/files/`, "post", formData);
    },

    /**
     * Obtém usuários com filtros
     * @param {object} filtros - Filtros para a API
     * @returns {Promise<object>} - Lista de usuários e contagem total
     */
    getUsers: async function(filtros = {}) {
        const defaultParams = {
            limit: filtros.limit || 100,
            offset: filtros.offset || 0
        };
        const params = { ...defaultParams, ...filtros };
        return fetchDefectDojoData("users/", "get", null, params);
    },

    /**
     * Obtém detalhes de um usuário específico
     * @param {number} id - ID do usuário
     * @param {object} params - Parâmetros adicionais para a API
     * @returns {Promise<object>} - Detalhes do usuário
     */
    getUserDetalhes: async function(id, params = {}) {
        return fetchDefectDojoData(`users/${id}/`, "get", null, params);
    },

    /**
     * Obtém tipos de testes com filtros
     * @param {object} filtros - Filtros para a API
     * @returns {Promise<object>} - Lista de tipos de testes e contagem total
     */
    getTestTypes: async function(filtros = {}) {
        const defaultParams = {
            limit: filtros.limit || 100,
            offset: filtros.offset || 0
        };
        const params = { ...defaultParams, ...filtros };
        return fetchDefectDojoData("test_types/", "get", null, params);
    },

    /**
     * Obtém detalhes de um tipo de teste específico
     * @param {number} id - ID do tipo de teste
     * @param {object} params - Parâmetros adicionais para a API
     * @returns {Promise<object>} - Detalhes do tipo de teste
     */
    getTestTypeDetalhes: async function(id, params = {}) {
        return fetchDefectDojoData(`test_types/${id}/`, "get", null, params);
    },

    /**
     * Importa um scan
     * @param {object} data - Dados do scan
     * @param {string} filePath - Caminho do arquivo
     * @returns {Promise<object>} - Scan importado
     */
    importScan: async function(data, filePath) {
        const formData = new FormData();

        // Adicionar dados do scan
        Object.keys(data).forEach(key => {
            formData.append(key, data[key]);
        });

        // Adicionar arquivo
        formData.append("file", fs.createReadStream(filePath));

        return fetchDefectDojoData("import-scan/", "post", formData);
    },

    /**
     * Obtém endpoints com filtros
     * @param {object} filtros - Filtros para a API
     * @returns {Promise<object>} - Lista de endpoints e contagem total
     */
    getEndpoints: async function(filtros = {}) {
        const defaultParams = {
            limit: filtros.limit || 100,
            offset: filtros.offset || 0
        };
        const params = { ...defaultParams, ...filtros };
        return fetchDefectDojoData("endpoints/", "get", null, params);
    },

    /**
     * Obtém detalhes de um endpoint específico
     * @param {number} id - ID do endpoint
     * @param {object} params - Parâmetros adicionais para a API
     * @returns {Promise<object>} - Detalhes do endpoint
     */
    getEndpointDetalhes: async function(id, params = {}) {
        return fetchDefectDojoData(`endpoints/${id}/`, "get", null, params);
    },

    /**
     * Obtém estatísticas para o dashboard
     * @param {number} maxLimit - Limite máximo de registros para consultas (opcional)
     * @returns {Promise<object>} - Estatísticas do dashboard
     */
    getDashboardStats: async function(maxLimit = 2000) {
        try {
            console.log("[DefectDojo API] Iniciando coleta de estatísticas para o dashboard");
            
            // Obter contagem de TODAS as vulnerabilidades para o total geral
            const allVulnParams = {
                limit: 1 // Só precisamos da contagem total
            };
            const allVulnData = await this.getVulnerabilidades(allVulnParams);
            const totalGeral = allVulnData.count || 0;
            console.log(`[DefectDojo API] Total geral de vulnerabilidades: ${totalGeral}`);

            // Buscar contagens por severidade em paralelo
            console.log("[DefectDojo API] Buscando contagens por severidade");
            const [criticasCount, altasCount, mediasCount, baixasCount, infoCount] = await Promise.all([
                this.getVulnerabilidadesCountBySeverity("Critical"),
                this.getVulnerabilidadesCountBySeverity("High"),
                this.getVulnerabilidadesCountBySeverity("Medium"),
                this.getVulnerabilidadesCountBySeverity("Low"),
                this.getVulnerabilidadesCountBySeverity("Info")
            ]);
            
            console.log(`[DefectDojo API] Contagens por severidade: Críticas=${criticasCount}, Altas=${altasCount}, Médias=${mediasCount}, Baixas=${baixasCount}, Info=${infoCount}`);

            // Buscar contagens por status em paralelo
            console.log("[DefectDojo API] Buscando contagens por status");
            const [abertasCount, mitigadasCount, aceitasCount, fechadasCount] = await Promise.all([
                this.getVulnerabilidadesCountByStatus("abertas"),
                this.getVulnerabilidadesCountByStatus("mitigadas"),
                this.getVulnerabilidadesCountByStatus("aceitas"),
                this.getVulnerabilidadesCountByStatus("fechadas")
            ]);
            
            console.log(`[DefectDojo API] Contagens por status: Abertas=${abertasCount}, Mitigadas=${mitigadasCount}, Aceitas=${aceitasCount}, Fechadas=${fechadasCount}`);

            // Buscar dados para o gráfico temporal e tipos de vulnerabilidades
            const activeVulnParams = {
                limit: maxLimit,
                offset: 0
            };
            const activeVulnData = await this.getVulnerabilidades(activeVulnParams);
            const vulnerabilidades = activeVulnData.results || [];
            console.log(`[DefectDojo API] Obtidas ${vulnerabilidades.length} vulnerabilidades para análise detalhada`);

            // Buscar produtos e engajamentos
            console.log("[DefectDojo API] Buscando dados de produtos, engajamentos e testes");
            const produtosData = await this.getProducts();
            const engajamentosData = await this.getEngagements({ active: true });
            const testesData = await this.getTests();
            
            console.log(`[DefectDojo API] Produtos: ${produtosData.count}, Engajamentos ativos: ${engajamentosData.count}, Testes: ${testesData.count}`);

            // Processar vulnerabilidades para estatísticas
            const totalCalculado = criticasCount + altasCount + mediasCount + baixasCount + infoCount;
            console.log(`[DefectDojo API] Total calculado por severidade: ${totalCalculado} (${criticasCount}+${altasCount}+${mediasCount}+${baixasCount}+${infoCount})`);
            
            const stats = {
                resumo: {
                    total: totalCalculado, // Usar total calculado por severidade
                    totalGeral: totalGeral,
                    totalAtivas: abertasCount,
                    porSeveridade: {
                        Critica: criticasCount,
                        Alta: altasCount,
                        Media: mediasCount,
                        Baixa: baixasCount,
                        Info: infoCount
                    },
                    porStatus: {
                        Aberta: abertasCount,
                        Mitigada: mitigadasCount,
                        Aceita: aceitasCount,
                        Fechada: fechadasCount
                    }
                },
                vulnerabilidadesPorTipo: {},
                graficoTemporal: {
                    labels: ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"],
                    dados: {
                        criticas: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
                        altas: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
                        medias: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
                        baixas: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
                        info: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]
                    }
                },
                engajamentos: {
                    ativos: engajamentosData.count || 0
                },
                produtos: {
                    ativos: produtosData.count || 0,
                    lista: (produtosData.results || []).slice(0, 5).map(p => ({
                        id: p.id,
                        nome: p.name
                    }))
                },
                testes: {
                    total: testesData.count || 0
                },
                remediacao: {
                    mttr: this.calcularMTTR(vulnerabilidades) || "N/A"
                },
                detalhesCriticas: []
            };

            // Mapeamento de severidade para chaves do gráfico
            const severidadeToGraficoKey = {
                "Critical": "criticas",
                "High": "altas", 
                "Medium": "medias",
                "Low": "baixas",
                "Info": "info"
            };

            // Processar vulnerabilidades para gráfico temporal e tipos
            vulnerabilidades.forEach(vuln => {
                // Contar por tipo (CWE)
                const cwe = vuln.cwe ? `CWE-${vuln.cwe}` : "Sem CWE";
                stats.vulnerabilidadesPorTipo[cwe] = (stats.vulnerabilidadesPorTipo[cwe] || 0) + 1;

                // Contar para gráfico temporal
                if (vuln.date && vuln.severity) {
                    const dataReportada = new Date(vuln.date);
                    if (!isNaN(dataReportada.getTime())) {
                        const mes = dataReportada.getMonth(); // 0 = Jan, 11 = Dez
                        const graficoKey = severidadeToGraficoKey[vuln.severity];
                        if (graficoKey && stats.graficoTemporal.dados[graficoKey]) {
                            stats.graficoTemporal.dados[graficoKey][mes]++;
                        }
                    }
                }

                // Adicionar detalhes das críticas
                if (vuln.severity === "Critical" && vuln.active) {
                    stats.detalhesCriticas.push({
                        id: vuln.id,
                        titulo: vuln.title,
                        produto: vuln.test?.engagement?.product?.name || "N/A",
                        data: vuln.date
                    });
                }
            });

            // Limitar detalhes das críticas (ex: top 5)
            stats.detalhesCriticas = stats.detalhesCriticas.sort((a, b) => new Date(b.data) - new Date(a.data)).slice(0, 5);

            console.log(`[DefectDojo API] Estatísticas finais calculadas:`, {
                total: stats.resumo.total,
                porSeveridade: stats.resumo.porSeveridade,
                porStatus: stats.resumo.porStatus,
                engajamentos: stats.engajamentos.ativos,
                produtos: stats.produtos.ativos,
                testes: stats.testes.total
            });

            return stats;
        } catch (error) {
            console.error("Erro ao obter estatísticas do dashboard:", error);
            throw error;
        }
    },
    
    /**
     * Calcula o MTTR (Mean Time To Remediate) em dias
     * @param {Array} vulnerabilidades - Lista de vulnerabilidades
     * @returns {string} - MTTR formatado em dias ou "N/A"
     */
    calcularMTTR: function(vulnerabilidades) {
        try {
            // Filtrar apenas vulnerabilidades mitigadas que têm data de mitigação
            const vulnsMitigadas = vulnerabilidades.filter(v => 
                v.is_mitigated && v.mitigated && v.date
            );
            
            if (vulnsMitigadas.length === 0) {
                return "N/A";
            }
            
            // Calcular tempo médio entre data de criação e mitigação
            let somaTempos = 0;
            vulnsMitigadas.forEach(v => {
                const dataInicio = new Date(v.date);
                const dataFim = new Date(v.mitigated);
                const diffTempo = dataFim - dataInicio;
                const diffDias = diffTempo / (1000 * 60 * 60 * 24); // Converter para dias
                somaTempos += diffDias;
            });
            
            const mttr = somaTempos / vulnsMitigadas.length;
            return mttr.toFixed(1); // Retorna com uma casa decimal
        } catch (error) {
            console.error("Erro ao calcular MTTR:", error);
            return "N/A";
        }
    },
    
    /**
     * Obtém contagem de vulnerabilidades por severidade
     * @param {string} severity - Severidade (Critical, High, Medium, Low, Info)
     * @returns {Promise<number>} - Contagem de vulnerabilidades
     */
    getVulnerabilidadesCountBySeverity: async function(severity) {
        try {
            const params = {
                limit: 1, // Apenas para obter a contagem
                offset: 0,
                severity: severity
            };
            
            const data = await this.getVulnerabilidades(params);
            return data.count || 0;
        } catch (error) {
            console.error(`Erro ao buscar contagem de vulnerabilidades ${severity}:`, error);
            return 0;
        }
    },
    
    /**
     * Obtém contagem de vulnerabilidades por status
     * @param {string} status - Status (abertas, mitigadas, aceitas, fechadas)
     * @returns {Promise<number>} - Contagem de vulnerabilidades
     */
    getVulnerabilidadesCountByStatus: async function(status) {
        try {
            let params = {
                limit: 1 // Apenas para obter a contagem
            };
            
            // Configurar parâmetros com base no status
            switch(status) {
                case "abertas":
                    params.active = true;
                    params.is_mitigated = false;
                    params.risk_accepted = false;
                    break;
                case "mitigadas":
                    params.is_mitigated = true;
                    break;
                case "aceitas":
                    params.risk_accepted = true;
                    break;
                case "fechadas":
                    params.active = false;
                    params.is_mitigated = false;
                    params.risk_accepted = false;
                    break;
                default:
                    console.warn(`[DefectDojo API] Status desconhecido: ${status}`);
                    return 0;
            }
            
            console.log(`[DefectDojo API] Buscando contagem para status '${status}' com parâmetros:`, params);
            const data = await this.getVulnerabilidades(params);
            console.log(`[DefectDojo API] Resultado para status '${status}': ${data.count || 0}`);
            return data.count || 0;
        } catch (error) {
            console.error(`Erro ao buscar contagem de vulnerabilidades ${status}:`, error);
            return 0;
        }
    },

    /**
     * Mapeia a severidade da API para o nome usado no frontend
     * @param {string} severityApi - Severidade da API (Critical, High, Medium, Low, Info)
     * @returns {string} - Nome da severidade para o frontend
     */
    mapearSeveridade: function(severityApi) {
        const map = {
            "Critical": "Critica",
            "High": "Alta",
            "Medium": "Media",
            "Low": "Baixa",
            "Info": "Info"
        };
        return map[severityApi] || "Info";
    },

    /**
     * Atualiza uma nota específica
     * @param {number} noteId - ID da nota
     * @param {object} data - Dados para atualizar (ex: { entry: "Novo texto", private: true })
     * @returns {Promise<object>} - Nota atualizada
     */
    updateNota: async function(noteId, data) {
        // A API do DefectDojo usa PATCH para atualizações parciais de notas
        return fetchDefectDojoData(`notes/${noteId}/`, "patch", data);
    }
};

module.exports = defectDojoAPI;
