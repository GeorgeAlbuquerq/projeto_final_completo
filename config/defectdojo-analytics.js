const defectDojoAPI = require("../config/defectdojo");
const config = require("../config/config");

// Função para buscar vulnerabilidades por host
async function getVulnerabilidadesPorHost(host, filtrosAdicionais = {}) {
    console.log(`[DefectDojo Analytics] Buscando vulnerabilidades para host: ${host}`);
    
    try {
        // Validar host
        if (!host) {
            return {
                host: "",
                hosts: [],
                endpoints: [],
                vulnerabilidades: [],
                total: 0,
                mitigadas: 0,
                mensagem: "Host não especificado"
            };
        }
        
        // Buscar endpoints relacionados ao host
        const endpointsParams = {
            limit: 100,
            host: host, // Busca exata por host
            timeout: 30000
        };
        
        console.log(`[DefectDojo Analytics] Parâmetros de busca para endpoints: ${JSON.stringify(endpointsParams)}`);
        const endpointsData = await defectDojoAPI.getEndpoints(endpointsParams);
        const endpoints = endpointsData.results || [];
        
        console.log(`[DefectDojo Analytics] Encontrados ${endpoints.length} endpoints para o host ${host}`);
        
        if (endpoints.length === 0) {
            return {
                host: host,
                hosts: [],
                endpoints: [],
                vulnerabilidades: [],
                total: 0,
                mitigadas: 0,
                mensagem: `Nenhum endpoint encontrado para o host ${host}`
            };
        }
        
        // Extrair IDs dos endpoints para buscar vulnerabilidades
        const endpointIds = endpoints.map(endpoint => endpoint.id).join(',');
        
        // Parâmetros para buscar vulnerabilidades relacionadas aos endpoints
        const vulnParams = {
            limit: 1000,
            endpoints_status__endpoint__in: endpointIds
        };
        
        // Adicionar filtros adicionais, se existirem
        Object.assign(vulnParams, filtrosAdicionais);
        
        console.log(`[DefectDojo Analytics] Parâmetros de busca para vulnerabilidades: ${JSON.stringify(vulnParams)}`);
        
        // Buscar vulnerabilidades
        const vulnerabilidadesData = await defectDojoAPI.getVulnerabilidades(vulnParams);
        const vulnerabilidades = vulnerabilidadesData.results || [];
        
        console.log(`[DefectDojo Analytics] Encontradas ${vulnerabilidades.length} vulnerabilidades para o host ${host}`);
        
        // Processar e agrupar vulnerabilidades
        const vulnerabilidadesAgrupadas = processarVulnerabilidades(vulnerabilidades);
        
        // Construir objeto de retorno
        const resultado = {
            host: host,
            hosts: [{
                host: host,
                endpoints: endpoints.length,
                total: vulnerabilidades.length,
                criticas: vulnerabilidadesAgrupadas.porSeveridade.Critica || 0,
                altas: vulnerabilidadesAgrupadas.porSeveridade.Alta || 0,
                medias: vulnerabilidadesAgrupadas.porSeveridade.Media || 0,
                baixas: vulnerabilidadesAgrupadas.porSeveridade.Baixa || 0,
                info: vulnerabilidadesAgrupadas.porSeveridade.Info || 0
            }],
            endpoints: endpoints,
            vulnerabilidades: vulnerabilidades,
            total: vulnerabilidades.length,
            mitigadas: vulnerabilidadesAgrupadas.mitigadas || 0,
            mensagem: `Encontradas ${vulnerabilidades.length} vulnerabilidades para o host ${host}`
        };
        
        return resultado;
    } catch (error) {
        console.error(`[DefectDojo Analytics] Erro ao buscar vulnerabilidades por host: ${error.message}`);
        // Retornar objeto vazio em caso de erro, mas com estrutura válida
        return {
            host: host || "",
            hosts: [],
            endpoints: [],
            vulnerabilidades: [],
            total: 0,
            mitigadas: 0,
            erro: error.message,
            mensagem: `Erro ao buscar vulnerabilidades: ${error.message}`
        };
    }
}

// Função para buscar vulnerabilidades por endpoint
async function getVulnerabilidadesPorEndpoint(endpoint, filtrosAdicionais = {}) {
    console.log(`[DefectDojo Analytics] Buscando vulnerabilidades para endpoint: ${endpoint}`);
    
    try {
        // Validar endpoint
        if (!endpoint) {
            return {
                endpoint: "",
                endpoints: [],
                vulnerabilidades: [],
                total: 0,
                mitigadas: 0,
                mensagem: "Endpoint não especificado"
            };
        }
        
        // Extrair informações do endpoint (protocolo, host, porta)
        let protocol = "", host = "", port = "";
        
        if (endpoint.includes("://")) {
            const parts = endpoint.split("://");
            protocol = parts[0];
            const hostPort = parts[1].split(":");
            host = hostPort[0];
            port = hostPort.length > 1 ? hostPort[1] : "";
        } else {
            host = endpoint;
        }
        
        // Buscar endpoints correspondentes
        const endpointsParams = {
            limit: 100,
            timeout: 30000
        };
        
        if (protocol) endpointsParams.protocol = protocol;
        if (host) endpointsParams.host = host;
        if (port) endpointsParams.port = port;
        if (endpoint) endpointsParams.url = endpoint;
        
        console.log(`[DefectDojo Analytics] Parâmetros de busca para endpoint: ${JSON.stringify(endpointsParams)}`);
        const endpointsData = await defectDojoAPI.getEndpoints(endpointsParams);
        const endpoints = endpointsData.results || [];
        
        console.log(`[DefectDojo Analytics] Encontrados ${endpoints.length} endpoints correspondentes`);
        
        if (endpoints.length === 0) {
            return {
                endpoint: endpoint,
                endpoints: [],
                vulnerabilidades: [],
                total: 0,
                mitigadas: 0,
                mensagem: `Nenhum endpoint encontrado para ${endpoint}`
            };
        }
        
        // Buscar vulnerabilidades para o primeiro endpoint encontrado
        const endpointId = endpoints[0].id;
        
        // Parâmetros para buscar vulnerabilidades relacionadas ao endpoint
        const vulnParams = {
            limit: 1000,
            endpoints_status__endpoint: endpointId
        };
        
        // Adicionar filtros adicionais, se existirem
        Object.assign(vulnParams, filtrosAdicionais);
        
        console.log(`[DefectDojo Analytics] Parâmetros de busca para vulnerabilidades: ${JSON.stringify(vulnParams)}`);
        
        // Buscar vulnerabilidades
        const vulnerabilidadesData = await defectDojoAPI.getVulnerabilidades(vulnParams);
        const vulnerabilidades = vulnerabilidadesData.results || [];
        
        console.log(`[DefectDojo Analytics] Encontradas ${vulnerabilidades.length} vulnerabilidades para o endpoint ${endpoint}`);
        
        // Processar e agrupar vulnerabilidades
        const vulnerabilidadesAgrupadas = processarVulnerabilidades(vulnerabilidades);
        
        // Construir objeto de retorno
        const resultado = {
            endpoint: endpoint,
            endpoints: [{
                url: endpoints[0].url || endpoint,
                protocol: endpoints[0].protocol || protocol,
                host: endpoints[0].host || host,
                port: endpoints[0].port || port,
                total: vulnerabilidades.length,
                criticas: vulnerabilidadesAgrupadas.porSeveridade.Critica || 0,
                altas: vulnerabilidadesAgrupadas.porSeveridade.Alta || 0,
                medias: vulnerabilidadesAgrupadas.porSeveridade.Media || 0,
                baixas: vulnerabilidadesAgrupadas.porSeveridade.Baixa || 0,
                info: vulnerabilidadesAgrupadas.porSeveridade.Info || 0
            }],
            vulnerabilidades: vulnerabilidades,
            total: vulnerabilidades.length,
            mitigadas: vulnerabilidadesAgrupadas.mitigadas || 0,
            mensagem: `Encontradas ${vulnerabilidades.length} vulnerabilidades para o endpoint ${endpoint}`
        };
        
        return resultado;
    } catch (error) {
        console.error(`[DefectDojo Analytics] Erro ao buscar vulnerabilidades por endpoint: ${error.message}`);
        // Retornar objeto vazio em caso de erro, mas com estrutura válida
        return {
            endpoint: endpoint || "",
            endpoints: [],
            vulnerabilidades: [],
            total: 0,
            mitigadas: 0,
            erro: error.message,
            mensagem: `Erro ao buscar vulnerabilidades: ${error.message}`
        };
    }
}

// Função para processar e agrupar vulnerabilidades
function processarVulnerabilidades(vulnerabilidades) {
    // Inicializar contadores
    const resultado = {
        porSeveridade: {
            Critica: 0,
            Alta: 0,
            Media: 0,
            Baixa: 0,
            Info: 0
        },
        porStatus: {
            Aberta: 0,
            Mitigada: 0,
            Aceita: 0,
            Fechada: 0
        },
        mitigadas: 0,
        total: vulnerabilidades.length
    };
    
    // Processar cada vulnerabilidade
    vulnerabilidades.forEach(vuln => {
        // Contar por severidade
        const severidade = mapearSeveridade(vuln.severity);
        resultado.porSeveridade[severidade] = (resultado.porSeveridade[severidade] || 0) + 1;
        
        // Contar por status
        if (vuln.is_mitigated) {
            resultado.porStatus.Mitigada++;
            resultado.mitigadas++;
        } else if (vuln.risk_accepted) {
            resultado.porStatus.Aceita++;
        } else if (vuln.active) {
            resultado.porStatus.Aberta++;
        } else {
            resultado.porStatus.Fechada++;
        }
    });
    
    return resultado;
}

// Função para mapear severidade da API para formato padronizado
function mapearSeveridade(severidade) {
    const mapeamento = {
        'Critical': 'Critica',
        'High': 'Alta',
        'Medium': 'Media',
        'Low': 'Baixa',
        'Info': 'Info',
        'Informational': 'Info'
    };
    
    return mapeamento[severidade] || severidade;
}

// Função para gerar gráfico temporal de vulnerabilidades
async function getGraficoTemporalVulnerabilidades(filtros = {}) {
    try {
        // Buscar vulnerabilidades com filtros
        const vulnerabilidadesData = await defectDojoAPI.getVulnerabilidades({
            ...filtros,
            limit: 1000
        });
        
        const vulnerabilidades = vulnerabilidadesData.results || [];
        
        // Inicializar dados do gráfico
        const hoje = new Date();
        const meses = [];
        const dados = {
            criticas: [],
            altas: [],
            medias: [],
            baixas: [],
            info: []
        };
        
        // Gerar últimos 12 meses
        for (let i = 11; i >= 0; i--) {
            const data = new Date(hoje.getFullYear(), hoje.getMonth() - i, 1);
            const mes = data.toLocaleString('default', { month: 'short' });
            const ano = data.getFullYear().toString().substr(2, 2);
            meses.push(`${mes}/${ano}`);
            
            dados.criticas.push(0);
            dados.altas.push(0);
            dados.medias.push(0);
            dados.baixas.push(0);
            dados.info.push(0);
        }
        
        // Processar vulnerabilidades
        vulnerabilidades.forEach(vuln => {
            const dataVuln = new Date(vuln.date);
            const mesIndex = 11 - (hoje.getMonth() - dataVuln.getMonth() + (hoje.getFullYear() - dataVuln.getFullYear()) * 12);
            
            if (mesIndex >= 0 && mesIndex < 12) {
                const severidade = mapearSeveridade(vuln.severity).toLowerCase();
                if (dados[severidade]) {
                    dados[severidade][mesIndex]++;
                }
            }
        });
        
        return {
            labels: meses,
            dados: dados
        };
    } catch (error) {
        console.error(`[DefectDojo Analytics] Erro ao gerar gráfico temporal: ${error.message}`);
        return {
            labels: [],
            dados: {
                criticas: [],
                altas: [],
                medias: [],
                baixas: [],
                info: []
            }
        };
    }
}

// Função para obter estatísticas por severidade
async function getEstatisticasPorSeveridade(filtros = {}) {
    try {
        // Buscar vulnerabilidades com filtros
        const vulnerabilidadesData = await defectDojoAPI.getVulnerabilidades({
            ...filtros,
            limit: 1000
        });
        
        const vulnerabilidades = vulnerabilidadesData.results || [];
        
        // Inicializar contadores
        const estatisticas = {
            total: vulnerabilidades.length,
            porSeveridade: {
                Critica: 0,
                Alta: 0,
                Media: 0,
                Baixa: 0,
                Info: 0
            }
        };
        
        // Processar vulnerabilidades
        vulnerabilidades.forEach(vuln => {
            const severidade = mapearSeveridade(vuln.severity);
            estatisticas.porSeveridade[severidade] = (estatisticas.porSeveridade[severidade] || 0) + 1;
        });
        
        return estatisticas;
    } catch (error) {
        console.error(`[DefectDojo Analytics] Erro ao obter estatísticas por severidade: ${error.message}`);
        return {
            total: 0,
            porSeveridade: {
                Critica: 0,
                Alta: 0,
                Media: 0,
                Baixa: 0,
                Info: 0
            }
        };
    }
}

// Função para obter notas de vulnerabilidades filtradas
async function getNotasVulnerabilidadesFiltradas(filtros = {}) {
    try {
        // Buscar notas com filtros
        const notasData = await defectDojoAPI.getNotas(filtros);
        const notas = notasData.results || [];
        
        return {
            notas: notas,
            total: notas.length
        };
    } catch (error) {
        console.error(`[DefectDojo Analytics] Erro ao obter notas filtradas: ${error.message}`);
        return {
            notas: [],
            total: 0
        };
    }
}

// Função para obter engagements (engajamentos)
async function getEngagements(filtros = {}) {
    try {
        const engagementsData = await defectDojoAPI.getEngagements(filtros);
        return {
            engagements: engagementsData.results || [],
            total: engagementsData.count || 0
        };
    } catch (error) {
        console.error(`[DefectDojo Analytics] Erro ao obter engagements: ${error.message}`);
        return {
            engagements: [],
            total: 0
        };
    }
}

// Função para obter testes
async function getTests(filtros = {}) {
    try {
        const testsData = await defectDojoAPI.getTests(filtros);
        return {
            tests: testsData.results || [],
            total: testsData.count || 0
        };
    } catch (error) {
        console.error(`[DefectDojo Analytics] Erro ao obter testes: ${error.message}`);
        return {
            tests: [],
            total: 0
        };
    }
}

// Exportar funções
module.exports = {
    getVulnerabilidadesPorHost,
    getVulnerabilidadesPorEndpoint,
    getGraficoTemporalVulnerabilidades,
    getEstatisticasPorSeveridade,
    getNotasVulnerabilidadesFiltradas,
    getEngagements,
    getTests,
    // Aliases para compatibilidade com os controllers existentes
    getVulnerabilidadesPorHostFiltrado: getVulnerabilidadesPorHost,
    getVulnerabilidadesPorEndpointFiltrado: getVulnerabilidadesPorEndpoint
};
