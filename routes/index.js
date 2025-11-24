/**
 * Rotas principais da aplicação
 */
const express = require('express');
const router = express.Router();
const { isAuthenticated } = require('../middlewares/auth');

// Rota para a página inicial
router.get('/', (req, res) => {
    // Se o usuário estiver autenticado, redirecionar para o dashboard
    if (req.isAuthenticated()) {
        return res.redirect('/dashboard');
    }
    
    // Caso contrário, redirecionar para a página de login
    res.redirect('/auth/login');
});

// Rota para a nova aba de fluxo de processo (OTIMIZADO)
router.get("/fluxo-processo", isAuthenticated, (req, res) => {
    res.render("fluxo-processo-otimizado", {
        title: "Fluxo de Processo - Triagem e Atribuição",
        user: req.user || req.session.user,
        activePage: "fluxo-processo"
    });
});

// Rota para fluxo-processo antigo (backup)
router.get("/fluxo-processo-antigo", isAuthenticated, (req, res) => {
    res.render("fluxo-processo", {
        title: "Fluxo de Processo de Correção de Vulnerabilidades (Versão Antiga)",
        user: req.user || req.session.user,
        activePage: "fluxo-processo"
    });
});

// Rota para visualização do fluxo de processo
router.get("/fluxo-processo/visao", isAuthenticated, (req, res) => {
    res.render("fluxo-processo-visao", {
        title: "Visualização do Fluxo de Processo",
        user: req.user || req.session.user,
        activePage: "fluxo-processo"
    });
});

// Rota para visualizar workflow específico
router.get("/workflows/:id", isAuthenticated, (req, res) => {
    res.render("workflow-detalhes-otimizado", {
        title: "Detalhes do Workflow",
        user: req.user || req.session.user,
        activePage: "workflows",
        workflowId: req.params.id
    });
});

// Rota para listar todos os workflows
router.get("/workflows", isAuthenticated, (req, res) => {
    res.render("workflows-lista", {
        title: "Lista de Workflows",
        user: req.user || req.session.user,
        activePage: "workflows"
    });
});

// Rota para gerenciamento de grupos
router.get("/gerenciar-grupos", isAuthenticated, (req, res) => {
    res.render("gerenciar-grupos", { 
        title: "Gerenciar Grupos",
        activePage: "gerenciar-grupos",
        user: req.user 
    });
});

module.exports = router;

