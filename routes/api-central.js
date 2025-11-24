const express = require('express');
const router = express.Router();
const { isAuthenticated, isAtivo } = require('../middlewares/auth');

/**
 * Rotas para o módulo Central de APIs
 */

/**
 * GET /api-central
 * Página principal da Central de APIs
 */
router.get('/', isAuthenticated, isAtivo, (req, res) => {
    try {
        res.render('api-central', {
            title: 'Central de APIs',
            activePage: 'api-central',
            user: req.user || req.session.user,
            process: process // Para acessar process.env no template
        });
    } catch (error) {
        console.error('[API Central] Erro ao carregar página:', error);
        res.status(500).render('error', {
            title: 'Erro',
            activePage: '',
            message: 'Erro ao carregar Central de APIs',
            error: process.env.NODE_ENV === 'development' ? error : {}
        });
    }
});

/**
 * POST /api-central/tokens
 * Gerar novo token de acesso
 */
router.post('/tokens', isAuthenticated, isAtivo, async (req, res) => {
    try {
        const { nome, expiracao, permissoes } = req.body;
        const usuario = req.user || req.session.user;

        // TODO: Implementar geração real de token
        // Por enquanto, retorna sucesso mock
        
        const token = {
            id: Date.now().toString(),
            nome: nome,
            prefixo: `cs_${Math.random().toString(36).substring(2, 8)}`,
            token: `cs_${Math.random().toString(36).substring(2, 50)}`,
            usuario: usuario.username,
            permissoes: permissoes || ['read'],
            expiracao: expiracao ? new Date(Date.now() + parseInt(expiracao) * 24 * 60 * 60 * 1000) : null,
            criado: new Date(),
            ativo: true
        };

        res.json({
            sucesso: true,
            token: token.token,
            prefixo: token.prefixo
        });
    } catch (error) {
        console.error('[API Central] Erro ao gerar token:', error);
        res.status(500).json({
            sucesso: false,
            erro: 'Erro ao gerar token'
        });
    }
});

/**
 * GET /api-central/tokens
 * Listar tokens do usuário
 */
router.get('/tokens', isAuthenticated, isAtivo, async (req, res) => {
    try {
        const usuario = req.user || req.session.user;

        // TODO: Implementar listagem real de tokens do banco
        // Por enquanto, retorna array vazio
        
        res.json({
            sucesso: true,
            tokens: []
        });
    } catch (error) {
        console.error('[API Central] Erro ao listar tokens:', error);
        res.status(500).json({
            sucesso: false,
            erro: 'Erro ao listar tokens'
        });
    }
});

/**
 * DELETE /api-central/tokens/:id
 * Revogar token
 */
router.delete('/tokens/:id', isAuthenticated, isAtivo, async (req, res) => {
    try {
        const tokenId = req.params.id;
        const usuario = req.user || req.session.user;

        // TODO: Implementar revogação real de token
        // Verificar se o token pertence ao usuário
        
        res.json({
            sucesso: true,
            mensagem: 'Token revogado com sucesso'
        });
    } catch (error) {
        console.error('[API Central] Erro ao revogar token:', error);
        res.status(500).json({
            sucesso: false,
            erro: 'Erro ao revogar token'
        });
    }
});

/**
 * GET /api-central/estatisticas
 * Obter estatísticas de uso da API
 */
router.get('/estatisticas', isAuthenticated, isAtivo, async (req, res) => {
    try {
        const usuario = req.user || req.session.user;

        // TODO: Implementar estatísticas reais
        
        res.json({
            sucesso: true,
            estatisticas: {
                totalEndpoints: 24,
                tokensAtivos: 0,
                requisicoesHoje: 0,
                requisicoesTotal: 0
            }
        });
    } catch (error) {
        console.error('[API Central] Erro ao obter estatísticas:', error);
        res.status(500).json({
            sucesso: false,
            erro: 'Erro ao obter estatísticas'
        });
    }
});

module.exports = router;

