/**
 * Rotas para API
 */
const express = require('express');
const router = express.Router();
const { isAuthenticated } = require('../middlewares/auth');

// Middleware para verificar API key
function verificarApiKey(req, res, next) {
    const apiKey = req.headers['x-api-key'];
    
    // Chave de API de teste
    const validApiKey = 'central-seguranca-api-key-2025';
    
    if (!apiKey || apiKey !== validApiKey) {
        return res.status(401).json({
            success: false,
            error: 'API key inválida ou não fornecida'
        });
    }
    
    next();
}

// Rota para verificar status da API
router.get('/status', (req, res) => {
    res.json({
        success: true,
        status: 'online',
        version: '4.7.0',
        timestamp: new Date().toISOString()
    });
});

// Rota para obter vulnerabilidades
router.get('/vulnerabilidades', verificarApiKey, async (req, res) => {
    try {
        // Dados simulados de vulnerabilidades
        const vulnerabilidades = [
            {
                id: 1,
                titulo: 'SQL Injection em formulário de login',
                severidade: 'alta',
                status: 'aberto',
                dataDescoberta: '2025-04-10',
                sistema: 'Sistema de Autenticação'
            },
            {
                id: 2,
                titulo: 'Cross-Site Scripting em página de perfil',
                severidade: 'media',
                status: 'em_analise',
                dataDescoberta: '2025-04-12',
                sistema: 'Portal do Usuário'
            },
            {
                id: 3,
                titulo: 'Exposição de informações sensíveis em logs',
                severidade: 'baixa',
                status: 'corrigido',
                dataDescoberta: '2025-04-05',
                dataCorrecao: '2025-04-08',
                sistema: 'Sistema de Logs'
            }
        ];
        
        res.json({
            success: true,
            count: vulnerabilidades.length,
            data: vulnerabilidades
        });
    } catch (error) {
        console.error('Erro ao obter vulnerabilidades via API:', error);
        res.status(500).json({
            success: false,
            error: `Erro ao obter vulnerabilidades: ${error.message}`
        });
    }
});

// Rota para obter detalhes de uma vulnerabilidade
router.get('/vulnerabilidades/:id', verificarApiKey, async (req, res) => {
    try {
        const id = req.params.id;
        
        // Dados simulados de vulnerabilidade
        const vulnerabilidade = {
            id: id,
            titulo: 'SQL Injection em formulário de login',
            descricao: 'Vulnerabilidade de injeção SQL identificada no formulário de login, permitindo acesso não autorizado ao banco de dados.',
            severidade: 'alta',
            status: 'aberto',
            dataDescoberta: '2025-04-10',
            sistema: 'Sistema de Autenticação',
            impacto: 'Alto - Permite acesso não autorizado a dados sensíveis',
            mitigacao: 'Implementar prepared statements e validação de entrada',
            cve: 'CVE-2025-1234',
            responsavel: 'Equipe de Segurança'
        };
        
        res.json({
            success: true,
            data: vulnerabilidade
        });
    } catch (error) {
        console.error(`Erro ao obter detalhes da vulnerabilidade ${req.params.id} via API:`, error);
        res.status(500).json({
            success: false,
            error: `Erro ao obter detalhes da vulnerabilidade: ${error.message}`
        });
    }
});

// Rota para criar vulnerabilidade
router.post('/vulnerabilidades', verificarApiKey, async (req, res) => {
    try {
        const dados = req.body;
        
        // Validar dados
        if (!dados.titulo || !dados.severidade) {
            return res.status(400).json({
                success: false,
                error: 'Dados incompletos. Título e severidade são obrigatórios.'
            });
        }
        
        // Simular criação de vulnerabilidade
        const vulnerabilidade = {
            id: Math.floor(Math.random() * 1000) + 1,
            titulo: dados.titulo,
            descricao: dados.descricao || '',
            severidade: dados.severidade,
            status: 'aberto',
            dataDescoberta: new Date().toISOString().split('T')[0],
            sistema: dados.sistema || 'Não especificado'
        };
        
        res.status(201).json({
            success: true,
            message: 'Vulnerabilidade criada com sucesso',
            data: vulnerabilidade
        });
    } catch (error) {
        console.error('Erro ao criar vulnerabilidade via API:', error);
        res.status(500).json({
            success: false,
            error: `Erro ao criar vulnerabilidade: ${error.message}`
        });
    }
});

// Rota para atualizar vulnerabilidade
router.put('/vulnerabilidades/:id', verificarApiKey, async (req, res) => {
    try {
        const id = req.params.id;
        const dados = req.body;
        
        // Validar dados
        if (Object.keys(dados).length === 0) {
            return res.status(400).json({
                success: false,
                error: 'Nenhum dado fornecido para atualização'
            });
        }
        
        // Simular atualização de vulnerabilidade
        const vulnerabilidade = {
            id: id,
            titulo: dados.titulo || 'SQL Injection em formulário de login',
            descricao: dados.descricao || 'Vulnerabilidade de injeção SQL identificada no formulário de login',
            severidade: dados.severidade || 'alta',
            status: dados.status || 'aberto',
            dataDescoberta: '2025-04-10',
            dataAtualizacao: new Date().toISOString().split('T')[0],
            sistema: dados.sistema || 'Sistema de Autenticação'
        };
        
        res.json({
            success: true,
            message: 'Vulnerabilidade atualizada com sucesso',
            data: vulnerabilidade
        });
    } catch (error) {
        console.error(`Erro ao atualizar vulnerabilidade ${req.params.id} via API:`, error);
        res.status(500).json({
            success: false,
            error: `Erro ao atualizar vulnerabilidade: ${error.message}`
        });
    }
});

// Rota para excluir vulnerabilidade
router.delete('/vulnerabilidades/:id', verificarApiKey, async (req, res) => {
    try {
        const id = req.params.id;
        
        // Simular exclusão de vulnerabilidade
        res.json({
            success: true,
            message: `Vulnerabilidade ${id} excluída com sucesso`
        });
    } catch (error) {
        console.error(`Erro ao excluir vulnerabilidade ${req.params.id} via API:`, error);
        res.status(500).json({
            success: false,
            error: `Erro ao excluir vulnerabilidade: ${error.message}`
        });
    }
});

// Rota para obter integrações
router.get('/integracoes', verificarApiKey, async (req, res) => {
    try {
        // Dados simulados de integrações
        const integracoes = [
            {
                id: 'defectdojo',
                nome: 'DefectDojo',
                status: 'conectado',
                versao: '2.5.1',
                ultimaVerificacao: '2025-04-25T10:30:00Z'
            },
            {
                id: 'openvas',
                nome: 'OpenVAS',
                status: 'conectado',
                versao: '21.4.3',
                ultimaVerificacao: '2025-04-25T10:30:00Z'
            },
            {
                id: 'zap',
                nome: 'OWASP ZAP',
                status: 'conectado',
                versao: '2.12.0',
                ultimaVerificacao: '2025-04-25T10:30:00Z'
            }
        ];
        
        res.json({
            success: true,
            count: integracoes.length,
            data: integracoes
        });
    } catch (error) {
        console.error('Erro ao obter integrações via API:', error);
        res.status(500).json({
            success: false,
            error: `Erro ao obter integrações: ${error.message}`
        });
    }
});

// Rota para verificar status de uma integração
router.get('/integracoes/:id/status', verificarApiKey, async (req, res) => {
    try {
        const id = req.params.id;
        
        // Dados simulados de status da integração
        const status = {
            id: id,
            status: 'conectado',
            mensagem: 'Conexão estabelecida com sucesso',
            ultimaVerificacao: new Date().toISOString(),
            detalhes: {
                tempoResposta: '120ms',
                versaoAPI: '2.5.1',
                endpoints: ['findings', 'products', 'engagements']
            }
        };
        
        res.json({
            success: true,
            data: status
        });
    } catch (error) {
        console.error(`Erro ao verificar status da integração ${req.params.id} via API:`, error);
        res.status(500).json({
            success: false,
            error: `Erro ao verificar status da integração: ${error.message}`
        });
    }
});

module.exports = router;
