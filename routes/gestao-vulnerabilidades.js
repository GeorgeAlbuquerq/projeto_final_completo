const express = require('express');
const router = express.Router();
const { isAuthenticated } = require('../middlewares/auth');
const GestaoVulnerabilidadesController = require('../controllers/GestaoVulnerabilidadesController');

// Inicializar controller (será injetado o DB via app.js)
let controller;

router.use((req, res, next) => {
    if (!controller) {
        const db = req.app.locals.db;
        if (!db) {
            console.error('[GestaoVuln] ERRO: Database não encontrado em req.app.locals.db');
            return res.status(500).json({
                error: 'Erro de configuração do servidor',
                message: 'Database não inicializado'
            });
        }
        controller = new GestaoVulnerabilidadesController(db);
        console.log('[GestaoVuln] Controller inicializado com sucesso');
    }
    next();
});

/**
 * Página principal
 */
router.get('/', isAuthenticated, (req, res) => {
    controller.renderPagina(req, res);
});

/**
 * API: Estatísticas
 */
router.get('/api/stats', isAuthenticated, (req, res) => {
    controller.getEstatisticas(req, res);
});

/**
 * API: Listar workflows
 */
router.get('/api/list', isAuthenticated, (req, res) => {
    controller.listarWorkflows(req, res);
});

/**
 * API: Detalhes de um workflow
 */
router.get('/api/:id', isAuthenticated, (req, res) => {
    controller.getDetalhes(req, res);
});

/**
 * API: Avançar fase
 */
router.post('/api/:id/avancar', isAuthenticated, (req, res) => {
    controller.avancarFase(req, res);
});

/**
 * API: Adicionar nota
 */
router.post('/api/:id/nota', isAuthenticated, (req, res) => {
    controller.adicionarNota(req, res);
});

/**
 * API: Pausar workflow
 */
router.post('/api/:id/pausar', isAuthenticated, (req, res) => {
    controller.pausarWorkflow(req, res);
});

/**
 * API: Retomar workflow
 */
router.post('/api/:id/retomar', isAuthenticated, (req, res) => {
    controller.retomarWorkflow(req, res);
});

module.exports = router;

