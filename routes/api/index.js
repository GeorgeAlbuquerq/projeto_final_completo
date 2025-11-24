/**
 * Rotas da API para o fluxo de processo de correção de vulnerabilidades
 */
const express = require('express');
const router = express.Router();
const { isAuthenticated } = require('../../middlewares/auth');

// Importar rotas específicas
const workflowsRoutes = require('./workflows');
const gruposRoutes = require('./grupos');
const usuariosRoutes = require('./usuarios');
const defectdojoRoutes = require('./defectdojo');

// Middleware para verificar autenticação em todas as rotas da API
router.use(isAuthenticated);

// Registrar rotas específicas
router.use('/workflows', workflowsRoutes);
router.use('/grupos', gruposRoutes);
router.use('/usuarios', usuariosRoutes);
router.use('/defectdojo', defectdojoRoutes);

// Rota de status da API
router.get('/status', (req, res) => {
    res.json({
        status: 'online',
        timestamp: new Date(),
        user: req.user ? req.user.username : 'anonymous'
    });
});

module.exports = router;

