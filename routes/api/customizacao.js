const express = require('express');
const router = express.Router();
const AtividadeModel = require('../../models/AtividadeModel');
const GrupoModel = require('../../models/GrupoModel');

/**
 * Controlador para APIs de Customização de Fluxo e Grupos
 */
class CustomizacaoController {
    constructor(db) {
        this.atividadeModel = new AtividadeModel(db);
        this.grupoModel = new GrupoModel(db);
    }

    /**
     * Lista todas as atividades do fluxo
     */
    async listarAtividades(req, res) {
        try {
            const filtros = {
                ciclo: req.query.ciclo,
                ativo: req.query.ativo !== undefined ? req.query.ativo === 'true' : undefined
            };

            const atividades = await this.atividadeModel.listarAtividades(filtros);

            res.json({
                sucesso: true,
                atividades: atividades,
                total: atividades.length
            });
        } catch (error) {
            console.error('Erro ao listar atividades:', error);
            res.status(500).json({
                sucesso: false,
                erro: 'Erro interno do servidor'
            });
        }
    }

    /**
     * Obtém uma atividade específica
     */
    async obterAtividade(req, res) {
        try {
            const { id } = req.params;
            const atividade = await this.atividadeModel.obterAtividade(id);

            if (!atividade) {
                return res.status(404).json({
                    sucesso: false,
                    erro: 'Atividade não encontrada'
                });
            }

            res.json({
                sucesso: true,
                atividade: atividade
            });
        } catch (error) {
            console.error('Erro ao obter atividade:', error);
            res.status(500).json({
                sucesso: false,
                erro: 'Erro interno do servidor'
            });
        }
    }

    /**
     * Cria uma nova atividade
     */
    async criarAtividade(req, res) {
        try {
            const dadosAtividade = {
                ...req.body,
                criadoPor: req.user?.username || req.session?.user?.username || 'anonimo'
            };

            // Validações básicas
            if (!dadosAtividade.codigo || !dadosAtividade.nome || !dadosAtividade.ciclo) {
                return res.status(400).json({
                    sucesso: false,
                    erro: 'Código, nome e ciclo são obrigatórios'
                });
            }

            // Verificar se o código já existe
            const atividadeExistente = await this.atividadeModel.obterAtividade(dadosAtividade.codigo);
            if (atividadeExistente) {
                return res.status(400).json({
                    sucesso: false,
                    erro: 'Já existe uma atividade com este código'
                });
            }

            const novaAtividade = await this.atividadeModel.criarAtividade(dadosAtividade);

            res.status(201).json({
                sucesso: true,
                atividade: novaAtividade,
                mensagem: 'Atividade criada com sucesso'
            });
        } catch (error) {
            console.error('Erro ao criar atividade:', error);
            res.status(500).json({
                sucesso: false,
                erro: 'Erro interno do servidor'
            });
        }
    }

    /**
     * Atualiza uma atividade
     */
    async atualizarAtividade(req, res) {
        try {
            const { id } = req.params;
            const dadosAtualizacao = req.body;

            const atividadeAtualizada = await this.atividadeModel.atualizarAtividade(id, dadosAtualizacao);

            res.json({
                sucesso: true,
                atividade: atividadeAtualizada,
                mensagem: 'Atividade atualizada com sucesso'
            });
        } catch (error) {
            console.error('Erro ao atualizar atividade:', error);
            
            if (error.message === 'Atividade não encontrada') {
                return res.status(404).json({
                    sucesso: false,
                    erro: error.message
                });
            }

            res.status(500).json({
                sucesso: false,
                erro: 'Erro interno do servidor'
            });
        }
    }

    /**
     * Remove uma atividade
     */
    async removerAtividade(req, res) {
        try {
            const { id } = req.params;
            
            await this.atividadeModel.removerAtividade(id);

            res.json({
                sucesso: true,
                mensagem: 'Atividade removida com sucesso'
            });
        } catch (error) {
            console.error('Erro ao remover atividade:', error);
            
            if (error.message === 'Atividade não encontrada') {
                return res.status(404).json({
                    sucesso: false,
                    erro: error.message
                });
            }

            res.status(500).json({
                sucesso: false,
                erro: 'Erro interno do servidor'
            });
        }
    }

    /**
     * Atribui atividade a um grupo
     */
    async atribuirAtividadeAoGrupo(req, res) {
        try {
            const { id } = req.params;
            const { grupoId, papel } = req.body;

            if (!grupoId) {
                return res.status(400).json({
                    sucesso: false,
                    erro: 'ID do grupo é obrigatório'
                });
            }

            // Verificar se o grupo existe
            const grupo = await this.grupoModel.obterGrupo(grupoId);
            if (!grupo) {
                return res.status(404).json({
                    sucesso: false,
                    erro: 'Grupo não encontrado'
                });
            }

            const atividadeAtualizada = await this.atividadeModel.atribuirAtividadeAoGrupo(id, grupoId, papel);

            res.json({
                sucesso: true,
                atividade: atividadeAtualizada,
                mensagem: `Atividade atribuída ao grupo ${grupo.nome} com sucesso`
            });
        } catch (error) {
            console.error('Erro ao atribuir atividade ao grupo:', error);
            
            if (error.message === 'Atividade não encontrada') {
                return res.status(404).json({
                    sucesso: false,
                    erro: error.message
                });
            }

            res.status(500).json({
                sucesso: false,
                erro: 'Erro interno do servidor'
            });
        }
    }

    /**
     * Obtém atividades de um ciclo específico
     */
    async obterAtividadesDoCiclo(req, res) {
        try {
            const { ciclo } = req.params;
            const atividades = await this.atividadeModel.obterAtividadesDoCiclo(ciclo);

            res.json({
                sucesso: true,
                ciclo: parseInt(ciclo),
                atividades: atividades,
                total: atividades.length
            });
        } catch (error) {
            console.error('Erro ao obter atividades do ciclo:', error);
            res.status(500).json({
                sucesso: false,
                erro: 'Erro interno do servidor'
            });
        }
    }

    /**
     * Obtém atividades de um grupo específico
     */
    async obterAtividadesDoGrupo(req, res) {
        try {
            const { grupoId } = req.params;
            const atividades = await this.atividadeModel.obterAtividadesDoGrupo(grupoId);

            res.json({
                sucesso: true,
                grupoId: grupoId,
                atividades: atividades,
                total: atividades.length
            });
        } catch (error) {
            console.error('Erro ao obter atividades do grupo:', error);
            res.status(500).json({
                sucesso: false,
                erro: 'Erro interno do servidor'
            });
        }
    }

    /**
     * Reordena atividades de um ciclo
     */
    async reordenarAtividades(req, res) {
        try {
            const { ciclo } = req.params;
            const { novaOrdem } = req.body;

            if (!Array.isArray(novaOrdem)) {
                return res.status(400).json({
                    sucesso: false,
                    erro: 'Nova ordem deve ser um array'
                });
            }

            const atividadesReordenadas = await this.atividadeModel.reordenarAtividades(ciclo, novaOrdem);

            res.json({
                sucesso: true,
                atividades: atividadesReordenadas,
                mensagem: 'Atividades reordenadas com sucesso'
            });
        } catch (error) {
            console.error('Erro ao reordenar atividades:', error);
            res.status(500).json({
                sucesso: false,
                erro: 'Erro interno do servidor'
            });
        }
    }

    /**
     * Obtém fluxo completo estruturado
     */
    async obterFluxoCompleto(req, res) {
        try {
            const fluxo = await this.atividadeModel.obterFluxoCompleto();

            res.json({
                sucesso: true,
                fluxo: fluxo
            });
        } catch (error) {
            console.error('Erro ao obter fluxo completo:', error);
            res.status(500).json({
                sucesso: false,
                erro: 'Erro interno do servidor'
            });
        }
    }

    /**
     * Inicializa atividades padrão
     */
    async inicializarAtividadesPadrao(req, res) {
        try {
            await this.atividadeModel.inicializarAtividadesPadrao();

            res.json({
                sucesso: true,
                mensagem: 'Atividades padrão inicializadas com sucesso'
            });
        } catch (error) {
            console.error('Erro ao inicializar atividades padrão:', error);
            res.status(500).json({
                sucesso: false,
                erro: 'Erro interno do servidor'
            });
        }
    }

    /**
     * CRUD de Grupos - Criar grupo
     */
    async criarGrupo(req, res) {
        try {
            const dadosGrupo = {
                ...req.body,
                criadoPor: req.user?.username || req.session?.user?.username || 'anonimo'
            };

            // Validações básicas
            if (!dadosGrupo.nome || !dadosGrupo.tipo) {
                return res.status(400).json({
                    sucesso: false,
                    erro: 'Nome e tipo são obrigatórios'
                });
            }

            // Verificar se o grupo já existe
            const grupoExistente = await this.grupoModel.obterGrupoPorNome(dadosGrupo.nome);
            if (grupoExistente) {
                return res.status(400).json({
                    sucesso: false,
                    erro: 'Já existe um grupo com este nome'
                });
            }

            const novoGrupo = await this.grupoModel.criarGrupo(dadosGrupo);

            res.status(201).json({
                sucesso: true,
                grupo: novoGrupo,
                mensagem: 'Grupo criado com sucesso'
            });
        } catch (error) {
            console.error('Erro ao criar grupo:', error);
            res.status(500).json({
                sucesso: false,
                erro: 'Erro interno do servidor'
            });
        }
    }

    /**
     * CRUD de Grupos - Atualizar grupo
     */
    async atualizarGrupo(req, res) {
        try {
            const { id } = req.params;
            const dadosAtualizacao = req.body;

            const grupoAtualizado = await this.grupoModel.atualizarGrupo(id, dadosAtualizacao);

            res.json({
                sucesso: true,
                grupo: grupoAtualizado,
                mensagem: 'Grupo atualizado com sucesso'
            });
        } catch (error) {
            console.error('Erro ao atualizar grupo:', error);
            
            if (error.message === 'Grupo não encontrado') {
                return res.status(404).json({
                    sucesso: false,
                    erro: error.message
                });
            }

            res.status(500).json({
                sucesso: false,
                erro: 'Erro interno do servidor'
            });
        }
    }

    /**
     * CRUD de Grupos - Remover grupo
     */
    async removerGrupo(req, res) {
        try {
            const { id } = req.params;
            
            await this.grupoModel.removerGrupo(id);

            res.json({
                sucesso: true,
                mensagem: 'Grupo removido com sucesso'
            });
        } catch (error) {
            console.error('Erro ao remover grupo:', error);
            
            if (error.message === 'Grupo não encontrado') {
                return res.status(404).json({
                    sucesso: false,
                    erro: error.message
                });
            }

            res.status(500).json({
                sucesso: false,
                erro: 'Erro interno do servidor'
            });
        }
    }
}

// Inicializar controlador
let controller;

function initController(db) {
    controller = new CustomizacaoController(db);
}

// Rotas para Atividades
router.get('/atividades', (req, res) => controller.listarAtividades(req, res));
router.get('/atividades/:id', (req, res) => controller.obterAtividade(req, res));
router.post('/atividades', (req, res) => controller.criarAtividade(req, res));
router.put('/atividades/:id', (req, res) => controller.atualizarAtividade(req, res));
router.delete('/atividades/:id', (req, res) => controller.removerAtividade(req, res));

router.put('/atividades/:id/atribuir-grupo', (req, res) => controller.atribuirAtividadeAoGrupo(req, res));
router.get('/atividades/ciclo/:ciclo', (req, res) => controller.obterAtividadesDoCiclo(req, res));
router.get('/atividades/grupo/:grupoId', (req, res) => controller.obterAtividadesDoGrupo(req, res));
router.put('/atividades/ciclo/:ciclo/reordenar', (req, res) => controller.reordenarAtividades(req, res));

router.get('/fluxo-completo', (req, res) => controller.obterFluxoCompleto(req, res));
router.post('/inicializar-atividades-padrao', (req, res) => controller.inicializarAtividadesPadrao(req, res));

// Rotas para Grupos (CRUD adicional)
router.post('/grupos', (req, res) => controller.criarGrupo(req, res));
router.put('/grupos/:id', (req, res) => controller.atualizarGrupo(req, res));
router.delete('/grupos/:id', (req, res) => controller.removerGrupo(req, res));

module.exports = { router, initController };

