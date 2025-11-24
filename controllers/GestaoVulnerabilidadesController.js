const logger = require('../utils/logger');
const WorkflowSimplificado = require('../models/WorkflowSimplificado');

/**
 * Controller para Gestão de Vulnerabilidades
 * 
 * Esta aba gerencia vulnerabilidades que JÁ TÊM WORKFLOW DE CORREÇÃO iniciado.
 * Não mostra todas as vulnerabilidades do DefectDojo, apenas as que estão sendo gerenciadas.
 */
class GestaoVulnerabilidadesController {
    constructor(db) {
        if (!db) {
            throw new Error('Database não fornecido ao GestaoVulnerabilidadesController');
        }
        this.db = db;
        this.workflowModel = new WorkflowSimplificado(db);
    }

    /**
     * Renderizar página principal
     */
    async renderPagina(req, res) {
        try {
            logger.info('[GestaoVuln] Renderizando página de gestão de vulnerabilidades');
            
            res.render('gestao-vulnerabilidades', {
                title: 'Gestão de Vulnerabilidades',
                titulo: 'Gestão de Vulnerabilidades',
                activePage: 'gestao-vulnerabilidades',
                usuario: req.user
            });
            
        } catch (error) {
            logger.error('[GestaoVuln] Erro ao renderizar página:', error);
            res.status(500).render('error', {
                message: 'Erro ao carregar página de gestão de vulnerabilidades',
                error: process.env.NODE_ENV === 'development' ? error : {}
            });
        }
    }

    /**
     * API: Obter estatísticas dos workflows
     */
    async getEstatisticas(req, res) {
        const requestId = logger.generateId();
        
        try {
            logger.info('[GestaoVuln] [getEstatisticas]', requestId, 'Buscando estatísticas de workflows');
            
            // Buscar todos os workflows ativos
            const workflows = await this.workflowModel.collection.find({
                status: { $in: ['ativo', 'pausado'] }
            }).toArray();
            
            logger.info('[GestaoVuln] [getEstatisticas]', requestId, `${workflows.length} workflows encontrados`);
            
            // Calcular estatísticas
            const stats = {
                // Total
                total: workflows.length,
                
                // Por Severidade
                critica: workflows.filter(w => w.severidade === 'Critical').length,
                alta: workflows.filter(w => w.severidade === 'High').length,
                media: workflows.filter(w => w.severidade === 'Medium').length,
                baixa: workflows.filter(w => w.severidade === 'Low').length,
                info: workflows.filter(w => w.severidade === 'Info' || w.severidade === 'Informational').length,
                
                // Por Status do Workflow
                ativas: workflows.filter(w => w.status === 'ativo').length,
                pausadas: workflows.filter(w => w.status === 'pausado').length,
                
                // Por Fase
                fase_1: workflows.filter(w => w.faseAtual === 'fase_1_deteccao').length,
                fase_2: workflows.filter(w => w.faseAtual === 'fase_2_triagem').length,
                fase_3: workflows.filter(w => w.faseAtual === 'fase_3_analise').length,
                fase_4: workflows.filter(w => w.faseAtual === 'fase_4_atribuicao').length,
                fase_5: workflows.filter(w => w.faseAtual === 'fase_5_desenvolvimento').length,
                fase_6: workflows.filter(w => w.faseAtual === 'fase_6_testes').length,
                fase_7: workflows.filter(w => w.faseAtual === 'fase_7_producao').length,
                fase_8: workflows.filter(w => w.faseAtual === 'fase_8_verificacao').length,
                fase_9: workflows.filter(w => w.faseAtual === 'fase_9_encerramento').length,
                
                // SLA
                sla_no_prazo: 0,
                sla_proximo: 0,
                sla_vencido: 0
            };
            
            // Calcular SLAs
            const agora = new Date();
            workflows.forEach(w => {
                if (w.sla && w.sla.dataLimite) {
                    const dataLimite = new Date(w.sla.dataLimite);
                    const diasRestantes = Math.ceil((dataLimite - agora) / (1000 * 60 * 60 * 24));
                    
                    if (diasRestantes < 0) {
                        stats.sla_vencido++;
                    } else if (diasRestantes <= 7) {
                        stats.sla_proximo++;
                    } else {
                        stats.sla_no_prazo++;
                    }
                }
            });
            
            logger.info('[GestaoVuln] [getEstatisticas]', requestId, 'Estatísticas calculadas:', stats);
            
            res.json(stats);
            
        } catch (error) {
            logger.error('[GestaoVuln] [getEstatisticas]', requestId, 'Erro:', error);
            res.status(500).json({
                error: 'Erro ao buscar estatísticas',
                message: error.message
            });
        }
    }

    /**
     * API: Listar workflows com filtros e paginação
     */
    async listarWorkflows(req, res) {
        const requestId = logger.generateId();
        
        try {
            const {
                page = 1,
                limit = 10,
                severidade,
                fase,
                status,
                sla,
                busca,
                responsavel
            } = req.query;
            
            logger.info('[GestaoVuln] [listarWorkflows]', requestId, 'Parâmetros:', {
                page, limit, severidade, fase, status, sla, busca, responsavel
            });
            
            // Construir filtro
            const filtro = {
                status: { $in: ['ativo', 'pausado'] }
            };
            
            if (severidade && severidade !== 'Todas') {
                filtro.severidade = severidade;
            }
            
            if (fase && fase !== 'Todas') {
                filtro.faseAtual = fase;
            }
            
            if (status && status !== 'Todos') {
                filtro.status = status;
            }
            
            if (busca) {
                filtro.$or = [
                    { numeroWorkflow: { $regex: busca, $options: 'i' } },
                    { vulnerabilidadeNome: { $regex: busca, $options: 'i' } },
                    { hostName: { $regex: busca, $options: 'i' } }
                ];
            }
            
            if (responsavel && responsavel !== 'Todos') {
                filtro['atribuicao.timeResponsavel'] = responsavel;
            }
            
            logger.info('[GestaoVuln] [listarWorkflows]', requestId, 'Filtro construído:', filtro);
            
            // Buscar workflows usando o método listar() do model
            const resultado = await this.workflowModel.listar(filtro, {
                limit: parseInt(limit),
                offset: (parseInt(page) - 1) * parseInt(limit),
                sort: { criadoEm: -1 }
            });
            
            const workflows = resultado.workflows;
            const total = resultado.total;
            
            logger.info('[GestaoVuln] [listarWorkflows]', requestId, `${workflows.length} workflows encontrados (total: ${total})`);
            
            // Formatar dados para a tabela
            const workflowsFormatados = workflows.map(w => {
                // Calcular dias restantes de SLA
                let slaTexto = 'N/A';
                let slaClasse = 'secondary';
                
                if (w.sla && w.sla.dataLimite) {
                    const agora = new Date();
                    const dataLimite = new Date(w.sla.dataLimite);
                    const diasRestantes = Math.ceil((dataLimite - agora) / (1000 * 60 * 60 * 24));
                    
                    if (diasRestantes < 0) {
                        slaTexto = `${Math.abs(diasRestantes)}d atrasado`;
                        slaClasse = 'danger';
                    } else if (diasRestantes <= 7) {
                        slaTexto = `${diasRestantes}d restantes`;
                        slaClasse = 'warning';
                    } else {
                        slaTexto = `${diasRestantes}d restantes`;
                        slaClasse = 'success';
                    }
                }
                
                // Nome da fase atual
                const faseInfo = WorkflowSimplificado.FASES[w.faseAtual];
                const faseNome = faseInfo ? faseInfo.nome : w.faseAtual;
                
                return {
                    id: w._id,
                    numeroWorkflow: w.numeroWorkflow,
                    vulnerabilidadeId: w.vulnerabilidadeId,
                    vulnerabilidadeNome: w.vulnerabilidadeNome,
                    severidade: w.severidade,
                    hostName: w.hostName || 'N/A',
                    faseAtual: w.faseAtual,
                    faseNome: faseNome,
                    faseOrdem: faseInfo ? faseInfo.ordem : 0,
                    status: w.status,
                    slaTexto: slaTexto,
                    slaClasse: slaClasse,
                    responsavel: w.atribuicao && w.atribuicao.timeResponsavel ? w.atribuicao.timeResponsavel : 'Não atribuído',
                    dataCriacao: w.dataCriacao,
                    dataAtualizacao: w.dataAtualizacao
                };
            });
            
            res.json({
                workflows: workflowsFormatados,
                total: total,
                pagina: parseInt(page),
                total_paginas: Math.ceil(total / parseInt(limit)),
                limite: parseInt(limit)
            });
            
        } catch (error) {
            logger.error('[GestaoVuln] [listarWorkflows]', requestId, 'Erro:', error);
            res.status(500).json({
                error: 'Erro ao listar workflows',
                message: error.message
            });
        }
    }

    /**
     * API: Obter detalhes de um workflow
     */
    async getDetalhes(req, res) {
        const requestId = logger.generateId();
        
        try {
            const { id } = req.params;
            
            logger.info('[GestaoVuln] [getDetalhes]', requestId, 'Buscando workflow:', id);
            
            const workflow = await this.workflowModel.buscarPorId(id);
            
            if (!workflow) {
                logger.warn('[GestaoVuln] [getDetalhes]', requestId, 'Workflow não encontrado');
                return res.status(404).json({
                    error: 'Workflow não encontrado'
                });
            }
            
            logger.info('[GestaoVuln] [getDetalhes]', requestId, 'Workflow encontrado:', workflow.numeroWorkflow);
            
            res.json(workflow);
            
        } catch (error) {
            logger.error('[GestaoVuln] [getDetalhes]', requestId, 'Erro:', error);
            res.status(500).json({
                error: 'Erro ao buscar detalhes do workflow',
                message: error.message
            });
        }
    }

    /**
     * API: Avançar workflow para próxima fase
     */
    async avancarFase(req, res) {
        const requestId = logger.generateId();
        
        try {
            const { id } = req.params;
            const { dados } = req.body;
            const usuario = req.user.username;
            
            logger.info('[GestaoVuln] [avancarFase]', requestId, 'Avançando workflow:', id);
            
            const resultado = await this.workflowModel.avancarFase(id, dados, usuario);
            
            logger.info('[GestaoVuln] [avancarFase]', requestId, 'Fase avançada com sucesso');
            
            res.json({
                success: true,
                workflow: resultado
            });
            
        } catch (error) {
            logger.error('[GestaoVuln] [avancarFase]', requestId, 'Erro:', error);
            res.status(500).json({
                error: 'Erro ao avançar fase',
                message: error.message
            });
        }
    }

    /**
     * API: Adicionar nota ao workflow
     */
    async adicionarNota(req, res) {
        const requestId = logger.generateId();
        
        try {
            const { id } = req.params;
            const { texto } = req.body;
            const usuario = req.user.username;
            
            logger.info('[GestaoVuln] [adicionarNota]', requestId, 'Adicionando nota ao workflow:', id);
            
            const resultado = await this.workflowModel.adicionarNota(id, texto, usuario);
            
            logger.info('[GestaoVuln] [adicionarNota]', requestId, 'Nota adicionada com sucesso');
            
            res.json({
                success: true,
                nota: resultado
            });
            
        } catch (error) {
            logger.error('[GestaoVuln] [adicionarNota]', requestId, 'Erro:', error);
            res.status(500).json({
                error: 'Erro ao adicionar nota',
                message: error.message
            });
        }
    }

    /**
     * API: Pausar workflow
     */
    async pausarWorkflow(req, res) {
        const requestId = logger.generateId();
        
        try {
            const { id } = req.params;
            const { motivo } = req.body;
            const usuario = req.user.username;
            
            logger.info('[GestaoVuln] [pausarWorkflow]', requestId, 'Pausando workflow:', id);
            
            const resultado = await this.workflowModel.pausar(id, motivo, usuario);
            
            logger.info('[GestaoVuln] [pausarWorkflow]', requestId, 'Workflow pausado com sucesso');
            
            res.json({
                success: true,
                workflow: resultado
            });
            
        } catch (error) {
            logger.error('[GestaoVuln] [pausarWorkflow]', requestId, 'Erro:', error);
            res.status(500).json({
                error: 'Erro ao pausar workflow',
                message: error.message
            });
        }
    }

    /**
     * API: Retomar workflow
     */
    async retomarWorkflow(req, res) {
        const requestId = logger.generateId();
        
        try {
            const { id } = req.params;
            const usuario = req.user.username;
            
            logger.info('[GestaoVuln] [retomarWorkflow]', requestId, 'Retomando workflow:', id);
            
            const resultado = await this.workflowModel.retomar(id, usuario);
            
            logger.info('[GestaoVuln] [retomarWorkflow]', requestId, 'Workflow retomado com sucesso');
            
            res.json({
                success: true,
                workflow: resultado
            });
            
        } catch (error) {
            logger.error('[GestaoVuln] [retomarWorkflow]', requestId, 'Erro:', error);
            res.status(500).json({
                error: 'Erro ao retomar workflow',
                message: error.message
            });
        }
    }
}

module.exports = GestaoVulnerabilidadesController;

