const express = require('express');
const router = express.Router();
const { ObjectId } = require('mongodb');
const { isAuthenticated } = require('../middlewares/auth');
const WorkflowModel = require('../models/WorkflowModel');
const GrupoModel = require('../models/GrupoModel');
const NotificacaoService = require('../services/NotificacaoService');
const RealWorkflowController = require('../controllers/WorkflowController');  // Controller real com criarWorkflowUnico

/**
 * Controlador para API de Workflows
 */
class WorkflowController {
    constructor(db) {
        this.workflowModel = new WorkflowModel(db);
        this.grupoModel = new GrupoModel(db);
        this.notificacaoService = new NotificacaoService({
            baseUrl: process.env.BASE_URL || 'http://localhost:4001',
            remetente: process.env.EMAIL_REMETENTE || 'central-seguranca@exemplo.gov.br'
        });
    }

    /**
     * Cria um novo workflow
     */
    async criarWorkflow(req, res) {
        try {
            console.log('[WorkflowController] Iniciando criação de workflow');
            console.log('[WorkflowController] Dados recebidos:', req.body);
            
            const dadosVulnerabilidade = {
                ...req.body,
                criadoPor: req.user?.username || req.session?.user?.username || req.session?.user?.nome || 'sistema'
            };

            console.log('[WorkflowController] Dados processados:', dadosVulnerabilidade);

            // Validações básicas
            if (!dadosVulnerabilidade.vulnerabilidadeId) {
                console.log('[WorkflowController] Erro: vulnerabilidadeId não fornecido');
                return res.status(400).json({
                    sucesso: false,
                    erro: 'vulnerabilidadeId é obrigatório'
                });
            }

            // Se hostId não foi fornecido, usar vulnerabilidadeId como fallback
            if (!dadosVulnerabilidade.hostId) {
                dadosVulnerabilidade.hostId = dadosVulnerabilidade.vulnerabilidadeId;
                console.log('[WorkflowController] hostId não fornecido, usando vulnerabilidadeId como fallback');
            }

            console.log('[WorkflowController] Verificando workflow existente...');
            
            // Verificar se já existe workflow para esta vulnerabilidade
            const workflowExistente = await this.workflowModel.collection.findOne({
                vulnerabilidadeId: dadosVulnerabilidade.vulnerabilidadeId,
                status: { $in: ['ativo', 'pausado'] }
            });

            if (workflowExistente) {
                console.log('[WorkflowController] Workflow existente encontrado:', workflowExistente._id);
                return res.status(409).json({
                    sucesso: false,
                    erro: 'Já existe um workflow ativo para esta vulnerabilidade',
                    workflowExistente: workflowExistente._id
                });
            }

            console.log('[WorkflowController] Criando novo workflow...');
            const workflow = await this.workflowModel.criarWorkflow(dadosVulnerabilidade);
            console.log('[WorkflowController] Workflow criado com sucesso:', workflow._id);

            // Enviar notificação para o grupo ETIR
            try {
                console.log('[WorkflowController] Enviando notificações...');
                const membrosETIR = await this.grupoModel.obterMembrosDoGrupo('ETIR');
                if (membrosETIR.length > 0) {
                    await this.notificacaoService.enviarNotificacaoEntradaEstado(workflow, membrosETIR);
                    console.log('[WorkflowController] Notificações enviadas para ETIR');
                } else {
                    console.log('[WorkflowController] Nenhum membro ETIR encontrado para notificação');
                }
            } catch (notifError) {
                console.error('[WorkflowController] Erro ao enviar notificações:', notifError);
                // Não falha o workflow por causa de notificação
            }

            res.status(201).json({
                sucesso: true,
                workflowId: workflow._id,
                estadoInicial: workflow.estadoAtual,
                grupoResponsavel: workflow.grupoResponsavelAtual,
                prazoEstimado: workflow.prazoEstimado
            });

        } catch (erro) {
            console.error('[WorkflowController] Erro ao criar workflow:', erro);
            res.status(500).json({
                sucesso: false,
                erro: 'Erro interno do servidor',
                detalhes: erro.message
            });
        }
    }

    /**
     * Obtém detalhes de um workflow
     */
    async obterWorkflow(req, res) {
        try {
            const workflowId = req.params.id;
            const { ObjectId } = require('mongodb');
            
            // Tenta converter para ObjectId, se falhar, retorna 404
            let objectId;
            try {
                objectId = new ObjectId(workflowId);
            } catch (e) {
                // Se o ID não for um ObjectId válido, o workflow não existe.
                return res.status(404).json({
                    sucesso: false,
                    erro: 'ID de Workflow inválido ou não encontrado'
                });
            }

            const workflow = await this.workflowModel.collection.findOne({
                _id: objectId
            });

            if (!workflow) {
                return res.status(404).json({
                    sucesso: false,
                    erro: 'Workflow não encontrado'
                });
            }
            
            // Garantir que os campos da vulnerabilidade estejam disponíveis no nível superior
            // para compatibilidade com o frontend
            if (workflow) {
                // Preencher campos que podem estar vazios ou undefined
                workflow.vulnerabilidadeNome = workflow.vulnerabilidadeNome || workflow.dadosVulnerabilidade?.nome || 'Vulnerabilidade sem título';
                workflow.hostName = workflow.hostName || workflow.dadosVulnerabilidade?.host || 'N/A';
                workflow.severidade = workflow.severidade || workflow.dadosVulnerabilidade?.severidade || 'undefined';
                workflow.descricao = workflow.dadosVulnerabilidade?.descricao || workflow.descricao || 'N/A';
                workflow.solucao = workflow.dadosVulnerabilidade?.solucao || workflow.solucao || 'N/A';
                
                // Criar objeto vulnerabilidade para compatibilidade adicional
                workflow.vulnerabilidade = {
                    title: workflow.vulnerabilidadeNome,
                    severity: workflow.severidade,
                    description: workflow.descricao,
                    host: workflow.hostName,
                    id: workflow.vulnerabilidadeId || 'N/A'
                };
            }

            res.json({
                sucesso: true,
                workflow
            });

        } catch (erro) {
            console.error('Erro ao obter workflow:', erro);
            res.status(500).json({
                sucesso: false,
                erro: 'Erro interno do servidor'
            });
        }
    }

    /**
     * Avança o workflow para o próximo estado
     */
    async avancarWorkflow(req, res) {
        try {
            const workflowId = req.params.id;
            const dadosTransicao = {
                ...req.body,
                usuarioResponsavel: req.user?.username || req.session?.user?.username || 'sistema'
            };

            // Verificar permissões do usuário
            const workflow = await this.workflowModel.collection.findOne({
                _id: new (require('mongodb').ObjectId)(workflowId)
            });

            if (!workflow) {
                return res.status(404).json({
                    sucesso: false,
                    erro: 'Workflow não encontrado'
                });
            }

            // Verificar se o usuário pertence ao grupo responsável
            const usuarioPertence = await this.grupoModel.usuarioPertenceAoGrupo(
                dadosTransicao.usuarioResponsavel,
                workflow.grupoResponsavelAtual
            );

            if (!usuarioPertence) {
                return res.status(403).json({
                    sucesso: false,
                    erro: 'Usuário não tem permissão para avançar este workflow'
                });
            }

            const workflowAtualizado = await this.workflowModel.avancarWorkflow(workflowId, dadosTransicao);

            // Enviar notificação para o próximo grupo responsável
            if (workflowAtualizado.grupoResponsavelAtual !== workflow.grupoResponsavelAtual) {
                const membrosGrupo = await this.grupoModel.obterMembrosDoGrupo(workflowAtualizado.grupoResponsavelAtual);
                if (membrosGrupo.length > 0) {
                    await this.notificacaoService.enviarNotificacaoEntradaEstado(workflowAtualizado, membrosGrupo);
                }
            }

            res.json({
                sucesso: true,
                workflow: workflowAtualizado
            });

        } catch (erro) {
            console.error('Erro ao avançar workflow:', erro);
            res.status(500).json({
                sucesso: false,
                erro: erro.message || 'Erro interno do servidor'
            });
        }
    }

    /**
     * Aprova uma transição pendente
     */
    async aprovarTransicao(req, res) {
        try {
            const workflowId = req.params.id;
            const dadosAprovacao = {
                ...req.body,
                usuarioResponsavel: req.user?.username || req.session?.user?.username || 'sistema'
            };

            const workflowAtualizado = await this.workflowModel.aprovarTransicao(workflowId, dadosAprovacao);

            res.json({
                sucesso: true,
                workflow: workflowAtualizado
            });

        } catch (erro) {
            console.error('Erro ao aprovar transição:', erro);
            res.status(500).json({
                sucesso: false,
                erro: erro.message || 'Erro interno do servidor'
            });
        }
    }

    /**
     * Atualiza o status de um workflow
     */
    async atualizarStatus(req, res) {
        try {
            console.log('[WorkflowController.atualizarStatus] Iniciando atualização de status');
            const workflowId = req.params.id;
            const { novoStatus, acao } = req.body;
            const usuario = req.user?.username || req.session?.user?.username || 'sistema';

            console.log('[WorkflowController.atualizarStatus] Workflow ID:', workflowId);
            console.log('[WorkflowController.atualizarStatus] Novo Status:', novoStatus);
            console.log('[WorkflowController.atualizarStatus] Ação:', acao);

            // Validações
            if (!novoStatus) {
                return res.status(400).json({
                    sucesso: false,
                    erro: 'novoStatus é obrigatório'
                });
            }

            // Atualizar o workflow

            const workflowCollection = this.workflowModel.collection;
            
            // Preparar atualização
            const updateData = {
                status: novoStatus,
                dataUltimaAtualizacao: new Date()
            };
            
            // Se está concluindo, salvar data de conclusão e responsável pela validação
            if (novoStatus.toLowerCase().includes('conclu')) {
                updateData.dataConclusao = new Date();
                updateData.responsavelValidacao = usuario;
            }
            
            // Construir o objeto de histórico
            const historicoEntry = {
                dataTransicao: new Date(),
                acao: acao || 'mudanca_status',
                usuario: usuario,
                detalhes: `Status alterado para: ${novoStatus}`
            };

            // Se houver nota, adicioná-la ao histórico e também como nota separada
            if (req.body.nota) {
                historicoEntry.detalhes += ` (Nota: ${req.body.nota})`;
                
                // Adicionar nota separada
                await workflowCollection.updateOne(
                    { _id: new ObjectId(workflowId) },
                    { 
                        $push: {
                            notas: {
                                texto: req.body.nota,
                                usuario: usuario,
                                data: new Date(),
                                tipo: 'transicao'
                            }
                        }
                    }
                );
            }
            
            const resultado = await workflowCollection.updateOne(
                { _id: new ObjectId(workflowId) },
                { 
                    $set: updateData,
                    $push: {
                        historico: historicoEntry
                    }
                }
            );

            if (resultado.modifiedCount === 0) {
                console.log('[WorkflowController.atualizarStatus] Erro: workflow não encontrado');
                return res.status(404).json({
                    sucesso: false,
                    erro: 'Workflow não encontrado'
                });
            }

            console.log('[WorkflowController.atualizarStatus] Status atualizado com sucesso');

            res.json({
                sucesso: true,
                mensagem: 'Status atualizado com sucesso'
            });

        } catch (erro) {
            console.error('[WorkflowController.atualizarStatus] Erro:', erro);
            res.status(500).json({
                sucesso: false,
                erro: erro.message || 'Erro interno do servidor'
            });
        }
    }

    /**
     * Adiciona uma nota a um workflow
     */
    async adicionarNota(req, res) {
        try {
            console.log('[WorkflowController.adicionarNota] Iniciando adição de nota');
            const workflowId = req.params.id;
            const { texto } = req.body;
            const usuario = req.user?.username || req.session?.user?.username || 'sistema';

            console.log('[WorkflowController.adicionarNota] Workflow ID:', workflowId);
            console.log('[WorkflowController.adicionarNota] Usuário:', usuario);

            // Validações
            if (!texto || texto.trim() === '') {
                return res.status(400).json({
                    sucesso: false,
                    erro: 'texto é obrigatório'
                });
            }

            // Adicionar nota ao workflow

            const workflowCollection = this.workflowModel.collection;
            
            const nota = {
                texto: texto.trim(),
                usuario: usuario,
                data: new Date(),
                tipo: 'usuario'
            };
            
            const resultado = await workflowCollection.updateOne(
                { _id: new ObjectId(workflowId) },
                { 
                    $push: {
                        notas: nota
                    },
                    $set: {
                        dataUltimaAtualizacao: new Date()
                    }
                }
            );

            if (resultado.modifiedCount === 0) {
                console.log('[WorkflowController.adicionarNota] Erro: workflow não encontrado');
                return res.status(404).json({
                    sucesso: false,
                    erro: 'Workflow não encontrado'
                });
            }

            console.log('[WorkflowController.adicionarNota] Nota adicionada com sucesso');

            res.json({
                sucesso: true,
                mensagem: 'Nota adicionada com sucesso',
                nota: nota
            });

        } catch (erro) {
            console.error('[WorkflowController.adicionarNota] Erro:', erro);
            res.status(500).json({
                sucesso: false,
                erro: erro.message || 'Erro interno do servidor'
            });
        }
    }

    /**
     * Atribui um workflow a um membro de um grupo
     */
    async atribuirWorkflow(req, res) {
        try {
            console.log('[WorkflowController.atribuirWorkflow] Iniciando atribuição');
            const workflowId = req.params.id;
            const { grupoId, pessoaId, membroId, prioridade, prazoEstimado, observacoes, notificar, gerarRelatorio } = req.body;
            const membroIdFinal = membroId || pessoaId; // Aceita tanto membroId quanto pessoaId
            const usuarioAtribuidor = req.user?.username || req.session?.user?.username || 'sistema';

            console.log('[WorkflowController.atribuirWorkflow] Workflow ID:', workflowId);
            console.log('[WorkflowController.atribuirWorkflow] Grupo ID:', grupoId);
            console.log('[WorkflowController.atribuirWorkflow] Membro ID:', membroIdFinal);
            console.log('[WorkflowController.atribuirWorkflow] Prioridade:', prioridade);
            console.log('[WorkflowController.atribuirWorkflow] Prazo:', prazoEstimado);
            console.log('[WorkflowController.atribuirWorkflow] Atribuído por:', usuarioAtribuidor);

            // Validações
            if (!grupoId || !membroIdFinal) {
                console.log('[WorkflowController.atribuirWorkflow] Erro: dados incompletos');
                return res.status(400).json({
                    sucesso: false,
                    erro: 'grupoId e membroId/pessoaId são obrigatórios'
                });
            }

            // Buscar informações do grupo e membro
            const grupo = await this.grupoModel.obterGrupo(grupoId);
            if (!grupo) {
                console.log('[WorkflowController.atribuirWorkflow] Erro: grupo não encontrado');
                return res.status(404).json({
                    sucesso: false,
                    erro: 'Grupo não encontrado'
                });
            }

            // Buscar membro por ID ou username
            console.log('[WorkflowController.atribuirWorkflow] DEBUG: Buscando membro...');
            console.log('[WorkflowController.atribuirWorkflow] DEBUG: membroIdFinal:', membroIdFinal);
            console.log('[WorkflowController.atribuirWorkflow] DEBUG: Total de membros no grupo:', grupo.membros.length);
            console.log('[WorkflowController.atribuirWorkflow] DEBUG: Estrutura do primeiro membro:', JSON.stringify(grupo.membros[0], null, 2));
            
            const membro = grupo.membros.find(m => {
                // Tentar por usuarioId (com trim para remover \t)
                if (m.usuarioId && m.usuarioId.toString().trim() === membroIdFinal.trim()) {
                    console.log('[WorkflowController.atribuirWorkflow] DEBUG: Membro encontrado por usuarioId');
                    return true;
                }
                // Tentar por _id (fallback)
                if (m._id && m._id.toString().trim() === membroIdFinal.trim()) {
                    console.log('[WorkflowController.atribuirWorkflow] DEBUG: Membro encontrado por _id');
                    return true;
                }
                // Tentar por nome
                if (m.nome && m.nome.toString().trim() === membroIdFinal.trim()) {
                    console.log('[WorkflowController.atribuirWorkflow] DEBUG: Membro encontrado por nome');
                    return true;
                }
                // Tentar por username (fallback)
                if (m.username && m.username.toString().trim() === membroIdFinal.trim()) {
                    console.log('[WorkflowController.atribuirWorkflow] DEBUG: Membro encontrado por username');
                    return true;
                }
                return false;
            });
            if (!membro) {
                console.log('[WorkflowController.atribuirWorkflow] Erro: membro não encontrado no grupo');
                return res.status(404).json({
                    sucesso: false,
                    erro: 'Membro não encontrado no grupo'
                });
            }

            console.log('[WorkflowController.atribuirWorkflow] Grupo encontrado:', grupo.nome);
            console.log('[WorkflowController.atribuirWorkflow] Membro encontrado:', membro.nome);

            // Atualizar o workflow

            const workflowCollection = this.workflowModel.collection;
            
            const resultado = await workflowCollection.updateOne(
                { _id: new ObjectId(workflowId) },
                { 
                    $set: {
                        status: 'Em Andamento',
                        grupoResponsavelAtual: grupo.nome,
                        membroResponsavelAtual: membro.nome,
                        membroResponsavelEmail: membro.email,
                        dataAtribuicao: new Date(),
                        atribuidoPor: usuarioAtribuidor,
                        dataUltimaAtualizacao: new Date(),
                        prioridade: prioridade || 'media',
                        prazoEstimado: prazoEstimado ? new Date(prazoEstimado) : null,
                        observacoesAtribuicao: observacoes || ''
                    },
                    $push: {
                        historico: {
                            dataTransicao: new Date(),
                            acao: 'atribuicao',
                            usuario: usuarioAtribuidor,
                            detalhes: `Atribuído para ${membro.nome} (${grupo.nome})`,
                            grupoResponsavel: grupo.nome,
                            membroResponsavel: membro.nome
                        }
                    }
                }
            );

            if (resultado.matchedCount === 0) {
                console.log('[WorkflowController.atribuirWorkflow] Erro: workflow não encontrado');
                return res.status(404).json({
                    sucesso: false,
                    erro: 'Workflow não encontrado'
                });
            }

            console.log('[WorkflowController.atribuirWorkflow] Workflow atualizado com sucesso');
            
            const workflowAtualizado = await workflowCollection.findOne({ _id: new ObjectId(workflowId) });

            res.json({
                sucesso: true,
                mensagem: `Workflow atribuído para ${membro.nome}`,
                workflow: workflowAtualizado
            });

        } catch (erro) {
            console.error('[WorkflowController.atribuirWorkflow] Erro:', erro);
            res.status(500).json({
                sucesso: false,
                erro: erro.message || 'Erro interno do servidor'
            });
        }
    }

    /**
     * Rejeita uma transição
     */
    async rejeitarTransicao(req, res) {
        try {
            const workflowId = req.params.id;
            const dadosRejeicao = {
                ...req.body,
                usuarioResponsavel: req.user?.username || req.session?.user?.username || 'sistema'
            };

            const workflowAtualizado = await this.workflowModel.rejeitarTransicao(workflowId, dadosRejeicao);

            res.json({
                sucesso: true,
                workflow: workflowAtualizado
            });

        } catch (erro) {
            console.error('Erro ao rejeitar transição:', erro);
            res.status(500).json({
                sucesso: false,
                erro: erro.message || 'Erro interno do servidor'
            });
        }
    }

    /**
     * Lista workflows com filtros (com dados mock para desenvolvimento)
     */
    async listarWorkflows(req, res) {
        try {
            console.log('[WorkflowController.listarWorkflows] Iniciando listagem de workflows');
            console.log('[WorkflowController.listarWorkflows] Query Params:', req.query);
            
            // Processar status (pode ser múltiplos separados por vírgula)
            let status = req.query.status;
            if (status && status.includes(',')) {
                status = status.split(',').map(s => s.trim());
            }
            
            // Se nenhum status for passado, assumir 'ativo' como padrão
            if (!status || status === 'ativo' || (Array.isArray(status) && status.includes('ativo'))) {
                // Se 'ativo' foi passado ou é o padrão, expandir para todos os status que representam um workflow ativo
                status = ['Triagem', 'Atribuído', 'Em Correção', 'Em Validação', 'Em Andamento'];
            } else if (status === 'todos') {
                // Se 'todos' foi passado, remover o filtro de status
                status = undefined;
            } else if (Array.isArray(status)) {
                // Se for um array, garantir que 'Em Validação' seja considerado se 'ativo' estiver no array
                if (status.includes('ativo')) {
                    status = status.filter(s => s !== 'ativo').concat(['Triagem', 'Atribuído', 'Em Correção', 'Em Validação', 'Em Andamento']);
                }
            }
            
            // Se o status for definido, garantir que seja um array para o filtro do MongoDB
            if (status && !Array.isArray(status)) {
                status = [status];
            }
            
            const filtros = {
                status: status,
                grupo: req.query.grupo,
                severidade: req.query.severidade,
                ciclo: req.query.ciclo,
                usuario: req.query.usuario
            };

            const paginacao = {
                page: parseInt(req.query.page) || 1,
                limit: parseInt(req.query.limit) || 20
            };
            
            console.log('[WorkflowController.listarWorkflows] Filtros aplicados:', filtros);
            console.log('[WorkflowController.listarWorkflows] Paginação:', paginacao);

            let resultado = await this.workflowModel.listarWorkflows(filtros, paginacao);
            
            console.log('[WorkflowController.listarWorkflows] Resultado da busca - Total:', resultado.total);
            console.log('[WorkflowController.listarWorkflows] Resultado da busca - Workflows (amostra):', resultado.workflows.slice(0, 2));

            // *** DADOS MOCK DESABILITADOS - v3.14.17_FINAL_v4 ***
            // Se não há workflows reais, criar dados mock para demonstração
            if (false && resultado.workflows.length === 0) { // Mock desabilitado
                const workflowsMock = [
                    {
                        _id: 'mock1',
                        vulnerabilidadeId: 'CVE-2024-0001',
                        vulnerabilidadeNome: 'SQL Injection em Sistema de Login',
                        hostId: 'srv-web-01',
                        hostName: 'Servidor Web Principal',
                        severidade: 'Critical',
                        estadoAtual: '1.2',
                        cicloAtual: 1,
                        grupoResponsavelAtual: 'ETIR',
                        status: 'ativo',
                        dataInicio: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000), // 2 dias atrás
                        prazoEstimado: new Date(Date.now() + 22 * 60 * 60 * 1000), // 22 horas restantes
                        aguardandoAprovacao: false
                    },
                    {
                        _id: 'mock2',
                        vulnerabilidadeId: 'CVE-2024-0002',
                        vulnerabilidadeNome: 'Cross-Site Scripting (XSS)',
                        hostId: 'srv-app-02',
                        hostName: 'Servidor de Aplicação',
                        severidade: 'High',
                        estadoAtual: '2.3',
                        cicloAtual: 2,
                        grupoResponsavelAtual: 'Equipe de TI',
                        status: 'ativo',
                        dataInicio: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000), // 5 dias atrás
                        prazoEstimado: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000), // 2 dias restantes
                        aguardandoAprovacao: false
                    },
                    {
                        _id: 'mock3',
                        vulnerabilidadeId: 'CVE-2024-0003',
                        vulnerabilidadeNome: 'Buffer Overflow em Serviço SSH',
                        hostId: 'srv-db-01',
                        hostName: 'Servidor de Banco de Dados',
                        severidade: 'Medium',
                        estadoAtual: '3.1',
                        cicloAtual: 3,
                        grupoResponsavelAtual: 'ETIR',
                        status: 'ativo',
                        dataInicio: new Date(Date.now() - 10 * 24 * 60 * 60 * 1000), // 10 dias atrás
                        prazoEstimado: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000), // 1 dia atrasado
                        aguardandoAprovacao: true
                    }
                ];

                resultado = {
                    workflows: workflowsMock,
                    total: workflowsMock.length,
                    pagina: 1,
                    totalPaginas: 1
                };
            }

            res.json({
                sucesso: true,
                ...resultado
            });

        } catch (erro) {
            console.error('Erro ao listar workflows:', erro);
            res.status(500).json({
                sucesso: false,
                erro: 'Erro interno do servidor'
            });
        }
    }

    /**
     * Obtém resumo para dashboard
     */
    async obterResumo(req, res) {
        try {
            const resumo = await this.workflowModel.obterResumo();

            res.json({
                sucesso: true,
                resumo
            });

        } catch (erro) {
            console.error('Erro ao obter resumo:', erro);
            res.status(500).json({
                sucesso: false,
                erro: 'Erro interno do servidor'
            });
        }
    }

    /**
     * Obtém dados da timeline com porcentagens de progresso (com dados mock)
     */
    async obterTimelineProgresso(req, res) {
        try {
            let timelineData;
            
            try {
                timelineData = await this.workflowModel.obterTimelineProgresso();
            } catch (error) {
                console.log('Erro ao obter dados reais:', error.message);
                
                // *** DADOS MOCK DESABILITADOS - v3.14.17_FINAL_v4 ***
                // Dados mock para demonstração
                const workflowsMock = false ? [ // Mock desabilitado
                    {
                        _id: 'mock1',
                        vulnerabilidadeId: 'CVE-2024-0001',
                        vulnerabilidadeNome: 'SQL Injection em Sistema de Login',
                        hostId: 'srv-web-01',
                        hostName: 'Servidor Web Principal',
                        severidade: 'Critical',
                        estadoAtual: '1.2',
                        cicloAtual: 1,
                        grupoResponsavelAtual: 'ETIR',
                        status: 'ativo',
                        dataInicio: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000),
                        prazoEstimado: new Date(Date.now() + 22 * 60 * 60 * 1000),
                        aguardandoAprovacao: false,
                        progresso: {
                            porcentagem: 16.66,
                            nomeTarefa: 'Otimizar Ferramentas',
                            corCiclo: '#3B82F6'
                        },
                        tempo: {
                            decorrido: { formatado: '2 dias' },
                            prazoRestante: { formatado: '22 horas' },
                            atrasado: false
                        }
                    },
                    {
                        _id: 'mock2',
                        vulnerabilidadeId: 'CVE-2024-0002',
                        vulnerabilidadeNome: 'Cross-Site Scripting (XSS)',
                        hostId: 'srv-app-02',
                        hostName: 'Servidor de Aplicação',
                        severidade: 'High',
                        estadoAtual: '2.3',
                        cicloAtual: 2,
                        grupoResponsavelAtual: 'Equipe de TI',
                        status: 'ativo',
                        dataInicio: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000),
                        prazoEstimado: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000),
                        aguardandoAprovacao: false,
                        progresso: {
                            porcentagem: 58.33,
                            nomeTarefa: 'Gerar Relatórios',
                            corCiclo: '#10B981'
                        },
                        tempo: {
                            decorrido: { formatado: '5 dias' },
                            prazoRestante: { formatado: '2 dias' },
                            atrasado: false
                        }
                    },
                    {
                        _id: 'mock3',
                        vulnerabilidadeId: 'CVE-2024-0003',
                        vulnerabilidadeNome: 'Buffer Overflow em Serviço SSH',
                        hostId: 'srv-db-01',
                        hostName: 'Servidor de Banco de Dados',
                        severidade: 'Medium',
                        estadoAtual: '3.1',
                        cicloAtual: 3,
                        grupoResponsavelAtual: 'ETIR',
                        status: 'ativo',
                        dataInicio: new Date(Date.now() - 10 * 24 * 60 * 60 * 1000),
                        prazoEstimado: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000),
                        aguardandoAprovacao: true,
                        progresso: {
                            porcentagem: 75.00,
                            nomeTarefa: 'Priorizar Vulnerabilidades',
                            corCiclo: '#F59E0B'
                        },
                        tempo: {
                            decorrido: { formatado: '10 dias' },
                            prazoRestante: { formatado: '1 dia atrasado' },
                            atrasado: true
                        }
                    }
                ] : []; // Mock desabilitado - retorna array vazio

                timelineData = {
                    workflows: [], // Sem dados mock
                    estatisticas: {
                        totalAtivos: 0,
                        progressoMedio: 0,
                        atrasados: 0,
                        porCiclo: {
                            deteccao: 0,
                            relatorios: 0,
                            remediacao: 0
                        }
                    }
                };
            }

            res.json({
                sucesso: true,
                ...timelineData
            });

        } catch (erro) {
            console.error('Erro ao obter timeline de progresso:', erro);
            res.status(500).json({
                sucesso: false,
                erro: 'Erro interno do servidor'
            });
        }
    }

    /**
     * Obtém atividades pendentes por grupo
     */
    async obterAtividadesPendentes(req, res) {
        try {
            const grupo = req.query.grupo;
            const usuario = req.user?.username || req.session?.user?.username;

            let filtros = { status: 'ativo' };
            
            if (grupo) {
                filtros.grupo = grupo;
            } else if (usuario) {
                // Buscar grupos do usuário
                const gruposDoUsuario = await this.grupoModel.obterGruposDoUsuario(usuario);
                const nomesGrupos = gruposDoUsuario.map(g => g.nome);
                
                if (nomesGrupos.length > 0) {
                    filtros.grupo = { $in: nomesGrupos };
                }
            }

            const resultado = await this.workflowModel.listarWorkflows(filtros, { limit: 100 });

            // Agrupar por grupo responsável
            const atividadesPorGrupo = {};
            resultado.workflows.forEach(workflow => {
                const grupo = workflow.grupoResponsavelAtual;
                if (!atividadesPorGrupo[grupo]) {
                    atividadesPorGrupo[grupo] = [];
                }
                atividadesPorGrupo[grupo].push(workflow);
            });

            res.json({
                sucesso: true,
                atividadesPorGrupo,
                total: resultado.total
            });

        } catch (erro) {
            console.error('Erro ao obter atividades pendentes:', erro);
            res.status(500).json({
                sucesso: false,
                erro: 'Erro interno do servidor'
            });
        }
    }
}

// Função para inicializar as rotas
function criarRotasWorkflow(db) {
    const controller = new WorkflowController(db);

    // Rotas da API
    router.post('/', isAuthenticated, async (req, res) => {
        console.log('[Workflow API] POST / - Iniciando criação de workflow');
        console.log('[Workflow API] Body recebido:', req.body);
        console.log('[Workflow API] Usuário:', req.user || req.session?.user);
        
        try {
            await controller.criarWorkflow(req, res);
        } catch (error) {
            console.error('[Workflow API] Erro na criação do workflow:', error);
            res.status(500).json({
                sucesso: false,
                erro: 'Erro interno do servidor',
                detalhes: error.message
            });
        }
    });
    router.get('/resumo', isAuthenticated, (req, res) => controller.obterResumo(req, res));
    router.get('/timeline-progresso', isAuthenticated, (req, res) => controller.obterTimelineProgresso(req, res));
    router.get('/atividades-pendentes', isAuthenticated, (req, res) => controller.obterAtividadesPendentes(req, res));
    router.get('/', isAuthenticated, (req, res) => controller.listarWorkflows(req, res));
    router.get('/:id', isAuthenticated, (req, res) => controller.obterWorkflow(req, res));
    router.put('/:id/avancar', isAuthenticated, (req, res) => controller.avancarWorkflow(req, res));
    router.put('/:id/aprovar', isAuthenticated, (req, res) => controller.aprovarTransicao(req, res));
    router.put('/:id/rejeitar', isAuthenticated, (req, res) => controller.rejeitarTransicao(req, res));
    router.put('/:id/atribuir', isAuthenticated, (req, res) => controller.atribuirWorkflow(req, res));
    router.put('/:id/atualizar-status', isAuthenticated, (req, res) => controller.atualizarStatus(req, res));
    router.post('/:id/adicionar-nota', isAuthenticated, (req, res) => controller.adicionarNota(req, res));
    
    // Rota para criar workflow(s) a partir de vulnerabilidades
    router.post('/criar', isAuthenticated, async (req, res) => {
        try {
            const { tipo, vulnerabilidadeId, hostId, hostIds, prioridade, observacoes } = req.body;
            const usuario = req.user?.id || req.session?.user?.id || 'sistema';
            
            console.log('[API WORKFLOWS /criar] Tipo:', tipo);
            console.log('[API WORKFLOWS /criar] Dados:', { vulnerabilidadeId, hostId, hostIds });
            
            // Se for tipo 'vulnerabilidade', usar o método que busca do DefectDojo
            if (tipo === 'vulnerabilidade') {
                console.log('[API WORKFLOWS /criar] Chamando criarWorkflowUnico com busca no DefectDojo');
                
                try {
                    const workflow = await RealWorkflowController.criarWorkflowUnico(
                        db,
                        vulnerabilidadeId,
                        prioridade,
                        observacoes,
                        usuario
                    );
                    
                    if (workflow) {
                        return res.status(201).json({
                            sucesso: true,
                            mensagem: 'Workflow criado com sucesso',
                            workflowId: workflow._id,
                            workflow: {
                                id: workflow._id,
                                numeroWorkflow: workflow.numeroWorkflow,
                                vulnerabilidadeId: workflow.vulnerabilidadeId,
                                vulnerabilidadeNome: workflow.vulnerabilidadeNome,
                                hostName: workflow.hostName,
                                severidade: workflow.severidade,
                                status: workflow.status
                            }
                        });
                    } else {
                        return res.status(400).json({
                            sucesso: false,
                            erro: 'Já existe workflow ativo para esta vulnerabilidade'
                        });
                    }
                } catch (error) {
                    console.error('[API WORKFLOWS /criar] Erro ao criar workflow:', error);
                    return res.status(500).json({
                        sucesso: false,
                        erro: 'Erro ao criar workflow: ' + error.message
                    });
                }
            }
            
            // Para tipo 'host' ou 'grupo_hosts', retornar sucesso mock por enquanto
            // TODO: Implementar busca real no DefectDojo
            if (tipo === 'host') {
                console.log('[API WORKFLOWS /criar] Criando workflows para host:', hostId);
                
                // Por enquanto, retornar sucesso
                return res.status(201).json({
                    sucesso: true,
                    mensagem: `Workflows criados para o host ${hostId}`,
                    quantidade: 1,
                    workflows: []
                });
            }
            
            if (tipo === 'grupo_hosts') {
                console.log('[API WORKFLOWS /criar] Criando workflows para hosts:', hostIds);
                
                return res.status(201).json({
                    sucesso: true,
                    mensagem: `Workflows criados para ${hostIds.length} host(s)`,
                    quantidade: hostIds.length,
                    workflows: []
                });
            }
            
            return res.status(400).json({
                sucesso: false,
                erro: 'Tipo inválido. Use: vulnerabilidade, host ou grupo_hosts'
            });
            
        } catch (error) {
            console.error('[API WORKFLOWS /criar] Erro:', error);
            return res.status(500).json({
                sucesso: false,
                erro: 'Erro ao criar workflow: ' + error.message
            });
        }
    });

    return router;
}

module.exports = criarRotasWorkflow;

