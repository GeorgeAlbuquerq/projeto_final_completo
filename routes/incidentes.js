const express = require('express');
const router = express.Router();
const { isAuthenticated, isAdmin } = require('../middlewares/auth');

/**
 * Factory para criar rotas de incidentes com injeção de dependência do DB
 */
function criarRotasIncidentes(db) {
    const IncidentesController = require('../controllers/IncidentesController');
    const controller = new IncidentesController(db);

    // Página principal - Lista de incidentes
    router.get('/', isAuthenticated, (req, res) => controller.listar(req, res));

    // Formulário de novo incidente
    router.get('/novo', isAuthenticated, (req, res) => controller.novoFormulario(req, res));

    // Criar novo incidente
    router.post('/', isAuthenticated, (req, res) => controller.criar(req, res));

    // Detalhes de um incidente
    router.get('/:id', isAuthenticated, (req, res) => controller.detalhes(req, res));

    // Formulário de edição
    router.get('/:id/editar', isAuthenticated, (req, res) => controller.editarFormulario(req, res));

    // Atualizar incidente
    router.post('/:id/atualizar', isAuthenticated, (req, res) => controller.atualizar(req, res));

    // Avançar etapa
    router.post('/:id/avancar-etapa', isAuthenticated, (req, res) => controller.avancarEtapa(req, res));

    // Adicionar ação de contenção
    router.post('/:id/acao-contencao', isAuthenticated, (req, res) => controller.adicionarAcaoContencao(req, res));

    // Adicionar evidência
    router.post('/:id/evidencia', isAuthenticated, (req, res) => controller.adicionarEvidencia(req, res));

    // Adicionar IOC
    router.post('/:id/ioc', isAuthenticated, (req, res) => controller.adicionarIOC(req, res));

    // Adicionar medida corretiva
    router.post('/:id/medida-corretiva', isAuthenticated, (req, res) => controller.adicionarMedidaCorretiva(req, res));

    // Adicionar melhoria
    router.post('/:id/melhoria', isAuthenticated, (req, res) => controller.adicionarMelhoria(req, res));

    // Adicionar notificação
    router.post('/:id/notificacao', isAuthenticated, (req, res) => controller.adicionarNotificacao(req, res));

    // Fechar incidente
    router.post('/:id/fechar', isAuthenticated, (req, res) => controller.fechar(req, res));

    // Deletar incidente (apenas admin)
    router.post('/:id/deletar', isAuthenticated, isAdmin, (req, res) => controller.deletar(req, res));

    return router;
}

module.exports = criarRotasIncidentes;

