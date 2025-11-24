const express = require('express');
const router = express.Router();
const { isAuthenticated, isAtivo } = require('../middlewares/auth');
const WorkflowModel = require('../models/WorkflowModel');

/**
 * Criar rotas de workflows (novo módulo reformulado)
 */
function criarRotasWorkflowsNovo(db) {
    const workflowModel = new WorkflowModel(db);

    /**
     * GET /workflows
     * Dashboard principal de workflows (Kanban + Lista)
     */
    router.get('/', isAuthenticated, isAtivo, async (req, res) => {
        try {
            res.render('workflows/index', {
                title: 'Workflows de Correção',
                activePage: 'workflows',
                user: req.user || req.session.user
            });
        } catch (error) {
            console.error('[Workflows] Erro ao carregar dashboard:', error);
            res.status(500).render('error', {
                title: 'Erro',
                activePage: '',
                message: 'Erro ao carregar dashboard de workflows',
                error: process.env.NODE_ENV === 'development' ? error : {}
            });
        }
    });

    /**
     * GET /workflows/novo
     * Formulário para criar novo workflow
     */
    router.get('/novo', isAuthenticated, isAtivo, async (req, res) => {
        try {
            // Buscar vulnerabilidades disponíveis (que não têm workflow ativo)
            const vulnerabilidades = []; // TODO: Implementar busca de vulnerabilidades

            res.render('workflows/novo', {
                title: 'Novo Workflow',
                activePage: 'workflows',
                user: req.user || req.session.user,
                vulnerabilidades
            });
        } catch (error) {
            console.error('[Workflows] Erro ao carregar formulário:', error);
            res.status(500).render('error', {
                title: 'Erro',
                activePage: '',
                message: 'Erro ao carregar formulário',
                error: process.env.NODE_ENV === 'development' ? error : {}
            });
        }
    });

    /**
     * GET /workflows/:id
     * Detalhes de um workflow específico
     */
    router.get('/:id', isAuthenticated, isAtivo, async (req, res) => {
        try {
            const workflowId = req.params.id;
            
            // Buscar workflow
            const workflow = await workflowModel.obterWorkflowPorId(workflowId);

            if (!workflow) {
                return res.status(404).render('404', {
                    title: 'Workflow Não Encontrado',
                    activePage: '',
                    message: 'O workflow solicitado não foi encontrado'
                });
            }

            res.render('workflows/detalhes', {
                title: `Workflow ${workflow.numeroWorkflow || workflowId}`,
                activePage: 'workflows',
                user: req.user || req.session.user,
                workflow
            });
        } catch (error) {
            console.error('[Workflows] Erro ao carregar detalhes:', error);
            res.status(500).render('error', {
                title: 'Erro',
                activePage: '',
                message: 'Erro ao carregar detalhes do workflow',
                error: process.env.NODE_ENV === 'development' ? error : {}
            });
        }
    });

    /**
     * POST /workflows
     * Criar novo workflow
     */
    router.post('/', isAuthenticated, isAtivo, async (req, res) => {
        try {
            const dadosWorkflow = {
                ...req.body,
                criadoPor: req.user?.username || req.session?.user?.username || 'sistema'
            };

            const workflow = await workflowModel.criarWorkflow(dadosWorkflow);

            res.redirect(`/workflows/${workflow._id}`);
        } catch (error) {
            console.error('[Workflows] Erro ao criar workflow:', error);
            req.flash('error', 'Erro ao criar workflow');
            res.redirect('/workflows/novo');
        }
    });

    return router;
}

module.exports = criarRotasWorkflowsNovo;

