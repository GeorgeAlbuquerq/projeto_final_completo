const express = require('express');
const router = express.Router();
const GestaoVulnerabilidadesController = require('../controllers/GestaoVulnerabilidadesController');

/**
 * Rotas para Gestão de Vulnerabilidades Simplificada
 */
module.exports = function(db) {
    const controller = new GestaoVulnerabilidadesController(db);

    // ===== PÁGINAS =====

    /**
     * GET /gestao-vulnerabilidades-novo
     * Página principal de gestão
     */
    router.get('/', (req, res) => controller.index(req, res));

    /**
     * GET /gestao-vulnerabilidades-novo/kanban
     * Visualização Kanban
     */
    router.get('/kanban', (req, res) => controller.kanban(req, res));

    /**
     * GET /gestao-vulnerabilidades-novo/:id
     * Detalhes do workflow
     */
    router.get('/:id', (req, res) => controller.detalhes(req, res));

    // ===== API =====

    /**
     * GET /gestao-vulnerabilidades-novo/api/workflows
     * Lista workflows com filtros
     */
    router.get('/api/workflows', (req, res) => controller.apiListar(req, res));

    /**
     * GET /gestao-vulnerabilidades-novo/api/workflows/:id
     * Busca workflow por ID
     */
    router.get('/api/workflows/:id', (req, res) => controller.apiBuscar(req, res));

    /**
     * POST /gestao-vulnerabilidades-novo/api/workflows
     * Cria novo workflow
     */
    router.post('/api/workflows', (req, res) => controller.apiCriar(req, res));

    /**
     * POST /gestao-vulnerabilidades-novo/api/workflows/:id/avancar
     * Avança workflow para próxima fase
     */
    router.post('/api/workflows/:id/avancar', (req, res) => controller.apiAvancar(req, res));

    /**
     * PUT /gestao-vulnerabilidades-novo/api/workflows/:id/fase
     * Atualiza dados de uma fase
     */
    router.put('/api/workflows/:id/fase', (req, res) => controller.apiAtualizarFase(req, res));

    /**
     * POST /gestao-vulnerabilidades-novo/api/workflows/:id/rescan
     * Executa rescan da vulnerabilidade
     */
    router.post('/api/workflows/:id/rescan', (req, res) => controller.apiRescan(req, res));

    /**
     * GET /gestao-vulnerabilidades-novo/api/estatisticas
     * Obtém estatísticas dos workflows
     */
    router.get('/api/estatisticas', (req, res) => controller.apiEstatisticas(req, res));

    /**
     * GET /gestao-vulnerabilidades-novo/api/vulnerabilidades-sem-workflow
     * Lista vulnerabilidades do DefectDojo que não têm workflow
     */
    router.get('/api/vulnerabilidades-sem-workflow', (req, res) => controller.apiVulnerabilidadesSemWorkflow(req, res));

    return router;
};

