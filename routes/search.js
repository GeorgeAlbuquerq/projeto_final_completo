/**
 * Rotas para busca
 */
const express = require('express');
const router = express.Router();
const { isAuthenticated } = require('../middlewares/auth');

// Rota para a página de resultados de busca
router.get('/', isAuthenticated, (req, res) => {
    try {
        const query = req.query.q || '';
        
        if (!query) {
            return res.redirect('/dashboard');
        }
        
        // Dados simulados de resultados de busca
        const resultados = {
            vulnerabilidades: [
                {
                    id: 1,
                    titulo: 'SQL Injection em formulário de login',
                    severidade: 'Alta',
                    sistema: 'Sistema de Autenticação',
                    status: 'Aberto',
                    dataDescoberta: '2025-04-10'
                },
                {
                    id: 2,
                    titulo: 'Cross-Site Scripting em página de perfil',
                    severidade: 'Média',
                    sistema: 'Portal do Usuário',
                    status: 'Aberto',
                    dataDescoberta: '2025-04-12'
                }
            ],
            relatorios: [
                {
                    id: 1,
                    titulo: 'Relatório de Vulnerabilidades - Abril 2025',
                    descricao: 'Relatório mensal de vulnerabilidades encontradas nos sistemas',
                    data: '2025-04-15',
                    autor: 'Administrador'
                }
            ],
            integracoes: [
                {
                    id: 'defectdojo',
                    nome: 'DefectDojo',
                    status: 'conectado',
                    versao: '2.5.1'
                }
            ]
        };
        
        // Filtrar resultados com base na consulta
        const filteredResults = {
            vulnerabilidades: resultados.vulnerabilidades.filter(v => 
                v.titulo.toLowerCase().includes(query.toLowerCase()) || 
                v.sistema.toLowerCase().includes(query.toLowerCase())
            ),
            relatorios: resultados.relatorios.filter(r => 
                r.titulo.toLowerCase().includes(query.toLowerCase()) || 
                r.descricao.toLowerCase().includes(query.toLowerCase())
            ),
            integracoes: resultados.integracoes.filter(i => 
                i.nome.toLowerCase().includes(query.toLowerCase())
            )
        };
        
        // Calcular total de resultados
        const total = 
            filteredResults.vulnerabilidades.length + 
            filteredResults.relatorios.length + 
            filteredResults.integracoes.length;
        
        res.render('search', {
            title: `Resultados da busca: ${query} - Central de Segurança`,
            activePage: '',
            user: req.user,
            query: query,
            resultados: filteredResults,
            total: total,
            erro: null
        });
    } catch (error) {
        console.error('Erro ao realizar busca:', error);
        res.render('search', {
            title: 'Busca - Central de Segurança',
            activePage: '',
            user: req.user,
            query: req.query.q || '',
            resultados: { vulnerabilidades: [], relatorios: [], integracoes: [] },
            total: 0,
            erro: 'Erro ao realizar busca. Por favor, tente novamente mais tarde.'
        });
    }
});

// Rota para API de sugestões de busca
router.get('/sugestoes', isAuthenticated, (req, res) => {
    try {
        const query = req.query.q || '';
        
        if (!query || query.length < 2) {
            return res.json([]);
        }
        
        // Dados simulados de sugestões
        const sugestoes = [
            'SQL Injection',
            'Cross-Site Scripting',
            'Vulnerabilidade crítica',
            'Relatório mensal',
            'DefectDojo',
            'OpenVAS',
            'Configurações LDAP',
            'Integração MongoDB'
        ];
        
        // Filtrar sugestões com base na consulta
        const filteredSugestoes = sugestoes.filter(s => 
            s.toLowerCase().includes(query.toLowerCase())
        );
        
        res.json(filteredSugestoes);
    } catch (error) {
        console.error('Erro ao obter sugestões de busca:', error);
        res.status(500).json({
            error: 'Erro ao obter sugestões de busca'
        });
    }
});

module.exports = router;
