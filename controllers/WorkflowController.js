/**
 * WorkflowController
 * VERSÃO: v3.14.17_FINAL_v6
 * DATA: 06/11/2025 18:00
 * CORREÇÕES: Status 'Concluído' + cache + sem mock + botão 'Em Andamento' + sem duplicação Kanban
 */

const WorkflowModel = require('../models/WorkflowModel');
const GrupoModel = require('../models/GrupoModel');
const defectDojoService = require('../config/defectdojo');

/**
 * Controlador para workflows de vulnerabilidades
 */
class WorkflowController {
    
    /**
     * Criar um novo workflow
     */
    static async criarWorkflow(req, res) {
        try {
            const { vulnerabilidadeId, hostId, hostName, vulnerabilidadeNome, severidade, prioridade } = req.body;
            
            // Verificar se já existe um workflow ativo para esta vulnerabilidade
            const workflowExistente = await WorkflowModel.buscarPorVulnerabilidade(vulnerabilidadeId);
            const statusAtivos = ['Triagem', 'Atribuído', 'Em Correção', 'Em Validação', 'Em Andamento'];
            if (workflowExistente && statusAtivos.includes(workflowExistente.status)) {
                return res.json({
                    sucesso: false,
                    erro: 'Já existe um workflow ativo para esta vulnerabilidade',
                    workflowExistente: workflowExistente._id
                });
            }
            
            // Determinar grupo responsável inicial baseado na severidade
            let grupoInicial = 'ETIR'; // Padrão
            if (severidade === 'Critical' || severidade === 'High') {
                grupoInicial = 'ETIR';
            }
            
            // Criar novo workflow
            const novoWorkflow = await WorkflowModel.criar({
                vulnerabilidadeId,
                hostId,
                hostName,
                vulnerabilidadeNome,
                severidade,
                prioridade: prioridade || 3,
                estadoAtual: '1.1', // Escopo
                cicloAtual: 1,
                grupoResponsavelAtual: grupoInicial,
                status: 'Triagem',
                criadoPor: req.user?.id || 'sistema',
                historico: [{
                    estadoAnterior: null,
                    estadoNovo: '1.1',
                    dataTransicao: new Date(),
                    usuarioResponsavel: req.user?.id || 'sistema',
                    observacoes: 'Workflow iniciado automaticamente'
                }]
            });
            
            // Enviar notificação para o grupo responsável
            try {
                await NotificacaoService.notificarGrupo(grupoInicial, {
                    assunto: `Nova vulnerabilidade atribuída: ${vulnerabilidadeNome}`,
                    mensagem: `Uma nova vulnerabilidade de severidade ${severidade} foi atribuída ao seu grupo.\n\nHost: ${hostName}\nVulnerabilidade: ${vulnerabilidadeNome}\nWorkflow ID: ${novoWorkflow._id}`,
                    workflowId: novoWorkflow._id
                });
            } catch (emailError) {
                console.error('Erro ao enviar notificação:', emailError);
                // Não falhar o workflow por erro de email
            }
            
            res.json({
                sucesso: true,
                workflowId: novoWorkflow._id,
                estadoInicial: '1.1 - Escopo',
                grupoResponsavel: grupoInicial,
                mensagem: 'Workflow criado com sucesso'
            });
            
        } catch (error) {
            console.error('Erro ao criar workflow:', error);
            res.status(500).json({
                sucesso: false,
                erro: 'Erro interno do servidor'
            });
        }
    }
    
    /**
     * Listar workflows com filtros
     */
    static async listarWorkflows(req, res) {
        try {
            let { status, grupo, severidade, search, page = 1, limit = 20 } = req.query;
            
            // Processar status (pode ser múltiplos separados por vírgula)
            if (status && status.includes(',')) {
                status = status.split(',').map(s => s.trim());
            }
            
            // Se nenhum status for passado, assumir 'ativo' como padrão
            if (!status || status === 'ativo' || (Array.isArray(status) && status.includes('ativo'))) {
                // Se 'ativo' foi passado ou é o padrão, expandir para todos os status que representam um workflow ativo
                // Incluindo 'Concluído' para que workflows finalizados apareçam nas listagens
                // *** VERSÃO v3.14.17_FINAL_v2 - 04/11/2025 18:50 ***
                status = ['Triagem', 'Atribuído', 'Em Correção', 'Em Validação', 'Em Andamento', 'Concluído'];
                console.log('[WorkflowController.listarWorkflows] *** VERSÃO v3.14.17_FINAL_v6 CARREGADA ***');
            } else if (status === 'todos') {
                // Se 'todos' foi passado, remover o filtro de status
                status = undefined;
            } else if (Array.isArray(status)) {
                // Se for um array, garantir que 'Em Validação' seja considerado se 'ativo' estiver no array
                if (status.includes('ativo')) {
                    status = status.filter(s => s !== 'ativo').concat(['Triagem', 'Atribuído', 'Em Correção', 'Em Validação', 'Em Andamento', 'Concluído']);
                    console.log('[WorkflowController.listarWorkflows] *** VERSÃO v3.14.17_FINAL_v6 - Array expandido ***');
                }
            }
            
            // Se o status for definido, garantir que seja um array para o filtro do MongoDB
            if (status && !Array.isArray(status)) {
                status = [status];
            }
            
            const filtros = {};
            if (status) filtros.status = status;
            if (grupo) filtros.grupoResponsavelAtual = grupo;
            if (severidade) filtros.severidade = severidade;
            if (search) {
                filtros.$or = [
                    { vulnerabilidadeNome: { $regex: search, $options: 'i' } },
                    { hostName: { $regex: search, $options: 'i' } },
                    { _id: search }
                ];
            }
            
            const workflows = await WorkflowModel.listar(filtros, {
                page: parseInt(page),
                limit: parseInt(limit),
                sort: { dataUltimaAtualizacao: -1 }
            });
            
            res.json({
                sucesso: true,
                workflows: workflows.docs,
                paginacao: {
                    paginaAtual: workflows.page,
                    totalPaginas: workflows.totalPages,
                    totalItens: workflows.totalDocs
                }
            });
            
        } catch (error) {
            console.error('Erro ao listar workflows:', error);
            res.status(500).json({
                sucesso: false,
                erro: 'Erro interno do servidor'
            });
        }
    }
    
    /**
     * Obter resumo do dashboard
     */
    static async obterResumo(req, res) {
        try {
            const resumo = await WorkflowModel.obterResumo();
            
            res.json({
                sucesso: true,
                resumo
            });
            
        } catch (error) {
            console.error('Erro ao obter resumo:', error);
            res.status(500).json({
                sucesso: false,
                erro: 'Erro interno do servidor'
            });
        }
    }
    
    /**
     * Obter workflow específico
     */
    static async obterWorkflow(req, res) {
        try {
            const { id } = req.params;
            
            const workflow = await WorkflowModel.buscarPorId(id);
            if (!workflow) {
                return res.status(404).json({
                    sucesso: false,
                    erro: 'Workflow não encontrado'
                });
            }
            
            res.json({
                sucesso: true,
                workflow
            });
            
        } catch (error) {
            console.error('Erro ao obter workflow:', error);
            res.status(500).json({
                sucesso: false,
                erro: 'Erro interno do servidor'
            });
        }
    }
    
    /**
     * Avançar workflow para próximo estado
     */
    static async avancarWorkflow(req, res) {
        try {
            const { id } = req.params;
            const { observacoes } = req.body;
            const usuarioId = req.user?.id || 'sistema';
            
            const workflow = await WorkflowModel.buscarPorId(id);
            if (!workflow) {
                return res.status(404).json({
                    sucesso: false,
                    erro: 'Workflow não encontrado'
                });
            }
            
            if (workflow.status !== 'ativo') {
                return res.json({
                    sucesso: false,
                    erro: 'Workflow não está ativo'
                });
            }
            
            // Determinar próximo estado
            const proximoEstado = obterProximoEstado(workflow.estadoAtual);
            if (!proximoEstado) {
                return res.json({
                    sucesso: false,
                    erro: 'Workflow já está no estado final'
                });
            }
            
            // Determinar grupo responsável pelo próximo estado
            const proximoGrupo = obterGrupoResponsavel(proximoEstado);
            
            // Atualizar workflow
            const workflowAtualizado = await WorkflowModel.atualizarEstado(id, {
                estadoAtual: proximoEstado,
                cicloAtual: obterCiclo(proximoEstado),
                grupoResponsavelAtual: proximoGrupo,
                dataUltimaAtualizacao: new Date(),
                historico: {
                    estadoAnterior: workflow.estadoAtual,
                    estadoNovo: proximoEstado,
                    dataTransicao: new Date(),
                    usuarioResponsavel: usuarioId,
                    observacoes: observacoes || ''
                }
            });
            
            // Enviar notificação para o novo grupo responsável
            try {
                await NotificacaoService.notificarGrupo(proximoGrupo, {
                    assunto: `Workflow atribuído: ${workflow.vulnerabilidadeNome}`,
                    mensagem: `Um workflow foi atribuído ao seu grupo.\n\nHost: ${workflow.hostName}\nVulnerabilidade: ${workflow.vulnerabilidadeNome}\nEstado: ${obterNomeEstado(proximoEstado)}\nWorkflow ID: ${id}`,
                    workflowId: id
                });
            } catch (emailError) {
                console.error('Erro ao enviar notificação:', emailError);
            }
            
            res.json({
                sucesso: true,
                workflow: workflowAtualizado,
                mensagem: `Workflow avançado para: ${obterNomeEstado(proximoEstado)}`
            });
            
        } catch (error) {
            console.error('Erro ao avançar workflow:', error);
            res.status(500).json({
                sucesso: false,
                erro: 'Erro interno do servidor'
            });
        }
    }
    
    /**
     * Obter atividades pendentes por grupo
     */
    static async obterAtividadesPendentes(req, res) {
        try {
            const atividadesPorGrupo = await WorkflowModel.obterAtividadesPendentes();
            
            res.json({
                sucesso: true,
                atividadesPorGrupo
            });
            
        } catch (error) {
            console.error('Erro ao obter atividades pendentes:', error);
            res.status(500).json({
                sucesso: false,
                erro: 'Erro interno do servidor'
            });
        }
    }
    
    /**
     * Criar workflow(s) a partir de vulnerabilidades
     * Suporta 3 tipos:
     * - vulnerabilidade: Cria workflow de uma vulnerabilidade específica
     * - host: Cria workflows de todas as vulnerabilidades de um host
     * - grupo_hosts: Cria workflows de todas as vulnerabilidades de vários hosts
     */
    static async criarWorkflowsVulnerabilidades(req, res) {
        try {
            const { tipo, vulnerabilidadeId, hostId, hostIds, prioridade, observacoes } = req.body;
            const usuario = req.user?.id || 'sistema';
            
            console.log('[API WORKFLOWS] Criando workflow(s):', { tipo, vulnerabilidadeId, hostId, hostIds });
            
            let workflowsCriados = [];
            let mensagem = '';
            
            switch (tipo) {
                case 'vulnerabilidade':
                    // Criar workflow de uma vulnerabilidade específica
                    if (!vulnerabilidadeId) {
                        return res.status(400).json({
                            sucesso: false,
                            erro: 'vulnerabilidadeId é obrigatório para tipo "vulnerabilidade"'
                        });
                    }
                    
                    const workflow = await WorkflowController.criarWorkflowUnico(
                        vulnerabilidadeId, 
                        prioridade, 
                        observacoes, 
                        usuario
                    );
                    
                    if (workflow) {
                        workflowsCriados.push(workflow);
                        mensagem = 'Workflow criado com sucesso';
                    } else {
                        mensagem = 'Já existe workflow ativo para esta vulnerabilidade';
                    }
                    break;
                    
                case 'host':
                    // Criar workflows de todas as vulnerabilidades de um host
                    if (!hostId) {
                        return res.status(400).json({
                            sucesso: false,
                            erro: 'hostId é obrigatório para tipo "host"'
                        });
                    }
                    
                    workflowsCriados = await WorkflowController.criarWorkflowsHost(
                        hostId, 
                        prioridade, 
                        observacoes, 
                        usuario
                    );
                    
                    mensagem = `${workflowsCriados.length} workflow(s) criado(s) para o host`;
                    break;
                    
                case 'grupo_hosts':
                    // Criar workflows de todas as vulnerabilidades de um grupo de hosts
                    if (!hostIds || !Array.isArray(hostIds) || hostIds.length === 0) {
                        return res.status(400).json({
                            sucesso: false,
                            erro: 'hostIds (array) é obrigatório para tipo "grupo_hosts"'
                        });
                    }
                    
                    workflowsCriados = await WorkflowController.criarWorkflowsGrupoHosts(
                        hostIds, 
                        prioridade, 
                        observacoes, 
                        usuario
                    );
                    
                    mensagem = `${workflowsCriados.length} workflow(s) criado(s) para ${hostIds.length} host(s)`;
                    break;
                    
                default:
                    return res.status(400).json({
                        sucesso: false,
                        erro: 'Tipo inválido. Use: vulnerabilidade, host ou grupo_hosts'
                    });
            }
            
            console.log('[API WORKFLOWS] Workflows criados:', workflowsCriados.length);
            
            res.status(201).json({
                sucesso: true,
                mensagem: mensagem,
                quantidade: workflowsCriados.length,
                workflows: workflowsCriados.map(w => ({
                    id: w._id,
                    numeroWorkflow: w.numeroWorkflow,
                    vulnerabilidadeId: w.vulnerabilidadeId,
                    hostName: w.hostName,
                    severidade: w.severidade,
                    status: w.status
                }))
            });
            
        } catch (error) {
            console.error('[API WORKFLOWS] Erro ao criar workflow:', error);
            res.status(500).json({
                sucesso: false,
                erro: 'Erro ao criar workflow: ' + error.message
            });
        }
    }
    
    /**
     * Cria workflow de uma vulnerabilidade específica
     */
    static async criarWorkflowUnico(db, vulnerabilidadeId, prioridade, observacoes, usuario) {
        console.log('\n\n========== VERSÃO v16 - CRIAÇÃO DE WORKFLOW ==========');
        console.log('[v16] criarWorkflowUnico INICIADO');
        console.log('[v16] Parâmetros recebidos:', {
            vulnerabilidadeId,
            tipo: typeof vulnerabilidadeId,
            prioridade,
            observacoes,
            usuario
        });
        
        try {
            // Verificar se já existe workflow ativo
            console.log('[v16] Verificando workflow existente para vulnerabilidadeId:', vulnerabilidadeId);
            const workflowsCollection = db.collection('workflows');
            const existente = await workflowsCollection.findOne({ vulnerabilidadeId: parseInt(vulnerabilidadeId) });
            console.log('[v16] Workflow existente:', existente ? existente.numeroWorkflow : 'NENHUM');
            
            const statusAtivos = ['Triagem', 'Atribuído', 'Em Correção', 'Em Validação', 'Em Andamento'];
            if (existente && statusAtivos.includes(existente.status)) {
                console.log('[v16] JÁ EXISTE workflow ativo:', existente.numeroWorkflow);
                console.log('[v16] Status:', existente.status);
                return null;
            }
            
            console.log('[v16] Nenhum workflow ativo encontrado. Prosseguindo com criação...');
            
            // Buscar dados da vulnerabilidade do DefectDojo
            const defectDojoAPI = require('../config/defectdojo');
            let dadosVulnerabilidade;
            
            try {
                console.log('[v16] ========== BUSCA NO DEFECTDOJO ==========');
                console.log('[v16] Iniciando busca de vulnerabilidade no DefectDojo...');
                console.log('[v16] vulnerabilidadeId:', vulnerabilidadeId);
                console.log('[v16] Tipo:', typeof vulnerabilidadeId);
                console.log('[v16] defectDojoAPI carregado:', !!defectDojoAPI);
                console.log('[v16] Função getVulnerabilidadeDetalhes existe:', typeof defectDojoAPI.getVulnerabilidadeDetalhes);
                
                const vuln = await defectDojoAPI.getVulnerabilidadeDetalhes(vulnerabilidadeId);
                
                console.log('[v16] ========== RESPOSTA DO DEFECTDOJO ==========');
                console.log('[v16] Resposta recebida com sucesso!');
                console.log('[v16] Dados completos da vulnerabilidade:', JSON.stringify(vuln, null, 2).substring(0, 500));
                console.log('[v16] Resumo da resposta:', {
                    id: vuln.id,
                    title: vuln.title,
                    severity: vuln.severity,
                    hasEndpoints: vuln.endpoints && vuln.endpoints.length > 0,
                    hasCVE: !!vuln.cve,
                    hasCVSS: !!(vuln.cvssv3_score || vuln.cvssv3),
                    hasDescription: !!vuln.description,
                    hasMitigation: !!vuln.mitigation
                });
                
                // Extrair host/endpoint
                let hostId = 'host-desconhecido';
                let hostName = 'Host não identificado';
                
                if (vuln.endpoints && vuln.endpoints.length > 0) {
                    const endpoint = vuln.endpoints[0];
                    hostId = endpoint.host || endpoint.protocol + '://' + endpoint.host;
                    hostName = endpoint.host || hostId;
                }
                
                dadosVulnerabilidade = {
                    vulnerabilidadeNome: vuln.title || `Vulnerabilidade ${vulnerabilidadeId}`,
                    severidade: vuln.severity || 'Medium',
                    hostId: hostId,
                    hostName: hostName,
                    cve: vuln.cve || null,
                    cvss: vuln.cvssv3_score || vuln.cvssv3 || null,
                    descricao: vuln.description || '',
                    solucao: vuln.mitigation || '',
                    referencias: vuln.references || []
                };
                
                console.log('[v16] ========== DADOS PROCESSADOS ==========');
                console.log('[v16] dadosVulnerabilidade criado com sucesso!');
                console.log('[v16] Dados completos:', JSON.stringify(dadosVulnerabilidade, null, 2));
                console.log('[v16] Resumo:', {
                    id: vulnerabilidadeId,
                    titulo: dadosVulnerabilidade.vulnerabilidadeNome,
                    severidade: dadosVulnerabilidade.severidade,
                    host: dadosVulnerabilidade.hostName
                });
            } catch (error) {
                console.error('[v16] ========== ERRO AO BUSCAR NO DEFECTDOJO ==========');
                console.error('[v16] ERRO CAPTURADO!');
                console.error('[v16] Tipo do erro:', error.constructor.name);
                console.error('[v16] Mensagem:', error.message);
                console.error('[v16] Code:', error.code);
                console.error('[v16] Status:', error.response?.status);
                console.error('[v16] Stack trace completo:', error.stack);
                console.error('[v16] Usando fallback com dados mínimos...');
                // Fallback para dados mínimos
                dadosVulnerabilidade = {
                    vulnerabilidadeNome: `Vulnerabilidade ${vulnerabilidadeId}`,
                    severidade: 'Medium',
                    hostId: 'host-desconhecido',
                    hostName: 'Host não identificado'
                };
            }
            
            console.log('[v16] ========== CRIANDO WORKFLOW NO MONGODB ==========');
            console.log('[v16] Dados que serão salvos:', {
                vulnerabilidadeId,
                hostId: dadosVulnerabilidade.hostId,
                hostName: dadosVulnerabilidade.hostName,
                vulnerabilidadeNome: dadosVulnerabilidade.vulnerabilidadeNome,
                severidade: dadosVulnerabilidade.severidade,
                cve: dadosVulnerabilidade.cve,
                cvss: dadosVulnerabilidade.cvss,
                temDescricao: !!(dadosVulnerabilidade.descricao),
                temSolucao: !!(dadosVulnerabilidade.solucao),
                temReferencias: !!(dadosVulnerabilidade.referencias && dadosVulnerabilidade.referencias.length > 0)
            });
            
            // Criar instância do WorkflowModel com o db
            const workflowModel = new WorkflowModel(db);
            
            const workflow = await workflowModel.criarWorkflow({
                vulnerabilidadeId,
                hostId: dadosVulnerabilidade.hostId,
                hostName: dadosVulnerabilidade.hostName,
                vulnerabilidadeNome: dadosVulnerabilidade.vulnerabilidadeNome,
                severidade: dadosVulnerabilidade.severidade,
                prioridade: prioridade || 3,
                estadoAtual: '1.1',
                cicloAtual: 1,
                grupoResponsavelAtual: 'ETIR',
                status: 'Triagem',
                criadoPor: usuario,
                observacoes: observacoes,
                // Dados detalhados da vulnerabilidade
                cve: dadosVulnerabilidade.cve || null,
                cvss: dadosVulnerabilidade.cvss || null,
                descricao: dadosVulnerabilidade.descricao || '',
                solucao: dadosVulnerabilidade.solucao || '',
                referencias: dadosVulnerabilidade.referencias || [],
                historico: [{
                    estadoAnterior: null,
                    estadoNovo: '1.1',
                    dataTransicao: new Date(),
                    usuarioResponsavel: usuario,
                    observacao: observacoes || 'Workflow criado'
                }]
            });
            
            console.log('[v16] ========== WORKFLOW CRIADO COM SUCESSO ==========');
            console.log('[v16] Número do workflow:', workflow.numeroWorkflow);
            console.log('[v16] ID:', workflow._id);
            console.log('[v16] Dados salvos no MongoDB:', JSON.stringify(workflow, null, 2).substring(0, 1000));
            console.log('[v16] ========== FIM DA CRIAÇÃO ==========\n\n');
            
            return workflow;
            
        } catch (error) {
            console.error('[v16] ========== ERRO FATAL NA CRIAÇÃO DO WORKFLOW ==========');
            console.error('[v16] Tipo do erro:', error.constructor.name);
            console.error('[v16] Mensagem:', error.message);
            console.error('[v16] Stack:', error.stack);
            console.error('[v16] ========== FIM DO ERRO ==========\n\n');
            throw error;
        }
    }
    
    /**
     * Cria workflows de todas as vulnerabilidades de um host
     */
    static async criarWorkflowsHost(hostId, prioridade, observacoes, usuario) {
        try {
            // TODO: Buscar vulnerabilidades do host no DefectDojo
            // Por enquanto, usar dados mock
            const vulnerabilidades = [
                { id: `${hostId}-vuln-1`, nome: 'SQL Injection', severidade: 'Critical' },
                { id: `${hostId}-vuln-2`, nome: 'XSS', severidade: 'High' },
                { id: `${hostId}-vuln-3`, nome: 'CSRF', severidade: 'Medium' }
            ];
            
            const workflows = [];
            
            for (const vuln of vulnerabilidades) {
                const workflow = await WorkflowController.criarWorkflowUnico(
                    vuln.id,
                    prioridade,
                    observacoes || `Workflow criado para host ${hostId}`,
                    usuario
                );
                
                if (workflow) {
                    workflows.push(workflow);
                }
            }
            
            console.log('[WORKFLOW] Criados workflows de host:', workflows.length);
            return workflows;
            
        } catch (error) {
            console.error('[WORKFLOW] Erro ao criar workflows de host:', error);
            throw error;
        }
    }
    
    /**
     * Cria workflows de todas as vulnerabilidades de um grupo de hosts
     */
    static async criarWorkflowsGrupoHosts(hostIds, prioridade, observacoes, usuario) {
        try {
            const workflows = [];
            
            for (const hostId of hostIds) {
                const workflowsHost = await WorkflowController.criarWorkflowsHost(
                    hostId,
                    prioridade,
                    observacoes || `Workflow criado para grupo de hosts`,
                    usuario
                );
                
                workflows.push(...workflowsHost);
            }
            
            console.log('[WORKFLOW] Criados workflows de grupo:', workflows.length);
            return workflows;
            
        } catch (error) {
            console.error('[WORKFLOW] Erro ao criar workflows de grupo:', error);
            throw error;
        }
    }
}

// Funções auxiliares
function obterProximoEstado(estadoAtual) {
    const fluxo = {
        '1.1': '1.2',
        '1.2': '1.3',
        '1.3': '1.4',
        '1.4': '2.1',
        '2.1': '2.2',
        '2.2': '2.3',
        '2.3': '2.4',
        '2.4': '3.1',
        '3.1': '3.2',
        '3.2': '3.3',
        '3.3': '3.4',
        '3.4': null // Estado final
    };
    
    return fluxo[estadoAtual];
}

function obterGrupoResponsavel(estado) {
    const responsabilidades = {
        '1.1': 'ETIR',
        '1.2': 'Equipe de TI',
        '1.3': 'ETIR',
        '1.4': 'ETIR',
        '2.1': 'Equipe de TI',
        '2.2': 'ETIR',
        '2.3': 'ETIR',
        '2.4': 'ETIR',
        '3.1': 'ETIR',
        '3.2': 'Equipe de Desenvolvimento',
        '3.3': 'Equipe de TI',
        '3.4': 'ETIR'
    };
    
    return responsabilidades[estado] || 'ETIR';
}

function obterCiclo(estado) {
    if (estado.startsWith('1.')) return 1;
    if (estado.startsWith('2.')) return 2;
    if (estado.startsWith('3.')) return 3;
    return 1;
}

function obterNomeEstado(estado) {
    const nomes = {
        '1.1': 'Escopo',
        '1.2': 'Otimizar Ferramentas',
        '1.3': 'Realizar Testes',
        '1.4': 'Verificar Resultados',
        '2.1': 'Criar Grupos de Ativos',
        '2.2': 'Definir/Refinar Métricas',
        '2.3': 'Gerar Relatórios',
        '2.4': 'Apresentar Relatórios',
        '3.1': 'Priorizar Vulnerabilidades',
        '3.2': 'Planejar Remediação',
        '3.3': 'Implementar Remediação',
        '3.4': 'Controlar Exceções'
    };
    
    return nomes[estado] || estado;
}

module.exports = WorkflowController;

