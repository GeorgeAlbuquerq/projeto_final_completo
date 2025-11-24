const express = require('express');
const router = express.Router();
const { isAuthenticated, isAdmin } = require('../middlewares/auth');
const GrupoModel = require('../models/GrupoModel');

/**
 * Controlador simplificado para API de Grupos
 */
class GrupoController {
    constructor(db) {
        this.grupoModel = new GrupoModel(db);
    }

    /**
     * Lista todos os grupos
     */
    async listarGrupos(req, res) {
        try {
            console.log('Listando grupos...');
            
            const filtros = {
                ativo: req.query.ativo !== undefined ? req.query.ativo === 'true' : undefined,
                tipo: req.query.tipo
            };

            const grupos = await this.grupoModel.listarGrupos(filtros);
            
            console.log(`Encontrados ${grupos.length} grupos`);

            res.json({
                sucesso: true,
                grupos: grupos || []
            });

        } catch (erro) {
            console.error('Erro ao listar grupos:', erro);
            res.status(500).json({
                sucesso: false,
                erro: 'Erro interno do servidor: ' + erro.message
            });
        }
    }

    /**
     * Obtém um grupo específico
     */
    async obterGrupo(req, res) {
        try {
            const grupoId = req.params.id;
            console.log(`Obtendo grupo: ${grupoId}`);
            
            const grupo = await this.grupoModel.obterGrupo(grupoId);

            if (!grupo) {
                return res.status(404).json({
                    sucesso: false,
                    erro: 'Grupo não encontrado'
                });
            }

            res.json({
                sucesso: true,
                grupo
            });

        } catch (erro) {
            console.error('Erro ao obter grupo:', erro);
            res.status(500).json({
                sucesso: false,
                erro: 'Erro interno do servidor: ' + erro.message
            });
        }
    }

    /**
     * Cria um novo grupo
     */
    async criarGrupo(req, res) {
        try {
            console.log('Criando novo grupo:', req.body);
            
            const dadosGrupo = {
                ...req.body,
                criadoPor: req.user?.username || req.session?.user?.username || 'sistema'
            };

            // Validações básicas
            if (!dadosGrupo.nome || !dadosGrupo.tipo) {
                return res.status(400).json({
                    sucesso: false,
                    erro: 'Nome e tipo são obrigatórios'
                });
            }

            // Verificar se já existe grupo com o mesmo nome
            const grupoExistente = await this.grupoModel.obterGrupo(dadosGrupo.nome);

            if (grupoExistente) {
                return res.status(409).json({
                    sucesso: false,
                    erro: 'Já existe um grupo com este nome'
                });
            }

            const grupo = await this.grupoModel.criarGrupo(dadosGrupo);

            res.status(201).json({
                sucesso: true,
                grupo
            });

        } catch (erro) {
            console.error('Erro ao criar grupo:', erro);
            res.status(500).json({
                sucesso: false,
                erro: 'Erro interno do servidor: ' + erro.message
            });
        }
    }

    /**
     * Adiciona membro ao grupo
     */
    async adicionarMembro(req, res) {
        try {
            const grupoId = req.params.id;
            const dadosMembro = req.body;
            
            console.log(`Adicionando membro ao grupo ${grupoId}:`, dadosMembro);

            // Validações básicas
            if (!dadosMembro.usuarioId || !dadosMembro.nome || !dadosMembro.email) {
                return res.status(400).json({
                    sucesso: false,
                    erro: 'usuarioId, nome e email são obrigatórios'
                });
            }

            // Verificar se o usuário já é membro do grupo
            const grupo = await this.grupoModel.obterGrupo(grupoId);
            if (!grupo) {
                return res.status(404).json({
                    sucesso: false,
                    erro: 'Grupo não encontrado'
                });
            }

            const membroExistente = grupo.membros?.find(m => 
                m.usuarioId === dadosMembro.usuarioId && m.ativo
            );

            if (membroExistente) {
                return res.status(409).json({
                    sucesso: false,
                    erro: 'Usuário já é membro deste grupo'
                });
            }

            const grupoAtualizado = await this.grupoModel.adicionarMembro(grupoId, dadosMembro);

            res.json({
                sucesso: true,
                grupo: grupoAtualizado
            });

        } catch (erro) {
            console.error('Erro ao adicionar membro:', erro);
            res.status(500).json({
                sucesso: false,
                erro: 'Erro interno do servidor: ' + erro.message
            });
        }
    }

    /**
     * Remove membro do grupo
     */
    async removerMembro(req, res) {
        try {
            const grupoId = req.params.id;
            const usuarioId = req.params.usuarioId;
            
            console.log(`Removendo membro ${usuarioId} do grupo ${grupoId}`);

            const grupoAtualizado = await this.grupoModel.removerMembro(grupoId, usuarioId);

            res.json({
                sucesso: true,
                grupo: grupoAtualizado
            });

        } catch (erro) {
            console.error('Erro ao remover membro:', erro);
            res.status(500).json({
                sucesso: false,
                erro: 'Erro interno do servidor: ' + erro.message
            });
        }
    }

    /**
     * Edita um grupo existente
     */
    async editarGrupo(req, res) {
        try {
            const grupoId = req.params.id;
            const dadosAtualizacao = req.body;
            
            console.log(`Editando grupo ${grupoId}:`, dadosAtualizacao);

            // Validações básicas
            if (!dadosAtualizacao.nome || !dadosAtualizacao.tipo) {
                return res.status(400).json({
                    sucesso: false,
                    erro: 'Nome e tipo são obrigatórios'
                });
            }

            // Verificar se o grupo existe
            const grupoExistente = await this.grupoModel.obterGrupo(grupoId);
            if (!grupoExistente) {
                return res.status(404).json({
                    sucesso: false,
                    erro: 'Grupo não encontrado'
                });
            }

            // Verificar se já existe outro grupo com o mesmo nome (exceto o atual)
            const grupoComMesmoNome = await this.grupoModel.obterGrupoPorNome(dadosAtualizacao.nome);
            if (grupoComMesmoNome && grupoComMesmoNome._id.toString() !== grupoId) {
                return res.status(409).json({
                    sucesso: false,
                    erro: 'Já existe outro grupo com este nome'
                });
            }

            const grupoAtualizado = await this.grupoModel.atualizarGrupo(grupoId, {
                ...dadosAtualizacao,
                atualizadoPor: req.user?.username || req.session?.user?.username || 'sistema',
                atualizadoEm: new Date()
            });

            res.json({
                sucesso: true,
                grupo: grupoAtualizado
            });

        } catch (erro) {
            console.error('Erro ao editar grupo:', erro);
            res.status(500).json({
                sucesso: false,
                erro: 'Erro interno do servidor: ' + erro.message
            });
        }
    }

    /**
     * Atualiza papel do membro
     */
    async atualizarPapelMembro(req, res) {
        try {
            const grupoId = req.params.id;
            const usuarioId = req.params.usuarioId;
            const { papel } = req.body;
            
            console.log(`Atualizando papel do membro ${usuarioId} no grupo ${grupoId} para ${papel}`);

            if (!papel) {
                return res.status(400).json({
                    sucesso: false,
                    erro: 'Papel é obrigatório'
                });
            }

            const grupoAtualizado = await this.grupoModel.atualizarPapelMembro(grupoId, usuarioId, papel);

            res.json({
                sucesso: true,
                grupo: grupoAtualizado
            });

        } catch (erro) {
            console.error('Erro ao atualizar papel do membro:', erro);
            res.status(500).json({
                sucesso: false,
                erro: 'Erro interno do servidor: ' + erro.message
            });
        }
    }

    /**
     * Obtém grupos de um usuário
     */
    async obterGruposDoUsuario(req, res) {
        try {
            const usuarioId = req.params.usuarioId || req.user?.username || req.session?.user?.username;

            if (!usuarioId) {
                return res.status(400).json({
                    sucesso: false,
                    erro: 'ID do usuário é obrigatório'
                });
            }

            console.log(`Obtendo grupos do usuário: ${usuarioId}`);

            const grupos = await this.grupoModel.obterGruposDoUsuario(usuarioId);

            res.json({
                sucesso: true,
                grupos: grupos || []
            });

        } catch (erro) {
            console.error('Erro ao obter grupos do usuário:', erro);
            res.status(500).json({
                sucesso: false,
                erro: 'Erro interno do servidor: ' + erro.message
            });
        }
    }

    /**
     * Obtém membros de um grupo
     */
    async obterMembrosDoGrupo(req, res) {
        try {
            // Aceitar tanto nome quanto id
            const nomeGrupo = req.params.nome || req.params.id;
            
            console.log(`[obterMembrosDoGrupo ROUTES] Parâmetro recebido: ${nomeGrupo}`);
            console.log(`[obterMembrosDoGrupo ROUTES] req.params:`, req.params);

            const membros = await this.grupoModel.obterMembrosDoGrupo(nomeGrupo);

            res.json({
                sucesso: true,
                membros: membros || []
            });

        } catch (erro) {
            console.error('Erro ao obter membros do grupo:', erro);
            res.status(500).json({
                sucesso: false,
                erro: 'Erro interno do servidor: ' + erro.message
            });
        }
    }

    /**
     * Inicializa grupos padrão
     */
    async inicializarGruposPadrao(req, res) {
        try {
            console.log('Inicializando grupos padrão...');
            
            await this.grupoModel.inicializarGruposPadrao();

            res.json({
                sucesso: true,
                mensagem: 'Grupos padrão inicializados com sucesso'
            });

        } catch (erro) {
            console.error('Erro ao inicializar grupos padrão:', erro);
            res.status(500).json({
                sucesso: false,
                erro: 'Erro interno do servidor: ' + erro.message
            });
        }
    }
}

// Função para inicializar as rotas
function criarRotasGrupos(db) {
    console.log('Criando rotas de grupos...');
    
    const controller = new GrupoController(db);

    // Middleware para log de requisições
    router.use((req, res, next) => {
        console.log(`[API Grupos] ${req.method} ${req.path}`, req.body);
        next();
    });

    // Rotas da API
    router.get('/', isAuthenticated, (req, res) => controller.listarGrupos(req, res));
    router.get('/inicializar', isAuthenticated, (req, res) => controller.inicializarGruposPadrao(req, res));
    router.get('/usuario/:usuarioId?', isAuthenticated, (req, res) => controller.obterGruposDoUsuario(req, res));
    router.get('/membros/:nome', isAuthenticated, (req, res) => controller.obterMembrosDoGrupo(req, res));
    router.get('/:id/membros', isAuthenticated, (req, res) => controller.obterMembrosDoGrupo(req, res));
    router.get('/:id', isAuthenticated, (req, res) => controller.obterGrupo(req, res));
    router.post('/', isAuthenticated, (req, res) => controller.criarGrupo(req, res));
    router.put('/:id', isAuthenticated, (req, res) => controller.editarGrupo(req, res));
    router.post('/:id/membros', isAuthenticated, (req, res) => controller.adicionarMembro(req, res));
    router.delete('/:id/membros/:usuarioId', isAuthenticated, (req, res) => controller.removerMembro(req, res));
    router.put('/:id/membros/:usuarioId/papel', isAuthenticated, (req, res) => controller.atualizarPapelMembro(req, res));

    console.log('Rotas de grupos criadas com sucesso');
    return router;
}

module.exports = criarRotasGrupos;

