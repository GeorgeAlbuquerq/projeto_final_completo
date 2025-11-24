const defectDojoAPI = require("../../config/defectdojo");

/**
 * Renderiza a página de vulnerabilidades por host com extração direta e paginação
 */
async function getVulnerabilidadesPorHost(req, res) {
    const filtros = req.query;
    const page = parseInt(filtros.page) || 1;
    const pageSize = 25; // Número de hosts por página

    try {
        console.log("[Direct Controller] Iniciando extração de vulnerabilidades por host com filtros:", filtros);

        // Indicador de carregamento (pode ser removido se a lógica for rápida)
        // res.locals.loading = true; 

        // 1. Obter todos os endpoints disponíveis e criar mapas
        console.log("[Direct Controller] Buscando endpoints da API");
        const endpointsParams = {
            limit: 2000, // Aumentar limite se necessário
            offset: 0
        };
        const endpointsData = await defectDojoAPI.getEndpoints(endpointsParams);
        const endpoints = endpointsData.results || [];
        console.log(`[Direct Controller] Encontrados ${endpoints.length} endpoints no total`);

        const hostsMap = new Map();
        const endpointIdToHostMap = new Map(); // Mapa para relacionar ID de endpoint ao host

        endpoints.forEach(endpoint => {
            if (!endpoint.host || !endpoint.id) return;

            const host = endpoint.host.trim();
            const endpointId = endpoint.id;
            const endpointUrl = `${endpoint.protocol || 'http'}://${endpoint.host}${endpoint.port ? ':' + endpoint.port : ''}${endpoint.path || ''}`;
            const tags = endpoint.tags || []; // Capturar tags do endpoint

            // Mapear ID do endpoint para o host
            endpointIdToHostMap.set(endpointId, host);

            // Criar ou atualizar entrada do host
            if (!hostsMap.has(host)) {
                hostsMap.set(host, {
                    host: host,
                    endpoints: new Set(),
                    tags: new Set(), // Adicionar conjunto de tags para o host
                    vulnerabilidades: [],
                    porSeveridade: {
                        Critical: 0,
                        High: 0,
                        Medium: 0,
                        Low: 0,
                        Info: 0
                    }
                });
            }
            const hostData = hostsMap.get(host);
            hostData.endpoints.add(endpointUrl); // Adiciona a URL completa ao Set
            
            // Adicionar tags do endpoint às tags do host
            if (tags && Array.isArray(tags)) {
                tags.forEach(tag => {
                    if (tag && typeof tag === 'string') {
                        hostData.tags.add(tag.trim());
                    } else if (tag && tag.name) {
                        hostData.tags.add(tag.name.trim());
                    }
                });
            }
        });
        console.log(`[Direct Controller] Extraídos ${hostsMap.size} hosts únicos e mapeados ${endpointIdToHostMap.size} IDs de endpoint`);

        // 2. Buscar vulnerabilidades ativas
        console.log("[Direct Controller] Buscando vulnerabilidades ativas");
        const vulnParams = {
            limit: 2000, // Aumentar limite se necessário
            offset: 0,
            ordering: "-date",
            active: true,
            is_mitigated: false,
            risk_accepted: false
        };
        const vulnerabilidadesData = await defectDojoAPI.getVulnerabilidades(vulnParams);
        const vulnerabilidades = vulnerabilidadesData.results || [];
        console.log(`[Direct Controller] Encontradas ${vulnerabilidades.length} vulnerabilidades ativas no total`);

        // 3. Associar vulnerabilidades aos hosts usando o mapa de endpoints (sem chamadas extras)
        console.log("[Direct Controller] Associando vulnerabilidades aos hosts...");
        vulnerabilidades.forEach(vuln => {
            if (vuln.endpoints && Array.isArray(vuln.endpoints) && vuln.endpoints.length > 0) {
                vuln.endpoints.forEach(endpointRef => {
                    let endpointId;
                    // Extrair ID do endpoint da referência (pode ser URL, número ou objeto)
                    if (typeof endpointRef === 'string') {
                        const parts = endpointRef.split('/');
                        endpointId = parseInt(parts[parts.length - 2]); // O ID geralmente está antes da barra final
                    } else if (typeof endpointRef === 'number') {
                        endpointId = endpointRef;
                    } else if (endpointRef && endpointRef.id) {
                        endpointId = endpointRef.id;
                    } else {
                        // console.log(`[Direct Controller] Endpoint em formato desconhecido ou sem ID:`, endpointRef);
                        return; // Pula se não conseguir ID
                    }

                    if (!isNaN(endpointId) && endpointIdToHostMap.has(endpointId)) {
                        const host = endpointIdToHostMap.get(endpointId);
                        const hostData = hostsMap.get(host);

                        if (hostData && !hostData.vulnerabilidades.some(v => v.id === vuln.id)) {
                            let product = "Desconhecido";
                            if (vuln.test && vuln.test.engagement && vuln.test.engagement.product) {
                                product = vuln.test.engagement.product.name;
                            }
                            const vulnProcessada = { ...vuln, product: product };
                            hostData.vulnerabilidades.push(vulnProcessada);
                            if (vuln.severity) {
                                hostData.porSeveridade[vuln.severity] = (hostData.porSeveridade[vuln.severity] || 0) + 1;
                            }
                        }
                    } else {
                       // console.log(`[Direct Controller] ID ${endpointId} não encontrado no mapa de endpoints.`);
                    }
                });
            }
        });
        console.log("[Direct Controller] Associação concluída.");

        // 4. Converter Map para Array e filtrar hosts SEM vulnerabilidades associadas
        let hostsArray = Array.from(hostsMap.values())
            .filter(host => host.vulnerabilidades.length > 0) // <<-- Este filtro é crucial
            .map(host => ({
                ...host,
                endpoints: Array.from(host.endpoints),
                tags: Array.from(host.tags), // Converter Set de tags para Array
                total: host.vulnerabilidades.length
            }));
        console.log(`[Direct Controller] Hosts com vulnerabilidades associadas: ${hostsArray.length}`);

        // 5. Aplicar filtros adicionais (busca, min_vuln)
        if (filtros && filtros.search && filtros.search.trim() !== "") {
            const searchTerm = filtros.search.trim().toLowerCase();
            console.log(`[Direct Controller] Aplicando filtro de busca por host: ${searchTerm}`);
            hostsArray = hostsArray.filter(host => host.host.toLowerCase().includes(searchTerm));
            console.log(`[Direct Controller] Após filtro de busca: ${hostsArray.length} hosts`);
        }
        if (filtros && filtros.min_vuln && !isNaN(parseInt(filtros.min_vuln))) {
            const minVuln = parseInt(filtros.min_vuln);
            console.log(`[Direct Controller] Aplicando filtro de mínimo de ${minVuln} vulnerabilidades`);
            hostsArray = hostsArray.filter(host => host.total >= minVuln);
            console.log(`[Direct Controller] Após filtro de mínimo: ${hostsArray.length} hosts`);
        }

        // 6. Ordenar hosts
        hostsArray.sort((a, b) => b.total - a.total);

        // 7. Calcular paginação
        const totalHosts = hostsArray.length;
        const totalPages = Math.ceil(totalHosts / pageSize);
        const currentPage = Math.min(Math.max(1, page), totalPages || 1);
        const startIndex = (currentPage - 1) * pageSize;
        const endIndex = Math.min(startIndex + pageSize, totalHosts);
        const hostsLimitados = hostsArray.slice(startIndex, endIndex);
        console.log(`[Direct Controller] Renderizando página ${currentPage}/${totalPages} com ${hostsLimitados.length} hosts (${startIndex + 1}-${endIndex} de ${totalHosts})`);

        // 8. Renderizar a página
        res.render("direct/vulnerabilidades-por-host-direct", {
            title: "Vulnerabilidades por Host - Central de Segurança",
            activePage: "vulnerabilidades",
            hosts: hostsLimitados,
            total: totalHosts,
            page: currentPage,
            totalPages: totalPages,
            pageSize: pageSize,
            mensagem: totalHosts > 0
                ? `Exibindo ${startIndex + 1}-${endIndex} de ${totalHosts} hosts com vulnerabilidades.`
                : "Nenhum host com vulnerabilidades encontrado.",
            filtros: filtros,
            erro: null,
            user: req.user,
            loading: false // Remover indicador de carregamento
        });

    } catch (error) {
        console.error("[Direct Controller] Erro ao extrair vulnerabilidades por host:", error);
        try {
            res.render("direct/vulnerabilidades-por-host-direct", {
                title: "Vulnerabilidades por Host - Central de Segurança",
                activePage: "vulnerabilidades",
                hosts: [],
                total: 0,
                page: 1,
                totalPages: 0,
                pageSize: pageSize,
                mensagem: "Não foi possível carregar os dados da API do DefectDojo.",
                filtros: filtros,
                erro: `Erro ao extrair vulnerabilidades por host: ${error.message}`,
                user: req.user,
                loading: false
            });
        } catch (renderError) {
            console.error("[Direct Controller] Erro ao renderizar página de erro:", renderError);
            res.status(500).send("Erro interno do servidor");
        }
    }
}

/**
 * Renderiza a página de vulnerabilidades por endpoint com extração direta e paginação
 */
async function getVulnerabilidadesPorEndpoint(req, res) {
    const filtros = req.query;
    const page = parseInt(filtros.page) || 1;
    const pageSize = 25; // Número de endpoints por página

    try {
        console.log("[Direct Controller] Iniciando extração de vulnerabilidades por endpoint com filtros:", filtros);

        // 1. Obter todos os endpoints disponíveis e criar mapa
        console.log("[Direct Controller] Buscando endpoints da API");
        const endpointsParams = {
            limit: 2000, // Aumentar limite se necessário
            offset: 0
        };
        const endpointsData = await defectDojoAPI.getEndpoints(endpointsParams);
        const allEndpoints = endpointsData.results || [];
        console.log(`[Direct Controller] Encontrados ${allEndpoints.length} endpoints no total`);

        const endpointsMap = new Map();
        allEndpoints.forEach(endpoint => {
            if (!endpoint.host || !endpoint.id) return;
            const endpointUrl = `${endpoint.protocol || 'http'}://${endpoint.host}${endpoint.port ? ':' + endpoint.port : ''}${endpoint.path || ''}`;
            endpointsMap.set(endpoint.id, {
                id: endpoint.id,
                url: endpointUrl,
                protocol: endpoint.protocol || 'http',
                host: endpoint.host || '',
                port: endpoint.port || '',
                path: endpoint.path || '',
                vulnerabilidades: [],
                porSeveridade: {
                    Critical: 0,
                    High: 0,
                    Medium: 0,
                    Low: 0,
                    Info: 0
                }
            });
        });
        console.log(`[Direct Controller] Mapeados ${endpointsMap.size} endpoints`);

        // 2. Buscar vulnerabilidades ativas
        console.log("[Direct Controller] Buscando vulnerabilidades ativas");
        const vulnParams = {
            limit: 2000, // Aumentar limite se necessário
            offset: 0,
            ordering: "-date",
            active: true,
            is_mitigated: false,
            risk_accepted: false
        };
        const vulnerabilidadesData = await defectDojoAPI.getVulnerabilidades(vulnParams);
        const vulnerabilidades = vulnerabilidadesData.results || [];
        console.log(`[Direct Controller] Encontradas ${vulnerabilidades.length} vulnerabilidades ativas no total`);

        // 3. Associar vulnerabilidades aos endpoints usando o mapa (sem chamadas extras)
        console.log("[Direct Controller] Associando vulnerabilidades aos endpoints...");
        vulnerabilidades.forEach(vuln => {
            if (vuln.endpoints && Array.isArray(vuln.endpoints) && vuln.endpoints.length > 0) {
                vuln.endpoints.forEach(endpointRef => {
                    let endpointId;
                    if (typeof endpointRef === 'string') {
                        const parts = endpointRef.split('/');
                        endpointId = parseInt(parts[parts.length - 2]);
                    } else if (typeof endpointRef === 'number') {
                        endpointId = endpointRef;
                    } else if (endpointRef && endpointRef.id) {
                        endpointId = endpointRef.id;
                    } else {
                        return;
                    }

                    if (!isNaN(endpointId) && endpointsMap.has(endpointId)) {
                        const endpointData = endpointsMap.get(endpointId);
                        if (!endpointData.vulnerabilidades.some(v => v.id === vuln.id)) {
                             let product = "Desconhecido";
                            if (vuln.test && vuln.test.engagement && vuln.test.engagement.product) {
                                product = vuln.test.engagement.product.name;
                            }
                            const vulnProcessada = { ...vuln, product: product };
                            endpointData.vulnerabilidades.push(vulnProcessada);
                            if (vuln.severity) {
                                endpointData.porSeveridade[vuln.severity] = (endpointData.porSeveridade[vuln.severity] || 0) + 1;
                            }
                        }
                    }
                });
            }
        });
        console.log("[Direct Controller] Associação concluída.");

        // 4. Converter Map para Array e filtrar endpoints SEM vulnerabilidades
        let endpointsArray = Array.from(endpointsMap.values())
            .filter(endpoint => endpoint.vulnerabilidades.length > 0)
            .map(endpoint => ({
                ...endpoint,
                total: endpoint.vulnerabilidades.length
            }));
        console.log(`[Direct Controller] Endpoints com vulnerabilidades associadas: ${endpointsArray.length}`);

        // 5. Aplicar filtros adicionais (busca por URL/Host/Path, min_vuln)
        if (filtros && filtros.search && filtros.search.trim() !== "") {
            const searchTerm = filtros.search.trim().toLowerCase();
            console.log(`[Direct Controller] Aplicando filtro de busca por URL/Host/Path: ${searchTerm}`);
            endpointsArray = endpointsArray.filter(ep => 
                ep.url.toLowerCase().includes(searchTerm) || 
                ep.host.toLowerCase().includes(searchTerm) || 
                ep.path.toLowerCase().includes(searchTerm)
            );
            console.log(`[Direct Controller] Após filtro de busca: ${endpointsArray.length} endpoints`);
        }
         if (filtros && filtros.min_vuln && !isNaN(parseInt(filtros.min_vuln))) {
            const minVuln = parseInt(filtros.min_vuln);
            console.log(`[Direct Controller] Aplicando filtro de mínimo de ${minVuln} vulnerabilidades`);
            endpointsArray = endpointsArray.filter(ep => ep.total >= minVuln);
            console.log(`[Direct Controller] Após filtro de mínimo: ${endpointsArray.length} endpoints`);
        }

        // 6. Ordenar endpoints
        endpointsArray.sort((a, b) => b.total - a.total);

        // 7. Calcular paginação
        const totalEndpoints = endpointsArray.length;
        const totalPages = Math.ceil(totalEndpoints / pageSize);
        const currentPage = Math.min(Math.max(1, page), totalPages || 1);
        const startIndex = (currentPage - 1) * pageSize;
        const endIndex = Math.min(startIndex + pageSize, totalEndpoints);
        const endpointsLimitados = endpointsArray.slice(startIndex, endIndex);
        console.log(`[Direct Controller] Renderizando página ${currentPage}/${totalPages} com ${endpointsLimitados.length} endpoints (${startIndex + 1}-${endIndex} de ${totalEndpoints})`);

        // 8. Renderizar a página
        res.render("direct/vulnerabilidades-por-endpoint-direct", {
            title: "Vulnerabilidades por Endpoint - Central de Segurança",
            activePage: "vulnerabilidades",
            endpoints: endpointsLimitados,
            total: totalEndpoints,
            page: currentPage,
            totalPages: totalPages,
            pageSize: pageSize,
            mensagem: totalEndpoints > 0
                ? `Exibindo ${startIndex + 1}-${endIndex} de ${totalEndpoints} endpoints com vulnerabilidades.`
                : "Nenhum endpoint com vulnerabilidades encontrado.",
            filtros: filtros,
            erro: null,
            user: req.user,
            loading: false
        });

    } catch (error) {
        console.error("[Direct Controller] Erro ao extrair vulnerabilidades por endpoint:", error);
        try {
            res.render("direct/vulnerabilidades-por-endpoint-direct", {
                title: "Vulnerabilidades por Endpoint - Central de Segurança",
                activePage: "vulnerabilidades",
                endpoints: [],
                total: 0,
                page: 1,
                totalPages: 0,
                pageSize: pageSize,
                mensagem: "Não foi possível carregar os dados da API do DefectDojo.",
                filtros: filtros,
                erro: `Erro ao extrair vulnerabilidades por endpoint: ${error.message}`,
                user: req.user,
                loading: false
            });
        } catch (renderError) {
            console.error("[Direct Controller] Erro ao renderizar página de erro:", renderError);
            res.status(500).send("Erro interno do servidor");
        }
    }
}

module.exports = {
    getVulnerabilidadesPorHost,
    getVulnerabilidadesPorEndpoint
};

