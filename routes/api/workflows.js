const express = require('express');
const router = express.Router();
const WorkflowController = require('../../controllers/WorkflowController');
const { isAuthenticated } = require('../../middlewares/auth');

// Middleware de autenticação para todas as rotas
router.use(isAuthenticated);

// Listar workflows com filtros
router.get('/', WorkflowController.listarWorkflows);

// Obter resumo para dashboard
router.get('/resumo', WorkflowController.obterResumo);

// Obter workflow específico
router.get('/:id', WorkflowController.obterWorkflow);

// Criar novo workflow
router.post('/', WorkflowController.criarWorkflow);

// Criar workflow(s) a partir de vulnerabilidades (vulnerabilidade, host ou grupo de hosts)
router.post('/criar', WorkflowController.criarWorkflowsVulnerabilidades);

// Avançar workflow para próximo estado
router.post('/:id/avancar', WorkflowController.avancarWorkflow);

// Obter atividades pendentes por grupo
router.get('/atividades-pendentes', WorkflowController.obterAtividadesPendentes);

module.exports = router;
