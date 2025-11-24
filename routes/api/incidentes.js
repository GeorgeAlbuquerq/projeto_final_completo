const express = require('express');
const router = express.Router();
const { isAuthenticated, isAdmin } = require('../../middlewares/auth');

/**
 * Factory para criar rotas da API de incidentes
 */
function criarRotasAPIIncidentes(db) {
    const IncidentesController = require('../../controllers/IncidentesController');
    const controller = new IncidentesController(db);

    // GET /api/incidentes - Lista todos os incidentes
    router.get('/', isAuthenticated, (req, res) => controller.listarAPI(req, res));

    // GET /api/incidentes/estatisticas - Estatísticas
    router.get('/estatisticas', isAuthenticated, (req, res) => controller.estatisticas(req, res));

    // GET /api/incidentes/:id - Busca incidente por ID
    router.get('/:id', isAuthenticated, (req, res) => controller.buscarAPI(req, res));

    // POST /api/incidentes - Cria novo incidente
    router.post('/', isAuthenticated, (req, res) => controller.criarAPI(req, res));

    // PUT /api/incidentes/:id - Atualiza incidente
    router.put('/:id', isAuthenticated, (req, res) => controller.atualizarAPI(req, res));

    // POST /api/incidentes/:id/avancar-etapa - Avança etapa
    router.post('/:id/avancar-etapa', isAuthenticated, (req, res) => controller.avancarEtapa(req, res));

    // POST /api/incidentes/:id/acao-contencao - Adiciona ação de contenção
    router.post('/:id/acao-contencao', isAuthenticated, (req, res) => controller.adicionarAcaoContencao(req, res));

    // POST /api/incidentes/:id/evidencia - Adiciona evidência
    router.post('/:id/evidencia', isAuthenticated, (req, res) => controller.adicionarEvidencia(req, res));

    // POST /api/incidentes/:id/ioc - Adiciona IOC
    router.post('/:id/ioc', isAuthenticated, (req, res) => controller.adicionarIOC(req, res));

    // POST /api/incidentes/:id/medida-corretiva - Adiciona medida corretiva
    router.post('/:id/medida-corretiva', isAuthenticated, (req, res) => controller.adicionarMedidaCorretiva(req, res));

    // POST /api/incidentes/:id/melhoria - Adiciona melhoria
    router.post('/:id/melhoria', isAuthenticated, (req, res) => controller.adicionarMelhoria(req, res));

    // POST /api/incidentes/:id/notificacao - Adiciona notificação
    router.post('/:id/notificacao', isAuthenticated, (req, res) => controller.adicionarNotificacao(req, res));

    // POST /api/incidentes/:id/fechar - Fecha incidente
    router.post('/:id/fechar', isAuthenticated, (req, res) => controller.fechar(req, res));

    // DELETE /api/incidentes/:id - Deleta incidente
    router.delete('/:id', isAuthenticated, isAdmin, (req, res) => controller.deletar(req, res));

    return router;
}

module.exports = criarRotasAPIIncidentes;

