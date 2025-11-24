const defectDojoAPI = require("../config/defectdojo");

// Limite máximo de registros para consultas (aumentado para capturar mais dados históricos)
const MAX_RECORDS_LIMIT = 5000;

// Timeout para operações (em milissegundos)
const OPERATION_TIMEOUT = 15000; // 15 segundos

/**
 * Executa uma função com timeout
 * @param {Function} asyncFn - Função assíncrona a ser executada
 * @param {number} timeoutMs - Tempo limite em milissegundos
 * @param {any} defaultValue - Valor padrão a ser retornado em caso de timeout
 * @returns {Promise<any>} - Resultado da função ou valor padrão em caso de timeout
 */
async function executeWithTimeout(asyncFn, timeoutMs, defaultValue) {
    let timeoutId;
    
    // Criar uma promise que rejeita após o timeout
    const timeoutPromise = new Promise((_, reject) => {
        timeoutId = setTimeout(() => {
            reject(new Error(`Operação excedeu o tempo limite de ${timeoutMs}ms`));
        }, timeoutMs);
    });
    
    try {
        // Executar a função com timeout
        const result = await Promise.race([asyncFn(), timeoutPromise]);
        clearTimeout(timeoutId);
        return result;
    } catch (error) {
        clearTimeout(timeoutId);
        console.warn(`[Dashboard Controller] Timeout ou erro: ${error.message}`);
        return defaultValue;
    }
}

/**
 * Busca dados básicos de vulnerabilidades com logs detalhados
 */
async function buscarDadosBasicos() {
    console.log("[Dashboard Controller] === INICIANDO BUSCA DE DADOS BÁSICOS ===");
    
    try {
        // 1. Buscar total geral de vulnerabilidades
        console.log("[Dashboard Controller] 1. Buscando total geral de vulnerabilidades...");
        const totalParams = { limit: 1, offset: 0 };
        const totalData = await defectDojoAPI.getVulnerabilidades(totalParams);
        const totalGeral = totalData.count || 0;
        console.log(`[Dashboard Controller] ✓ Total geral encontrado: ${totalGeral}`);
        
        // 2. Buscar contagens por severidade
        console.log("[Dashboard Controller] 2. Buscando contagens por severidade...");
        const severidades = ["Critical", "High", "Medium", "Low", "Info"];
        const contagensSeveridade = {};
        
        for (const severidade of severidades) {
            console.log(`[Dashboard Controller] 2.${severidades.indexOf(severidade) + 1}. Buscando ${severidade}...`);
            const params = { limit: 1, offset: 0, severity: severidade };
            const data = await defectDojoAPI.getVulnerabilidades(params);
            contagensSeveridade[severidade] = data.count || 0;
            console.log(`[Dashboard Controller] ✓ ${severidade}: ${contagensSeveridade[severidade]}`);
        }
        
        // 3. Buscar contagens por status
        console.log("[Dashboard Controller] 3. Buscando contagens por status...");
        const statusList = [
            { nome: "abertas", params: { active: true, is_mitigated: false, risk_accepted: false } },
            { nome: "mitigadas", params: { is_mitigated: true } },
            { nome: "aceitas", params: { risk_accepted: true } },
            { nome: "fechadas", params: { active: false } }
        ];
        
        const contagensStatus = {};
        for (const status of statusList) {
            console.log(`[Dashboard Controller] 3.${statusList.indexOf(status) + 1}. Buscando ${status.nome}...`);
            const params = { limit: 1, offset: 0, ...status.params };
            console.log(`[Dashboard Controller] Parâmetros para ${status.nome}:`, params);
            const data = await defectDojoAPI.getVulnerabilidades(params);
            contagensStatus[status.nome] = data.count || 0;
            console.log(`[Dashboard Controller] ✓ ${status.nome}: ${contagensStatus[status.nome]}`);
        }
        
        // 4. Buscar produtos
        console.log("[Dashboard Controller] 4. Buscando produtos...");
        const produtosData = await defectDojoAPI.getProducts({ limit: 100 });
        const totalProdutos = produtosData.count || 0;
        console.log(`[Dashboard Controller] ✓ Produtos encontrados: ${totalProdutos}`);
        
        // 5. Buscar engajamentos
        console.log("[Dashboard Controller] 5. Buscando engajamentos...");
        const engajamentosData = await defectDojoAPI.getEngagements({ limit: 100 });
        const totalEngajamentos = engajamentosData.count || 0;
        console.log(`[Dashboard Controller] ✓ Engajamentos encontrados: ${totalEngajamentos}`);
        
        // 6. Buscar testes
        console.log("[Dashboard Controller] 6. Buscando testes...");
        const testesData = await defectDojoAPI.getTests({ limit: 100 });
        const totalTestes = testesData.count || 0;
        console.log(`[Dashboard Controller] ✓ Testes encontrados: ${totalTestes}`);
        
        // 7. Calcular total por severidade
        const totalPorSeveridade = Object.values(contagensSeveridade).reduce((sum, count) => sum + count, 0);
        console.log(`[Dashboard Controller] 7. Total calculado por severidade: ${totalPorSeveridade}`);
        
        // 8. Verificar consistência
        console.log("[Dashboard Controller] 8. Verificando consistência dos dados...");
        console.log(`[Dashboard Controller] Total geral API: ${totalGeral}`);
        console.log(`[Dashboard Controller] Total por severidade: ${totalPorSeveridade}`);
        console.log(`[Dashboard Controller] Diferença: ${Math.abs(totalGeral - totalPorSeveridade)}`);
        
        const resultado = {
            totalGeral,
            totalPorSeveridade,
            contagensSeveridade,
            contagensStatus,
            totalProdutos,
            totalEngajamentos,
            totalTestes,
            consistente: Math.abs(totalGeral - totalPorSeveridade) <= 10 // Tolerância de 10
        };
        
        console.log("[Dashboard Controller] === DADOS BÁSICOS COLETADOS COM SUCESSO ===");
        return resultado;
        
    } catch (error) {
        console.error("[Dashboard Controller] ❌ Erro ao buscar dados básicos:", error);
        throw error;
    }
}

/**
 * Busca dados temporais para o gráfico
 */
async function buscarDadosTemporais() {
    console.log("[Dashboard Controller] === INICIANDO BUSCA DE DADOS TEMPORAIS ===");
    
    try {
        // 1. Buscar todos os engajamentos com suas datas
        console.log("[Dashboard Controller] 1. Buscando engajamentos e seus períodos...");
        const engagementsData = await defectDojoAPI.getEngagements({ limit: 100, offset: 0 });
        const engagements = engagementsData.results || [];
        
        console.log(`[Dashboard Controller] ✓ Engajamentos encontrados: ${engagements.length}`);
        
        // 2. Buscar vulnerabilidades para análise temporal
        const params = { limit: MAX_RECORDS_LIMIT, offset: 0 };
        console.log("[Dashboard Controller] 2. Buscando vulnerabilidades para análise temporal...");
        const data = await defectDojoAPI.getVulnerabilidades(params);
        const vulnerabilidades = data.results || [];
        
        console.log(`[Dashboard Controller] ✓ Vulnerabilidades obtidas para análise: ${vulnerabilidades.length}`);
        console.log(`[Dashboard Controller] ✓ Total disponível na API: ${data.count || 'N/A'}`);
        
        // Verificar se há limitação de dados
        if (data.count && vulnerabilidades.length < data.count) {
            console.log(`[Dashboard Controller] ⚠️ ATENÇÃO: Limitação de dados! Obtidas ${vulnerabilidades.length} de ${data.count} vulnerabilidades`);
            console.log(`[Dashboard Controller] ⚠️ Para análise temporal completa, considere aumentar MAX_RECORDS_LIMIT ou implementar paginação`);
        }
        
        // 3. Inicializar contadores por mês
        const dadosTemporais = {
            criticas: Array(12).fill(0),
            altas: Array(12).fill(0),
            medias: Array(12).fill(0),
            baixas: Array(12).fill(0)
        };
        
        const tiposVulnerabilidades = {};
        const detalhesCriticas = [];
        const mesesNomes = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];
        const mesesComEngajamentos = new Set();
        
        console.log("[Dashboard Controller] 3. Processando períodos dos engajamentos...");
        
        // 4. Mapear meses com engajamentos baseado nos períodos
        engagements.forEach((engagement, index) => {
            if (engagement.target_start && engagement.target_end) {
                const startDate = new Date(engagement.target_start);
                const endDate = new Date(engagement.target_end);
                
                if (!isNaN(startDate.getTime()) && !isNaN(endDate.getTime())) {
                    // Adicionar todos os meses cobertos pelo período do engajamento
                    const currentDate = new Date(startDate);
                    while (currentDate <= endDate) {
                        const mes = currentDate.getMonth();
                        mesesComEngajamentos.add(mes);
                        currentDate.setMonth(currentDate.getMonth() + 1);
                    }
                    
                    if (index < 10) { // Log dos primeiros 10 engajamentos
                        console.log(`[Dashboard Controller] Engagement ${index + 1}: ${engagement.name}, Período: ${engagement.target_start} a ${engagement.target_end}, Meses: ${startDate.getMonth()}-${endDate.getMonth()}`);
                    }
                }
            }
        });
        
        console.log(`[Dashboard Controller] ✓ Meses com engajamentos: ${Array.from(mesesComEngajamentos).map(m => mesesNomes[m]).join(', ')}`);
        
        // 5. Processar vulnerabilidades e associar aos engajamentos corretos
        console.log("[Dashboard Controller] 4. Processando vulnerabilidades por engajamento...");
        
        // Contadores para debug
        const contadoresPorMesESeveridade = {};
        for (let mes = 0; mes < 12; mes++) {
            contadoresPorMesESeveridade[mes] = { Critical: 0, High: 0, Medium: 0, Low: 0, Info: 0, outros: 0 };
        }
        
        // Primeiro, buscar detalhes dos testes para mapear teste -> engajamento
        console.log("[Dashboard Controller] 4.1. Mapeando testes para engajamentos...");
        const testToEngagementMap = {};
        
        // Para cada engajamento, buscar seus testes
        for (const engagement of engagements) {
            try {
                const testsData = await defectDojoAPI.getTests({ engagement: engagement.id, limit: 100 });
                const tests = testsData.results || [];
                
                tests.forEach(test => {
                    testToEngagementMap[test.id] = engagement;
                });
                
                console.log(`[Dashboard Controller] Engagement ${engagement.id} (${engagement.name}): ${tests.length} testes`);
            } catch (error) {
                console.log(`[Dashboard Controller] ⚠️ Erro ao buscar testes do engagement ${engagement.id}: ${error.message}`);
            }
        }
        
        console.log(`[Dashboard Controller] ✓ Mapeamento criado: ${Object.keys(testToEngagementMap).length} testes mapeados`);
        
        // Agora processar vulnerabilidades com mapeamento correto
        vulnerabilidades.forEach((vuln, index) => {
            let vulnerabilidadeProcessada = false;
            
            // Verificar se a vulnerabilidade tem teste associado
            if (vuln.test && vuln.severity) {
                const testId = vuln.test;
                const engajamentoAssociado = testToEngagementMap[testId];
                
                if (engajamentoAssociado && engajamentoAssociado.target_start && engajamentoAssociado.target_end) {
                    const startDate = new Date(engajamentoAssociado.target_start);
                    const endDate = new Date(engajamentoAssociado.target_end);
                    
                    if (!isNaN(startDate.getTime()) && !isNaN(endDate.getTime())) {
                        // Mapear vulnerabilidade para todos os meses do período do engajamento
                        const currentDate = new Date(startDate);
                        while (currentDate <= endDate) {
                            const mes = currentDate.getMonth();
                            
                            // Log detalhado das primeiras 20 vulnerabilidades
                            if (index < 20) {
                                console.log(`[Dashboard Controller] Vuln ${index + 1}: ID=${vuln.id}, Test=${testId}, Engagement=${engajamentoAssociado.name}, Mês=${mesesNomes[mes]}, Severidade=${vuln.severity}`);
                            }
                            
                            // Contar por mês e severidade para debug
                            if (contadoresPorMesESeveridade[mes]) {
                                if (contadoresPorMesESeveridade[mes][vuln.severity] !== undefined) {
                                    contadoresPorMesESeveridade[mes][vuln.severity]++;
                                } else {
                                    contadoresPorMesESeveridade[mes].outros++;
                                }
                            }
                            
                            // Mapear severidade corretamente
                            switch (vuln.severity) {
                                case "Critical":
                                    dadosTemporais.criticas[mes]++;
                                    break;
                                case "High":
                                    dadosTemporais.altas[mes]++;
                                    break;
                                case "Medium":
                                    dadosTemporais.medias[mes]++;
                                    break;
                                case "Low":
                                    dadosTemporais.baixas[mes]++;
                                    break;
                                case "Info":
                                    // Info não é exibida no gráfico
                                    break;
                            }
                            
                            currentDate.setMonth(currentDate.getMonth() + 1);
                        }
                        vulnerabilidadeProcessada = true;
                    }
                } else if (index < 10) {
                    console.log(`[Dashboard Controller] ⚠️ Vuln ${vuln.id}: Teste ${testId} não encontrado no mapeamento`);
                }
            }
            
            // Se a vulnerabilidade não foi processada por engajamento, usar data da vulnerabilidade
            if (!vulnerabilidadeProcessada && vuln.date && vuln.severity) {
                const data = new Date(vuln.date);
                if (!isNaN(data.getTime())) {
                    const mes = data.getMonth();
                    
                    if (index < 10) {
                        console.log(`[Dashboard Controller] Vuln ${vuln.id}: Usando data da vulnerabilidade ${vuln.date}, Mês=${mesesNomes[mes]}, Severidade=${vuln.severity}`);
                    }
                    
                    // Contar por mês e severidade para debug
                    if (contadoresPorMesESeveridade[mes]) {
                        if (contadoresPorMesESeveridade[mes][vuln.severity] !== undefined) {
                            contadoresPorMesESeveridade[mes][vuln.severity]++;
                        } else {
                            contadoresPorMesESeveridade[mes].outros++;
                        }
                    }
                    
                    // Mapear severidade corretamente
                    switch (vuln.severity) {
                        case "Critical":
                            dadosTemporais.criticas[mes]++;
                            break;
                        case "High":
                            dadosTemporais.altas[mes]++;
                            break;
                        case "Medium":
                            dadosTemporais.medias[mes]++;
                            break;
                        case "Low":
                            dadosTemporais.baixas[mes]++;
                            break;
                        case "Info":
                            // Info não é exibida no gráfico
                            break;
                    }
                }
            }
            
            // Processar tipos de vulnerabilidades
            const tipo = vuln.cwe ? `CWE-${vuln.cwe}` : "Sem CWE";
            tiposVulnerabilidades[tipo] = (tiposVulnerabilidades[tipo] || 0) + 1;
            
            // Coletar detalhes das críticas
            if (vuln.severity === "Critical" && vuln.active) {
                detalhesCriticas.push({
                    id: vuln.id,
                    titulo: vuln.title,
                    produto: vuln.test?.engagement?.product?.name || "N/A",
                    data: vuln.date
                });
            }
        });
        
        // 6. Garantir que todos os meses com engajamentos apareçam no gráfico
        console.log("[Dashboard Controller] 5. Garantindo que meses com engajamentos apareçam...");
        
        // Para cada mês com engajamento, garantir que apareça no gráfico (mesmo com 0 vulnerabilidades)
        mesesComEngajamentos.forEach(mes => {
            // Já processado acima, mas garantir que está no resultado final
            console.log(`[Dashboard Controller] Mês ${mesesNomes[mes]} tem engajamento ativo`);
        });
        
        // Ordenar e limitar detalhes das críticas
        detalhesCriticas.sort((a, b) => new Date(b.data) - new Date(a.data));
        const top5Criticas = detalhesCriticas.slice(0, 5);
        
        // 7. Logs detalhados de resumo baseado em engajamentos
        console.log("[Dashboard Controller] === RESUMO DO PROCESSAMENTO POR ENGAJAMENTOS ===");
        console.log(`[Dashboard Controller] Total de vulnerabilidades processadas: ${vulnerabilidades.length}`);
        console.log(`[Dashboard Controller] Total de engajamentos processados: ${engagements.length}`);
        
        // Log detalhado por mês com contadores de debug
        mesesNomes.forEach((mes, index) => {
            const totalMes = dadosTemporais.criticas[index] + dadosTemporais.altas[index] + dadosTemporais.medias[index] + dadosTemporais.baixas[index];
            const debugMes = contadoresPorMesESeveridade[index];
            const temEngajamento = mesesComEngajamentos.has(index);
            
            if (totalMes > 0 || temEngajamento) {
                const status = temEngajamento ? (totalMes > 0 ? "COM DADOS" : "ENGAJAMENTO ATIVO") : "SEM ENGAJAMENTO";
                console.log(`[Dashboard Controller] ${mes}: ${totalMes} vulnerabilidades (C:${dadosTemporais.criticas[index]}, A:${dadosTemporais.altas[index]}, M:${dadosTemporais.medias[index]}, B:${dadosTemporais.baixas[index]}) - ${status}`);
                
                if (totalMes > 0) {
                    console.log(`[Dashboard Controller] ${mes} DEBUG: Critical=${debugMes.Critical}, High=${debugMes.High}, Medium=${debugMes.Medium}, Low=${debugMes.Low}, Info=${debugMes.Info}, Outros=${debugMes.outros}`);
                }
                
                // Verificar inconsistências
                if (debugMes.Medium > 0 && dadosTemporais.medias[index] === 0) {
                    console.log(`[Dashboard Controller] ⚠️ INCONSISTÊNCIA em ${mes}: ${debugMes.Medium} Medium encontradas mas 0 processadas!`);
                }
                if (debugMes.Low > 0 && dadosTemporais.baixas[index] === 0) {
                    console.log(`[Dashboard Controller] ⚠️ INCONSISTÊNCIA em ${mes}: ${debugMes.Low} Low encontradas mas 0 processadas!`);
                }
            }
        });
        
        // Verificar meses com dados ou engajamentos
        const mesesComDadosOuEngajamentos = mesesNomes.filter((mes, index) => {
            const totalMes = dadosTemporais.criticas[index] + dadosTemporais.altas[index] + dadosTemporais.medias[index] + dadosTemporais.baixas[index];
            const temEngajamento = mesesComEngajamentos.has(index);
            return totalMes > 0 || temEngajamento;
        });
        
        console.log(`[Dashboard Controller] Meses com dados ou engajamentos: ${mesesComDadosOuEngajamentos.join(', ')}`);
        console.log(`- Tipos de vulnerabilidades: ${Object.keys(tiposVulnerabilidades).length}`);
        console.log(`- Detalhes críticas coletados: ${top5Criticas.length}`);
        
        console.log("[Dashboard Controller] === DADOS TEMPORAIS COLETADOS COM SUCESSO ===");
        
        return {
            dadosTemporais,
            tiposVulnerabilidades,
            detalhesCriticas: top5Criticas
        };
        
    } catch (error) {
        console.error("[Dashboard Controller] ❌ Erro ao buscar dados temporais:", error);
        throw error;
    }
}

/**
 * Renderiza a página de dashboard com estatísticas e gráficos
 */
async function getDashboard(req, res) {
    console.log("[Dashboard Controller] ==========================================");
    console.log("[Dashboard Controller] INICIANDO CARREGAMENTO DO DASHBOARD");
    console.log("[Dashboard Controller] ==========================================");
    
    const startTime = Date.now();
    
    // Estatísticas padrão (fallback)
    const defaultStats = {
        resumo: {
            total: 0,
            porSeveridade: { Critica: 0, Alta: 0, Media: 0, Baixa: 0 },
            porStatus: { Aberta: 0, Mitigada: 0, Aceita: 0, Fechada: 0 }
        },
        vulnerabilidadesPorTipo: {},
        graficoTemporal: {
            labels: ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"],
            dados: {
                criticas: Array(12).fill(0),
                altas: Array(12).fill(0),
                medias: Array(12).fill(0),
                baixas: Array(12).fill(0)
            }
        },
        engajamentos: { ativos: 0 },
        produtos: { ativos: 0, lista: [] },
        testes: { total: 0 },
        remediacao: { mttr: "N/A" },
        detalhesCriticas: [],
        carregamentoStatus: {
            completo: false,
            mensagem: "Erro no carregamento dos dados"
        }
    };
    
    try {
        // 1. Buscar dados básicos
        const dadosBasicos = await executeWithTimeout(
            () => buscarDadosBasicos(),
            OPERATION_TIMEOUT,
            null
        );
        
        if (!dadosBasicos) {
            console.error("[Dashboard Controller] ❌ Falha ao obter dados básicos - usando fallback");
            return res.render("dashboard", {
                title: "Dashboard - Central de Segurança",
                activePage: "dashboard",
                stats: defaultStats,
                user: req.user
            });
        }
        
        // 2. Buscar dados temporais
        const dadosTemporais = await executeWithTimeout(
            () => buscarDadosTemporais(),
            OPERATION_TIMEOUT,
            { dadosTemporais: defaultStats.graficoTemporal.dados, tiposVulnerabilidades: {}, detalhesCriticas: [] }
        );
        
        // 3. Montar estatísticas finais
        const stats = {
            resumo: {
                total: dadosBasicos.consistente ? dadosBasicos.totalPorSeveridade : dadosBasicos.totalGeral,
                porSeveridade: {
                    Critica: dadosBasicos.contagensSeveridade.Critical || 0,
                    Alta: dadosBasicos.contagensSeveridade.High || 0,
                    Media: dadosBasicos.contagensSeveridade.Medium || 0,
                    Baixa: dadosBasicos.contagensSeveridade.Low || 0
                },
                porStatus: {
                    Aberta: dadosBasicos.contagensStatus.abertas || 0,
                    Mitigada: dadosBasicos.contagensStatus.mitigadas || 0,
                    Aceita: dadosBasicos.contagensStatus.aceitas || 0,
                    Fechada: dadosBasicos.contagensStatus.fechadas || 0
                }
            },
            vulnerabilidadesPorTipo: dadosTemporais.tiposVulnerabilidades,
            graficoTemporal: {
                labels: ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"],
                dados: dadosTemporais.dadosTemporais
            },
            engajamentos: {
                ativos: dadosBasicos.totalEngajamentos
            },
            produtos: {
                ativos: dadosBasicos.totalProdutos,
                lista: []
            },
            testes: {
                total: dadosBasicos.totalTestes
            },
            remediacao: {
                mttr: "N/A" // Será calculado se necessário
            },
            detalhesCriticas: dadosTemporais.detalhesCriticas,
            carregamentoStatus: {
                completo: true,
                mensagem: "Dados carregados com sucesso"
            }
        };
        
        const endTime = Date.now();
        const loadTime = endTime - startTime;
        
        console.log("[Dashboard Controller] ==========================================");
        console.log("[Dashboard Controller] DASHBOARD CARREGADO COM SUCESSO");
        console.log(`[Dashboard Controller] Tempo de carregamento: ${loadTime}ms`);
        console.log("[Dashboard Controller] ESTATÍSTICAS FINAIS:");
        console.log(`[Dashboard Controller] - Total: ${stats.resumo.total}`);
        console.log(`[Dashboard Controller] - Por Severidade:`, stats.resumo.porSeveridade);
        console.log(`[Dashboard Controller] - Por Status:`, stats.resumo.porStatus);
        console.log(`[Dashboard Controller] - Engajamentos: ${stats.engajamentos.ativos}`);
        console.log(`[Dashboard Controller] - Produtos: ${stats.produtos.ativos}`);
        console.log(`[Dashboard Controller] - Testes: ${stats.testes.total}`);
        console.log("[Dashboard Controller] ==========================================");
        
        // Renderizar a página de dashboard
        res.render("dashboard", {
            title: "Dashboard - Central de Segurança",
            activePage: "dashboard",
            stats: stats,
            user: req.user
        });
        
    } catch (error) {
        console.error("[Dashboard Controller] ❌ ERRO CRÍTICO NO DASHBOARD:", error);
        
        // Em caso de erro, renderizar com dados padrão
        res.render("dashboard", {
            title: "Dashboard - Central de Segurança",
            activePage: "dashboard",
            stats: {
                ...defaultStats,
                carregamentoStatus: {
                    completo: false,
                    mensagem: `Erro ao carregar dados: ${error.message}`
                }
            },
            user: req.user
        });
    }
}

module.exports = {
    getDashboard
};
