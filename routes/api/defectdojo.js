/**
 * Rota para API do DefectDojo - Buscar detalhes de vulnerabilidade
 * 
 * Esta rota permite buscar detalhes específicos de uma vulnerabilidade
 * diretamente do DefectDojo usando o ID da vulnerabilidade.
 */

const express = require('express');
const router = express.Router();
const defectDojoAPI = require('../../config/defectdojo');
const { isAuthenticated } = require('../../middlewares/auth');

// Middleware de autenticação para todas as rotas
router.use(isAuthenticated);

/**
 * GET /api/defectdojo/vulnerabilidade/:id
 * Buscar detalhes de uma vulnerabilidade específica no DefectDojo
 */
router.get('/vulnerabilidade/:id', async (req, res) => {
    try {
        const { id } = req.params;
        console.log(`[INFO][API-DEFECTDOJO] Buscando vulnerabilidade ID: ${id}`);
        
        // Buscar dados da vulnerabilidade no DefectDojo
        const vulnerabilidade = await defectDojoAPI.getVulnerabilidadeDetalhes(id);
        
        if (vulnerabilidade) {
            console.log(`[INFO][API-DEFECTDOJO] Vulnerabilidade encontrada: ${vulnerabilidade.title}`);
            
            res.json({
                sucesso: true,
                vulnerabilidade: {
                    id: vulnerabilidade.id,
                    title: vulnerabilidade.title,
                    description: vulnerabilidade.description,
                    severity: vulnerabilidade.severity,
                    cvss: vulnerabilidade.cvss,
                    cve: vulnerabilidade.cve,
                    cwe: vulnerabilidade.cwe,
                    mitigation: vulnerabilidade.mitigation,
                    references: vulnerabilidade.references,
                    date: vulnerabilidade.date,
                    active: vulnerabilidade.active,
                    endpoints: vulnerabilidade.endpoints,
                    test: vulnerabilidade.test
                }
            });
        } else {
            console.log(`[WARN][API-DEFECTDOJO] Vulnerabilidade não encontrada: ${id}`);
            res.status(404).json({
                sucesso: false,
                erro: 'Vulnerabilidade não encontrada'
            });
        }
        
    } catch (error) {
        console.error(`[ERROR][API-DEFECTDOJO] Erro ao buscar vulnerabilidade ${req.params.id}:`, error);
        res.status(500).json({
            sucesso: false,
            erro: 'Erro interno do servidor'
        });
    }
});

/**
 * GET /api/defectdojo/vulnerabilidades
 * Listar vulnerabilidades com filtros
 */
router.get('/vulnerabilidades', async (req, res) => {
    try {
        console.log('[INFO][API-DEFECTDOJO] Listando vulnerabilidades com filtros:', req.query);
        
        const filtros = {
            limit: parseInt(req.query.limit) || 25,
            offset: parseInt(req.query.offset) || 0,
            severity: req.query.severity,
            active: req.query.active !== undefined ? req.query.active === 'true' : undefined,
            is_mitigated: req.query.is_mitigated !== undefined ? req.query.is_mitigated === 'true' : undefined
        };
        
        // Remover filtros undefined
        Object.keys(filtros).forEach(key => {
            if (filtros[key] === undefined) {
                delete filtros[key];
            }
        });
        
        const resultado = await defectDojoAPI.getVulnerabilidades(filtros);
        
        console.log(`[INFO][API-DEFECTDOJO] Encontradas ${resultado.count} vulnerabilidades`);
        
        res.json({
            sucesso: true,
            vulnerabilidades: resultado.results,
            total: resultado.count,
            proximo: resultado.next,
            anterior: resultado.previous
        });
        
    } catch (error) {
        console.error('[ERROR][API-DEFECTDOJO] Erro ao listar vulnerabilidades:', error);
        res.status(500).json({
            sucesso: false,
            erro: 'Erro interno do servidor'
        });
    }
});

/**
 * GET /api/defectdojo/estatisticas
 * Obter estatísticas do DefectDojo para o dashboard
 */
router.get('/estatisticas', async (req, res) => {
    try {
        console.log('[INFO][API-DEFECTDOJO] Buscando estatísticas do DefectDojo');
        
        const estatisticas = await defectDojoAPI.getDashboardStats();
        
        console.log('[INFO][API-DEFECTDOJO] Estatísticas obtidas:', estatisticas);
        
        res.json({
            sucesso: true,
            estatisticas
        });
        
    } catch (error) {
        console.error('[ERROR][API-DEFECTDOJO] Erro ao buscar estatísticas:', error);
        res.status(500).json({
            sucesso: false,
            erro: 'Erro interno do servidor'
        });
    }
});

module.exports = router;

