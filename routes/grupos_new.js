const express = require('express');
const router = express.Router();
const GrupoController = require('../controllers/GrupoController');

// Rotas para grupos
router.get('/', GrupoController.listarGrupos);
router.get('/inicializar', GrupoController.inicializarGruposPadrao);
router.get('/:id', GrupoController.obterGrupo);
router.post('/', GrupoController.criarGrupo);
router.post('/:id/membros', GrupoController.adicionarMembro);
router.delete('/:id/membros/:usuarioId', GrupoController.removerMembro);
router.put('/:id/membros/:usuarioId/papel', GrupoController.atualizarPapelMembro);

module.exports = router;

