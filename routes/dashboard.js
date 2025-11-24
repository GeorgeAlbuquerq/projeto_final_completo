/**
 * Rotas para o dashboard
 */
const express = require('express');
const router = express.Router();
const dashboardController = require('../controllers/dashboardController');
const { isAuthenticated } = require('../middlewares/auth');

// Rota para a página do dashboard
router.get('/', isAuthenticated, dashboardController.getDashboard);

module.exports = router;
