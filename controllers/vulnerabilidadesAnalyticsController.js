const defectDojoAPI = require("../config/defectdojo");
const analyticsAPI = require("../config/defectdojo-analytics");

/**
 * Renderiza a página de vulnerabilidades por host
 */
async function getVulnerabilidadesPorHost(req, res) {
    const filtros = req.query;
    
    try {
        let hostsData = {
            hosts: [],
            total: 0,
            mensagem: ""
        };
        
        // Verificar se há filtro específico para busca sob demanda
        if (filtros && filtros.search) {
            // Buscar apenas o host específico solicitado no filtro
            // Usar o termo exato como foi fornecido, sem converter para minúsculas
            const searchTerm = filtros.search;
            console.log(`[Analytics Controller] Buscando hosts sob demanda com filtro: ${searchTerm}`);
            
            const resultado = await analyticsAPI.getVulnerabilidadesPorHostFiltrado(searchTerm);
            
            // Garantir que o resultado tenha a estrutura esperada
            if (resultado) {
                hostsData = {
                    hosts: resultado.hosts || [],
                    total: resultado.total || 0,
                    mensagem: resultado.mensagem || ""
                };
            }
        } else {
            // Se não houver filtro específico, mostrar apenas uma mensagem informativa
            // em vez de tentar carregar todos os hosts
            hostsData = {
                hosts: [],
                total: 0,
                mensagem: "Digite um termo de busca para filtrar hosts específicos."
            };
        }
        
        // Aplicar filtro adicional por mínimo de vulnerabilidades, se existir
        if (filtros && filtros.min_vuln && !isNaN(parseInt(filtros.min_vuln))) {
            const minVuln = parseInt(filtros.min_vuln);
            // Garantir que hosts seja sempre um array antes de aplicar filter
            const hostsFiltrados = Array.isArray(hostsData.hosts) 
                ? hostsData.hosts.filter(host => host.total >= minVuln)
                : [];
            
            hostsData = {
                ...hostsData,
                hosts: hostsFiltrados,
                mensagem: hostsFiltrados.length === 0 
                    ? `Nenhum host encontrado com pelo menos ${minVuln} vulnerabilidades.`
                    : hostsData.mensagem
            };
        }
        
        // Renderizar a página com os dados
        res.render("vulnerabilidades-por-host", {
            title: "Vulnerabilidades por Host - Central de Segurança",
            activePage: "vulnerabilidades",
            hostsData: hostsData,
            hosts: hostsData.hosts, // Adicionar hosts diretamente para compatibilidade com a view
            filtros: filtros,
            erro: null
        });
    } catch (error) {
        console.error("Erro ao buscar vulnerabilidades por host:", error);
        
        // Em caso de erro, renderizar a página com mensagem de erro
        res.render("vulnerabilidades-por-host", {
            title: "Vulnerabilidades por Host - Central de Segurança",
            activePage: "vulnerabilidades",
            hostsData: {
                hosts: [],
                total: 0,
                mensagem: "Ocorreu um erro ao buscar os dados."
            },
            hosts: [], // Adicionar hosts diretamente para compatibilidade com a view
            filtros: filtros,
            erro: `Erro ao buscar vulnerabilidades por host: ${error.message}`
        });
    }
}

/**
 * Renderiza a página de vulnerabilidades por endpoint
 */
async function getVulnerabilidadesPorEndpoint(req, res) {
    const filtros = req.query;
    
    try {
        let endpointsData = {
            endpoints: [],
            total: 0,
            mensagem: ""
        };
        
        // Verificar se há filtro específico para busca sob demanda
        if (filtros && filtros.search) {
            // Buscar apenas o endpoint específico solicitado no filtro
            const searchTerm = filtros.search;
            console.log(`[Analytics Controller] Buscando endpoints sob demanda com filtro: ${searchTerm}`);
            
            const resultado = await analyticsAPI.getVulnerabilidadesPorEndpointFiltrado(searchTerm);
            
            // Garantir que o resultado tenha a estrutura esperada
            if (resultado) {
                endpointsData = {
                    endpoints: resultado.endpoints || [],
                    total: resultado.total || 0,
                    mensagem: resultado.mensagem || ""
                };
            }
        } else {
            // Se não houver filtro específico, mostrar apenas uma mensagem informativa
            endpointsData = {
                endpoints: [],
                total: 0,
                mensagem: "Digite um termo de busca para filtrar endpoints específicos."
            };
        }
        
        // Aplicar filtro adicional por mínimo de vulnerabilidades, se existir
        if (filtros && filtros.min_vuln && !isNaN(parseInt(filtros.min_vuln))) {
            const minVuln = parseInt(filtros.min_vuln);
            // Garantir que endpoints seja sempre um array antes de aplicar filter
            const endpointsFiltrados = Array.isArray(endpointsData.endpoints)
                ? endpointsData.endpoints.filter(endpoint => endpoint.total >= minVuln)
                : [];
            
            endpointsData = {
                ...endpointsData,
                endpoints: endpointsFiltrados,
                mensagem: endpointsFiltrados.length === 0 
                    ? `Nenhum endpoint encontrado com pelo menos ${minVuln} vulnerabilidades.`
                    : endpointsData.mensagem
            };
        }
        
        // Renderizar a página com os dados
        res.render("vulnerabilidades-por-endpoint", {
            title: "Vulnerabilidades por Endpoint - Central de Segurança",
            activePage: "vulnerabilidades",
            endpointsData: endpointsData,
            endpoints: endpointsData.endpoints, // Adicionar endpoints diretamente para compatibilidade com a view
            filtros: filtros,
            erro: null
        });
    } catch (error) {
        console.error("Erro ao buscar vulnerabilidades por endpoint:", error);
        
        // Em caso de erro, renderizar a página com mensagem de erro
        res.render("vulnerabilidades-por-endpoint", {
            title: "Vulnerabilidades por Endpoint - Central de Segurança",
            activePage: "vulnerabilidades",
            endpointsData: {
                endpoints: [],
                total: 0,
                mensagem: "Ocorreu um erro ao buscar os dados."
            },
            endpoints: [], // Adicionar endpoints diretamente para compatibilidade com a view
            filtros: filtros,
            erro: `Erro ao buscar vulnerabilidades por endpoint: ${error.message}`
        });
    }
}

/**
 * Renderiza a página de notas de vulnerabilidades
 */
async function getNotasVulnerabilidades(req, res) {
    const filtros = req.query;
    
    try {
        // Buscar notas de vulnerabilidades
        const notasData = await analyticsAPI.getNotasVulnerabilidadesFiltradas(filtros);
        
        // Renderizar a página com os dados
        res.render("vulnerabilidades-notas", {
            title: "Notas de Vulnerabilidades - Central de Segurança",
            activePage: "vulnerabilidades",
            notasData: notasData || { notas: [], total: 0 },
            notas: (notasData && notasData.notas) || [], // Adicionar notas diretamente para compatibilidade com a view
            filtros: filtros,
            erro: null
        });
    } catch (error) {
        console.error("Erro ao buscar notas de vulnerabilidades:", error);
        
        // Em caso de erro, renderizar a página com mensagem de erro
        res.render("vulnerabilidades-notas", {
            title: "Notas de Vulnerabilidades - Central de Segurança",
            activePage: "vulnerabilidades",
            notasData: { notas: [], total: 0 },
            notas: [], // Adicionar notas diretamente para compatibilidade com a view
            filtros: filtros,
            erro: `Erro ao buscar notas de vulnerabilidades: ${error.message}`
        });
    }
}

module.exports = {
    getVulnerabilidadesPorHost,
    getVulnerabilidadesPorEndpoint,
    getNotasVulnerabilidades
};
