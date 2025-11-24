const express = require('express');
const router = express.Router();
const vulnerabilidadesController = require('../controllers/vulnerabilidadesController');
const vulnerabilidadesDirectController = require('../controllers/direct/vulnerabilidadesDirectController');
const { isAuthenticated } = require('../middlewares/auth');

// Rota principal de vulnerabilidades
router.get('/', isAuthenticated, vulnerabilidadesController.getVulnerabilidades);

// Rota para criar nova vulnerabilidade
router.get('/nova', isAuthenticated, vulnerabilidadesController.getNovaVulnerabilidade);
router.post('/nova', isAuthenticated, vulnerabilidadesController.postNovaVulnerabilidade);

// Rotas para análise de vulnerabilidades com extração direta
router.get('/por-host-direct', isAuthenticated, vulnerabilidadesDirectController.getVulnerabilidadesPorHost);
router.get('/por-endpoint-direct', isAuthenticated, vulnerabilidadesDirectController.getVulnerabilidadesPorEndpoint);

// Rota para upload de arquivos
router.post('/:id/arquivos', isAuthenticated, vulnerabilidadesController.uploadArquivoVulnerabilidade);

// Rota para detalhes de vulnerabilidade
router.get('/:id', isAuthenticated, vulnerabilidadesController.getVulnerabilidade);
router.post('/:id', isAuthenticated, vulnerabilidadesController.updateVulnerabilidade); // Atualiza status/campos da vulnerabilidade

// Rota para adicionar nota (já existente implicitamente via POST /:id ?)
// Não, a adição de nota é feita junto com a atualização da vulnerabilidade no POST /:id

// Rota para ATUALIZAR nota específica (NOVA)
router.put('/:vulnId/notas/:noteId', isAuthenticated, vulnerabilidadesController.updateNota);

module.exports = router;

