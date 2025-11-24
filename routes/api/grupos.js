const express = require('express');
const router = express.Router();
const GrupoController = require('../../controllers/GrupoController');
const { isAuthenticated } = require('../../middlewares/auth');

// Middleware de autenticação para todas as rotas
router.use(isAuthenticated);

// Listar grupos com seus usuários (deve vir ANTES da rota /:id)
router.get('/com-usuarios', GrupoController.listarGruposComUsuarios);

// Listar todos os grupos
router.get('/', GrupoController.listarGrupos);

// Obter membros de um grupo
router.get('/:id/membros', GrupoController.obterMembrosDoGrupo);

// Obter um grupo específico
router.get('/:id', GrupoController.obterGrupo);

// Criar um novo grupo
router.post('/', GrupoController.criarGrupo);

// Atualizar um grupo existente
router.put('/:id', GrupoController.atualizarGrupo);

// Excluir um grupo
router.delete('/:id', GrupoController.excluirGrupo);

// Adicionar usuário a um grupo
router.post('/:id/usuarios', GrupoController.adicionarUsuario);

// Remover usuário de um grupo
router.delete('/:id/usuarios/:usuarioId', GrupoController.removerUsuario);

module.exports = router;
