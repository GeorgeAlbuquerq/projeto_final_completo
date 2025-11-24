/**
 * Controlador para a página de Relatórios
 * Implementação completa com todos os recursos da API DefectDojo
 */
const defectDojoAPI = require("../config/defectdojo");
const analyticsAPI = require("../config/defectdojo-analytics");

/**
 * Renderiza a página principal de seleção de relatórios.
 */
function getRelatoriosIndex(req, res) {
    res.render("relatorios", {
        title: "Gerador de Relatórios - Central de Segurança",
        activePage: "relatorios",
        user: req.user,
        erro: null
    });
}

// --- Relatório: Vulnerabilidades por Produto --- 

/**
 * Renderiza o formulário para gerar relatório de vulnerabilidades por produto.
 * Busca a lista de produtos para preencher o dropdown.
 */
async function getVulnProdutoForm(req, res) {
    try {
        // Buscar todos os produtos com paginação completa
        let allProducts = [];
        let offset = 0;
        const limit = 100;
        let hasMore = true;
        
        while (hasMore) {
            const produtosData = await defectDojoAPI.getProducts({ 
                limit: limit, 
                offset: offset,
                name__contains: req.query.search || '' // Suporte para busca por nome
            });
            
            const produtos = produtosData.results || [];
            allProducts = [...allProducts, ...produtos];
            
            console.log(`Obtidos ${produtos.length} produtos (offset ${offset}). Total acumulado: ${allProducts.length}`);
            
            // Verificar se há mais resultados
            offset += limit;
            if (produtos.length < limit || offset >= produtosData.count) {
                hasMore = false;
            }
        }
        
        // Ordenar produtos por nome para melhor usabilidade
        allProducts.sort((a, b) => a.name.localeCompare(b.name));
        
        res.render("relatorio-vuln-produto-form", {
            title: "Relatório: Vulnerabilidades por Produto - Central de Segurança",
            activePage: "relatorios",
            user: req.user,
            produtos: allProducts,
            params: req.query, // Manter filtros se vierem da URL (ex: erro anterior)
            erro: null,
            errorMessage: req.flash("error")[0]
        });
    } catch (error) {
        console.error("Erro ao buscar produtos para formulário de relatório:", error);
        req.flash("error", "Erro ao carregar lista de produtos do DefectDojo: " + error.message);
        res.redirect("/relatorios"); // Redireciona para a página principal de relatórios
    }
}

/**
 * Processa o formulário e gera o relatório de vulnerabilidades por produto.
 */
async function postVulnProduto(req, res) {
    const params = req.body;
    const productId = params.productId;
    let produtoNome = "ID " + productId; // Nome padrão

    try {
        // Buscar nome do produto para exibição
        try {
            const produtoDetalhe = await defectDojoAPI.getProductDetalhes(productId);
            produtoNome = produtoDetalhe.name;
        } catch (prodError) {
            console.warn(`Não foi possível buscar detalhes do produto ${productId}:`, prodError.message);
        }

        // 1. Montar filtros para a API DefectDojo
        const filtrosApi = {
            limit: 10000, // Buscar todos para o relatório
            offset: 0,
            test__engagement__product: productId // Filtro principal
        };
        
        // Adicionar filtros opcionais
        if (params.severity) filtrosApi.severity = params.severity;
        if (params.dataInicio) filtrosApi.date__gte = params.dataInicio; 
        if (params.dataFim) filtrosApi.date__lte = params.dataFim;     
        
        // Processar filtros de status
        if (params.status) {
            const statusParams = new URLSearchParams(params.status);
            statusParams.forEach((value, key) => {
                filtrosApi[key] = value === "true" ? true : value === "false" ? false : value;
            });
        }

        // 2. Buscar dados do DefectDojo (Vulnerabilidades) com paginação completa
        console.log("Buscando vulnerabilidades para relatório de produto com filtros:", filtrosApi);
        
        let allVulnerabilities = [];
        let offset = 0;
        const limit = 1000;
        let hasMore = true;
        
        while (hasMore) {
            const currentParams = { ...filtrosApi, offset: offset, limit: limit };
            const data = await defectDojoAPI.getVulnerabilidades(currentParams);
            
            const vulnerabilidades = data.results || [];
            allVulnerabilities = [...allVulnerabilities, ...vulnerabilidades];
            
            console.log(`Obtidas ${vulnerabilidades.length} vulnerabilidades (offset ${offset}). Total acumulado: ${allVulnerabilities.length}`);
            
            // Verificar se há mais resultados
            offset += limit;
            if (vulnerabilidades.length < limit || offset >= data.count) {
                hasMore = false;
            }
        }
        
        const vulnerabilidades = allVulnerabilities;
        const totalVulnerabilidades = vulnerabilidades.length;
        
        console.log(`Encontradas ${vulnerabilidades.length} vulnerabilidades para o produto ${productId}.`);

        // 3. Calcular estatísticas adicionais
        const estatisticas = {
            porSeveridade: { Critical: 0, High: 0, Medium: 0, Low: 0, Info: 0 },
            porStatus: { Aberta: 0, Mitigada: 0, Aceita: 0, Fechada: 0 },
            porTipo: {}
        };
        
        vulnerabilidades.forEach(vuln => {
            // Contar por severidade
            if (vuln.severity) {
                estatisticas.porSeveridade[vuln.severity] = (estatisticas.porSeveridade[vuln.severity] || 0) + 1;
            }
            
            // Contar por status
            if (vuln.active && !vuln.is_mitigated && !vuln.risk_accepted) {
                estatisticas.porStatus.Aberta++;
            } else if (vuln.is_mitigated) {
                estatisticas.porStatus.Mitigada++;
            } else if (vuln.risk_accepted) {
                estatisticas.porStatus.Aceita++;
            } else if (!vuln.active) {
                estatisticas.porStatus.Fechada++;
            }
            
            // Contar por tipo (baseado no título)
            const tipo = vuln.title.split(':')[0] || 'Outro';
            estatisticas.porTipo[tipo] = (estatisticas.porTipo[tipo] || 0) + 1;
        });

        // 4. Renderizar a página de resultados
        res.render("relatorio-vuln-produto-resultado", {
            title: `Resultado: Vulnerabilidades - ${produtoNome}`,
            activePage: "relatorios",
            user: req.user,
            filtrosAplicados: params,
            produtoNome: produtoNome,
            vulnerabilidades: vulnerabilidades,
            totalVulnerabilidades: totalVulnerabilidades,
            estatisticas: estatisticas,
            erro: null
        });

    } catch (error) {
        console.error("Erro ao gerar relatório de vulnerabilidades por produto:", error);
        req.flash("error", `Erro ao gerar relatório: ${error.message}`);
        // Redirecionar de volta para o formulário com os parâmetros para preenchimento
        const queryParams = new URLSearchParams(params).toString();
        res.redirect(`/relatorios/vulnerabilidades-produto?${queryParams}`);
    }
}

// --- Relatório: Resumo de Engajamento --- 

/**
 * Renderiza o formulário para gerar resumo de engajamento.
 * Busca a lista de engajamentos ativos.
 */
async function getResumoEngajamentoForm(req, res) {
    try {
        // Buscar todos os engajamentos com paginação completa
        let allEngagements = [];
        let offset = 0;
        const limit = 100;
        let hasMore = true;
        
        const baseParams = { 
            limit: limit, 
            offset: offset,
            active: req.query.showInactive ? undefined : true,
            name__contains: req.query.search || '' // Suporte para busca por nome
        };
        
        while (hasMore) {
            const currentParams = { ...baseParams, offset: offset };
            const engagementsData = await defectDojoAPI.getEngagements(currentParams);
            
            const engagements = engagementsData.results || [];
            allEngagements = [...allEngagements, ...engagements];
            
            console.log(`Obtidos ${engagements.length} engajamentos (offset ${offset}). Total acumulado: ${allEngagements.length}`);
            
            // Verificar se há mais resultados
            offset += limit;
            if (engagements.length < limit || offset >= engagementsData.count) {
                hasMore = false;
            }
        }
        
        // Buscar detalhes dos produtos para cada engajamento
        for (const engagement of allEngagements) {
            if (engagement.product) {
                try {
                    const productDetails = await defectDojoAPI.getProductDetalhes(engagement.product);
                    engagement.productName = productDetails.name;
                } catch (error) {
                    console.warn(`Não foi possível buscar detalhes do produto ${engagement.product}:`, error.message);
                    engagement.productName = `ID ${engagement.product}`;
                }
            }
        }
        
        // Ordenar engajamentos por nome para melhor usabilidade
        allEngagements.sort((a, b) => a.name.localeCompare(b.name));
        
        res.render("relatorio-resumo-engajamento-form", {
            title: "Relatório: Resumo de Engajamento - Central de Segurança",
            activePage: "relatorios",
            user: req.user,
            engagements: allEngagements,
            params: req.query,
            erro: null,
            errorMessage: req.flash("error")[0]
        });
    } catch (error) {
        console.error("Erro ao buscar engajamentos para formulário de relatório:", error);
        req.flash("error", "Erro ao carregar lista de engajamentos do DefectDojo: " + error.message);
        res.redirect("/relatorios");
    }
}

/**
 * Processa o formulário e gera o resumo de engajamento.
 */
async function postResumoEngajamento(req, res) {
    const params = req.body;
    const engagementId = params.engagementId;
    let engagementDetails = null;

    try {
        // Buscar detalhes do engajamento selecionado
        try {
             engagementDetails = await defectDojoAPI.getEngagementDetalhes(engagementId);
             
             // Buscar detalhes do produto associado
             if (engagementDetails.product) {
                 const productDetails = await defectDojoAPI.getProductDetalhes(engagementDetails.product);
                 engagementDetails.productName = productDetails.name;
             }
        } catch (engError) {
             console.warn(`Não foi possível buscar detalhes do engajamento ${engagementId}:`, engError.message);
             throw new Error("Engajamento selecionado não encontrado.");
        }

        // 1. Montar filtros para buscar vulnerabilidades DO engajamento
        const filtrosApi = {
            limit: 1000,
            offset: 0,
            test__engagement: engagementId 
        };

        // 2. Buscar dados do DefectDojo (Vulnerabilidades) com paginação completa
        console.log("Buscando vulnerabilidades para resumo de engajamento com filtros:", filtrosApi);
        
        let allVulnerabilities = [];
        let offset = 0;
        const limit = 1000;
        let hasMore = true;
        
        while (hasMore) {
            const currentParams = { ...filtrosApi, offset: offset, limit: limit };
            const data = await defectDojoAPI.getVulnerabilidades(currentParams);
            
            const vulnerabilidades = data.results || [];
            allVulnerabilities = [...allVulnerabilities, ...vulnerabilidades];
            
            console.log(`Obtidas ${vulnerabilidades.length} vulnerabilidades (offset ${offset}). Total acumulado: ${allVulnerabilities.length}`);
            
            // Verificar se há mais resultados
            offset += limit;
            if (vulnerabilidades.length < limit || offset >= data.count) {
                hasMore = false;
            }
        }
        
        const vulnerabilidades = allVulnerabilities;
        const totalVulnerabilidades = vulnerabilidades.length;
        
        console.log(`Encontradas ${totalVulnerabilidades} vulnerabilidades para o engajamento ${engagementId}.`);

        // 3. Calcular Resumo
        let porSeveridade = { Critical: 0, High: 0, Medium: 0, Low: 0, Info: 0 };
        let porStatus = { Aberta: 0, Mitigada: 0, Aceita: 0, Fechada: 0 };
        let porTipo = {};
        let porTeste = {};

        vulnerabilidades.forEach(f => {
            // Contar por severidade
            if (f.severity) {
                porSeveridade[f.severity] = (porSeveridade[f.severity] || 0) + 1;
            }
            
            // Contar por status
            if (f.active && !f.is_mitigated && !f.risk_accepted) {
                porStatus.Aberta++;
            } else if (f.is_mitigated) {
                porStatus.Mitigada++;
            } else if (f.risk_accepted) {
                porStatus.Aceita++;
            } else if (!f.active) {
                porStatus.Fechada++;
            }
            
            // Contar por tipo (baseado no título)
            const tipo = f.title.split(':')[0] || 'Outro';
            porTipo[tipo] = (porTipo[tipo] || 0) + 1;
            
            // Contar por teste
            if (f.test) {
                const testeId = f.test;
                porTeste[testeId] = (porTeste[testeId] || 0) + 1;
            }
        });

        // Buscar detalhes dos testes
        const testesDetalhes = {};
        for (const testeId in porTeste) {
            try {
                const testeDetalhe = await defectDojoAPI.getTestDetalhes(testeId);
                testesDetalhes[testeId] = {
                    id: testeId,
                    nome: testeDetalhe.title || `Teste ${testeId}`,
                    tipo: testeDetalhe.test_type_name || 'N/A',
                    data: testeDetalhe.target_start || 'N/A',
                    count: porTeste[testeId]
                };
            } catch (error) {
                console.warn(`Não foi possível buscar detalhes do teste ${testeId}:`, error.message);
                testesDetalhes[testeId] = {
                    id: testeId,
                    nome: `Teste ${testeId}`,
                    tipo: 'N/A',
                    data: 'N/A',
                    count: porTeste[testeId]
                };
            }
        }

        const resumo = {
            total: totalVulnerabilidades,
            porSeveridade: porSeveridade,
            porStatus: porStatus,
            porTipo: porTipo,
            testes: Object.values(testesDetalhes)
        };

        // 4. Renderizar a página de resultados
        res.render("relatorio-resumo-engajamento-resultado", {
            title: `Resultado: Resumo - ${engagementDetails.name}`,
            activePage: "relatorios",
            user: req.user,
            engagement: engagementDetails,
            resumo: resumo,
            vulnerabilidades: vulnerabilidades,
            erro: null
        });

    } catch (error) {
        console.error("Erro ao gerar resumo de engajamento:", error);
        req.flash("error", `Erro ao gerar resumo: ${error.message}`);
        const queryParams = new URLSearchParams(params).toString();
        res.redirect(`/relatorios/resumo-engajamento?${queryParams}`);
    }
}

// --- Relatório: Vulnerabilidades Abertas por Severidade --- 

/**
 * Renderiza o formulário/página para gerar relatório de vulnerabilidades abertas por severidade.
 */
function getAbertasSeveridadeForm(req, res) {
    res.render("relatorio-abertas-severidade-form", {
        title: "Relatório: Vulnerabilidades Abertas por Severidade - Central de Segurança",
        activePage: "relatorios",
        user: req.user,
        erro: null,
        errorMessage: req.flash("error")[0]
    });
}

/**
 * Processa e gera o relatório de vulnerabilidades abertas por severidade.
 */
async function postAbertasSeveridade(req, res) {
    try {
        // 1. Montar filtros para buscar vulnerabilidades ABERTAS
        const filtrosApi = {
            limit: 1000,
            offset: 0,
            active: true,
            is_mitigated: false,
            risk_accepted: false,
            duplicate: false, // Excluir duplicadas
            false_p: false,   // Excluir falsos positivos
            out_of_scope: false // Excluir fora de escopo
        };
        
        // Adicionar filtros opcionais do formulário
        if (req.body.dataInicio) filtrosApi.date__gte = req.body.dataInicio;
        if (req.body.dataFim) filtrosApi.date__lte = req.body.dataFim;
        if (req.body.produto) filtrosApi.test__engagement__product = req.body.produto;

        // 2. Buscar dados do DefectDojo (Vulnerabilidades) com paginação completa
        console.log("Buscando vulnerabilidades abertas para relatório por severidade:", filtrosApi);
        
        let allVulnerabilities = [];
        let offset = 0;
        const limit = 1000;
        let hasMore = true;
        
        while (hasMore) {
            const currentParams = { ...filtrosApi, offset: offset, limit: limit };
            const data = await defectDojoAPI.getVulnerabilidades(currentParams);
            
            const vulnerabilidades = data.results || [];
            allVulnerabilities = [...allVulnerabilities, ...vulnerabilidades];
            
            console.log(`Obtidas ${vulnerabilidades.length} vulnerabilidades (offset ${offset}). Total acumulado: ${allVulnerabilities.length}`);
            
            // Verificar se há mais resultados
            offset += limit;
            if (vulnerabilidades.length < limit || offset >= data.count) {
                hasMore = false;
            }
        }
        
        const vulnerabilidades = allVulnerabilities;
        const totalVulnerabilidades = vulnerabilidades.length;
        
        console.log(`Encontradas ${totalVulnerabilidades} vulnerabilidades abertas.`);

        // 3. Calcular Resumo por Severidade
        let porSeveridade = { Critical: 0, High: 0, Medium: 0, Low: 0, Info: 0 };
        let porProduto = {};
        let porTipo = {};
        
        vulnerabilidades.forEach(f => {
            // Contar por severidade
            if (f.severity) {
                porSeveridade[f.severity] = (porSeveridade[f.severity] || 0) + 1;
            }
            
            // Contar por produto
            if (f.test?.engagement?.product) {
                const produtoId = f.test.engagement.product.id;
                const produtoNome = f.test.engagement.product.name || `Produto ${produtoId}`;
                
                if (!porProduto[produtoId]) {
                    porProduto[produtoId] = {
                        id: produtoId,
                        nome: produtoNome,
                        count: 0,
                        porSeveridade: { Critical: 0, High: 0, Medium: 0, Low: 0, Info: 0 }
                    };
                }
                
                porProduto[produtoId].count++;
                
                // Contar por severidade dentro do produto
                if (f.severity) {
                    porProduto[produtoId].porSeveridade[f.severity]++;
                }
            }
            
            // Contar por tipo (baseado no título)
            const tipo = f.title.split(':')[0] || 'Outro';
            porTipo[tipo] = (porTipo[tipo] || 0) + 1;
        });

        const resumo = {
            total: totalVulnerabilidades,
            porSeveridade: porSeveridade,
            porProduto: Object.values(porProduto),
            porTipo: porTipo
        };

        // 4. Renderizar a página de resultados
        res.render("relatorio-abertas-severidade-resultado", {
            title: "Resultado: Vulnerabilidades Abertas por Severidade",
            activePage: "relatorios",
            user: req.user,
            resumo: resumo,
            vulnerabilidades: vulnerabilidades,
            filtrosAplicados: req.body,
            erro: null
        });

    } catch (error) {
        console.error("Erro ao gerar relatório de vulnerabilidades abertas por severidade:", error);
        req.flash("error", `Erro ao gerar relatório: ${error.message}`);
        res.redirect(`/relatorios/abertas-severidade`);
    }
}

// --- Relatório: Tendências de Vulnerabilidades --- 

/**
 * Renderiza o formulário para gerar relatório de tendências de vulnerabilidades.
 */
function getTendenciasForm(req, res) {
    res.render("relatorio-tendencias-form", {
        title: "Relatório: Tendências de Vulnerabilidades - Central de Segurança",
        activePage: "relatorios",
        user: req.user,
        erro: null,
        errorMessage: req.flash("error")[0]
    });
}

/**
 * Processa e gera o relatório de tendências de vulnerabilidades.
 */
async function postTendencias(req, res) {
    try {
        // Obter parâmetros do formulário
        const params = req.body;
        const periodoMeses = parseInt(params.periodoMeses) || 12;
        
        // Montar filtros para a API
        const filtrosApi = {
            periodoMeses: periodoMeses
        };
        
        // Adicionar filtros opcionais
        if (params.produto) filtrosApi.test__engagement__product = params.produto;
        if (params.severidade) filtrosApi.severity = params.severidade;
        
        // Buscar dados para o gráfico temporal
        console.log("Gerando relatório de tendências com filtros:", filtrosApi);
        const dadosGrafico = await analyticsAPI.getGraficoTemporalVulnerabilidades(filtrosApi);
        
        // Buscar estatísticas gerais para o mesmo período
        const hoje = new Date();
        const dataInicio = new Date(hoje.getFullYear(), hoje.getMonth() - periodoMeses + 1, 1);
        const dataFim = new Date(hoje.getFullYear(), hoje.getMonth() + 1, 0);
        
        // Formatar datas para a API (YYYY-MM-DD)
        const dataInicioStr = dataInicio.toISOString().split('T')[0];
        const dataFimStr = dataFim.toISOString().split('T')[0];
        
        const estatisticasParams = {
            date__gte: dataInicioStr,
            date__lte: dataFimStr,
            ...filtrosApi
        };
        
        const estatisticas = await analyticsAPI.getEstatisticasPorSeveridade(estatisticasParams);
        
        // Renderizar a página de resultados
        res.render("relatorio-tendencias-resultado", {
            title: "Resultado: Tendências de Vulnerabilidades",
            activePage: "relatorios",
            user: req.user,
            dadosGrafico: dadosGrafico,
            estatisticas: estatisticas,
            filtrosAplicados: params,
            erro: null
        });
        
    } catch (error) {
        console.error("Erro ao gerar relatório de tendências:", error);
        req.flash("error", `Erro ao gerar relatório: ${error.message}`);
        res.redirect(`/relatorios/tendencias`);
    }
}

// --- Relatório: Detalhes de Endpoint --- 

/**
 * Renderiza o formulário para gerar relatório de detalhes de endpoint.
 */
function getEndpointForm(req, res) {
    res.render("relatorio-endpoint-form", {
        title: "Relatório: Detalhes de Endpoint - Central de Segurança",
        activePage: "relatorios",
        user: req.user,
        erro: null,
        errorMessage: req.flash("error")[0]
    });
}

/**
 * Processa e gera o relatório de detalhes de endpoint.
 */
async function postEndpoint(req, res) {
    try {
        // Obter parâmetros do formulário
        const params = req.body;
        const endpoint = params.endpoint;
        
        if (!endpoint) {
            throw new Error("Endpoint não especificado");
        }
        
        // Buscar vulnerabilidades para o endpoint
        console.log(`Gerando relatório de detalhes para endpoint: ${endpoint}`);
        const dadosEndpoint = await analyticsAPI.getVulnerabilidadesPorEndpoint(endpoint);
        
        // Renderizar a página de resultados
        res.render("relatorio-endpoint-resultado", {
            title: `Resultado: Detalhes de Endpoint - ${endpoint}`,
            activePage: "relatorios",
            user: req.user,
            dadosEndpoint: dadosEndpoint,
            filtrosAplicados: params,
            erro: null
        });
        
    } catch (error) {
        console.error("Erro ao gerar relatório de detalhes de endpoint:", error);
        req.flash("error", `Erro ao gerar relatório: ${error.message}`);
        res.redirect(`/relatorios/endpoint`);
    }
}

module.exports = {
    getRelatoriosIndex,
    getVulnProdutoForm,
    postVulnProduto,
    getResumoEngajamentoForm,
    postResumoEngajamento,
    getAbertasSeveridadeForm,
    postAbertasSeveridade,
    getTendenciasForm,
    postTendencias,
    getEndpointForm,
    postEndpoint
};


/**
 * Gera o PDF do relatório de vulnerabilidades por produto.
 */
async function getVulnProdutoPdf(req, res) {
    const params = req.query; // Usar req.query para GET
    const productId = params.productId;
    let produtoNome = "ID " + productId; // Nome padrão

    try {
        // Buscar nome do produto para exibição
        try {
            const produtoDetalhe = await defectDojoAPI.getProductDetalhes(productId);
            produtoNome = produtoDetalhe.name;
        } catch (prodError) {
            console.warn(`Não foi possível buscar detalhes do produto ${productId}:`, prodError.message);
        }

        // 1. Montar filtros para a API DefectDojo
        const filtrosApi = {
            limit: 10000, // Buscar todos para o relatório
            offset: 0,
            test__engagement__product: productId // Filtro principal
        };
        
        // Adicionar filtros opcionais
        if (params.severity) filtrosApi.severity = params.severity;
        if (params.dataInicio) filtrosApi.date__gte = params.dataInicio; 
        if (params.dataFim) filtrosApi.date__lte = params.dataFim;     
        
        // Processar filtros de status
        if (params.status) {
            const statusParams = new URLSearchParams(params.status);
            statusParams.forEach((value, key) => {
                filtrosApi[key] = value === "true" ? true : value === "false" ? false : value;
            });
        }

        // 2. Buscar dados do DefectDojo (Vulnerabilidades) com paginação completa
        console.log("Buscando vulnerabilidades para relatório de produto com filtros:", filtrosApi);
        
        let allVulnerabilities = [];
        let offset = 0;
        const limit = 1000;
        let hasMore = true;
        
        while (hasMore) {
            const currentParams = { ...filtrosApi, offset: offset, limit: limit };
            const data = await defectDojoAPI.getVulnerabilidades(currentParams);
            
            const vulnerabilidades = data.results || [];
            allVulnerabilities = [...allVulnerabilities, ...vulnerabilidades];
            
            console.log(`Obtidas ${vulnerabilidades.length} vulnerabilidades (offset ${offset}). Total acumulado: ${allVulnerabilities.length}`);
            
            // Verificar se há mais resultados
            offset += limit;
            if (vulnerabilidades.length < limit || offset >= data.count) {
                hasMore = false;
            }
        }
        
        const vulnerabilidades = allVulnerabilities;
        const totalVulnerabilidades = vulnerabilidades.length;
        
        console.log(`Encontradas ${vulnerabilidades.length} vulnerabilidades para o produto ${productId}.`);

        // 3. Calcular estatísticas adicionais
        const estatisticas = {
            porSeveridade: { Critical: 0, High: 0, Medium: 0, Low: 0, Info: 0 },
            porStatus: { Aberta: 0, Mitigada: 0, Aceita: 0, Fechada: 0 },
            porTipo: {}
        };
        
        vulnerabilidades.forEach(vuln => {
            // Contar por severidade
            if (vuln.severity) {
                estatisticas.porSeveridade[vuln.severity] = (estatisticas.porSeveridade[vuln.severity] || 0) + 1;
            }
            
            // Contar por status
            if (vuln.active && !vuln.is_mitigated && !vuln.risk_accepted) {
                estatisticas.porStatus.Aberta++;
            } else if (vuln.is_mitigated) {
                estatisticas.porStatus.Mitigada++;
            } else if (vuln.risk_accepted) {
                estatisticas.porStatus.Aceita++;
            } else if (!vuln.active) {
                estatisticas.porStatus.Fechada++;
            }
            
            // Contar por tipo (baseado no título)
            const tipo = vuln.title.split(":")[0] || "Outro";
            estatisticas.porTipo[tipo] = (estatisticas.porTipo[tipo] || 0) + 1;
        });

        // 4. Gerar PDF
        const PDFDocument = require("pdfkit");
        const doc = new PDFDocument();

        res.setHeader("Content-Type", "application/pdf");
        res.setHeader("Content-Disposition", `attachment; filename="relatorio_vulnerabilidades_${produtoNome.replace(/\s/g, "_")}.pdf"`);

        doc.pipe(res);

        doc.fontSize(20).text(`Relatório de Vulnerabilidades - ${produtoNome}`, { align: "center" });
        doc.moveDown();

        doc.fontSize(14).text("Filtros Aplicados:");
        for (const key in params) {
            if (params[key]) {
                doc.fontSize(12).text(`  ${key}: ${params[key]}`);
            }
        }
        doc.moveDown();

        doc.fontSize(14).text("Estatísticas por Severidade:");
        for (const severity in estatisticas.porSeveridade) {
            doc.fontSize(12).text(`  ${severity}: ${estatisticas.porSeveridade[severity]}`);
        }
        doc.moveDown();

        doc.fontSize(14).text("Estatísticas por Status:");
        for (const status in estatisticas.porStatus) {
            doc.fontSize(12).text(`  ${status}: ${estatisticas.porStatus[status]}`);
        }
        doc.moveDown();

        doc.fontSize(14).text("Estatísticas por Tipo:");
        for (const tipo in estatisticas.porTipo) {
            doc.fontSize(12).text(`  ${tipo}: ${estatisticas.porTipo[tipo]}`);
        }
        doc.moveDown();

        doc.fontSize(14).text(`Total de Vulnerabilidades: ${totalVulnerabilidades}`);
        doc.moveDown();

        doc.fontSize(16).text("Detalhes das Vulnerabilidades:", { underline: true });
        doc.moveDown();

        vulnerabilidades.forEach((vuln, index) => {
            doc.fontSize(12).text(`${index + 1}. ${vuln.title}`);
            doc.fontSize(10).text(`   Severidade: ${vuln.severity || 'N/A'}`);
            doc.fontSize(10).text(`   Status: ${vuln.active && !vuln.is_mitigated && !vuln.risk_accepted ? 'Aberta' : vuln.is_mitigated ? 'Mitigada' : vuln.risk_accepted ? 'Aceita' : !vuln.active ? 'Fechada' : 'N/A'}`);
            doc.fontSize(10).text(`   Data: ${vuln.date || 'N/A'}`);
            doc.fontSize(10).text(`   Descrição: ${vuln.description ? vuln.description.substring(0, 200) + '...' : 'N/A'}`); // Limita a descrição
            doc.moveDown();
        });

        doc.end();

    } catch (error) {
        console.error("Erro ao gerar PDF do relatório de vulnerabilidades por produto:", error);
        req.flash("error", `Erro ao gerar PDF: ${error.message}`);
        const queryParams = new URLSearchParams(params).toString();
        res.redirect(`/relatorios/vulnerabilidades-produto?${queryParams}`);
    }
}

module.exports = {
    getRelatoriosIndex,
    getVulnProdutoForm,
    postVulnProduto,
    getResumoEngajamentoForm,
    postResumoEngajamento,
    getAbertasSeveridadeForm,
    postAbertasSeveridade,
    getVulnProdutoPdf // Exportar a nova função
};


