const GrupoModel = require('../models/GrupoModel');

/**
 * Controlador para gerenciamento de grupos
 */
class GrupoController {
    
    /**
     * Listar todos os grupos
     */
    static async listarGrupos(req, res) {
        try {
            const grupos = await GrupoModel.listar();
            
            res.json({
                sucesso: true,
                grupos
            });
            
        } catch (error) {
            console.error('Erro ao listar grupos:', error);
            res.status(500).json({
                sucesso: false,
                erro: 'Erro interno do servidor'
            });
        }
    }
    
    /**
     * Obter grupo específico
     */
    static async obterGrupo(req, res) {
        try {
            const { id } = req.params;
            
            const grupo = await GrupoModel.buscarPorId(id);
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
            
        } catch (error) {
            console.error('Erro ao obter grupo:', error);
            res.status(500).json({
                sucesso: false,
                erro: 'Erro interno do servidor'
            });
        }
    }
    
    /**
     * Criar novo grupo
     */
    static async criarGrupo(req, res) {
        try {
            const { nome, descricao, tipo } = req.body;
            
            if (!nome || !tipo) {
                return res.status(400).json({
                    sucesso: false,
                    erro: 'Nome e tipo são obrigatórios'
                });
            }
            
            // Verificar se já existe um grupo com o mesmo nome
            const grupoExistente = await GrupoModel.buscarPorNome(nome);
            if (grupoExistente) {
                return res.status(400).json({
                    sucesso: false,
                    erro: 'Já existe um grupo com este nome'
                });
            }
            
            const novoGrupo = await GrupoModel.criar({
                nome,
                descricao: descricao || '',
                tipo,
                ativo: true,
                membros: [],
                criadoPor: req.user?.id || 'sistema',
                dataCriacao: new Date()
            });
            
            res.json({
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
     * Adicionar membro ao grupo
     */
    static async adicionarMembro(req, res) {
        try {
            const { id } = req.params;
            const { usuarioId, nome, email, papel = 'membro' } = req.body;
            
            if (!usuarioId || !nome || !email) {
                return res.status(400).json({
                    sucesso: false,
                    erro: 'ID do usuário, nome e email são obrigatórios'
                });
            }
            
            const grupo = await GrupoModel.buscarPorId(id);
            if (!grupo) {
                return res.status(404).json({
                    sucesso: false,
                    erro: 'Grupo não encontrado'
                });
            }
            
            // Verificar se o usuário já é membro
            const membroExistente = grupo.membros.find(m => m.usuarioId === usuarioId && m.ativo);
            if (membroExistente) {
                return res.status(400).json({
                    sucesso: false,
                    erro: 'Usuário já é membro deste grupo'
                });
            }
            
            const novoMembro = {
                usuarioId,
                nome,
                email,
                papel,
                ativo: true,
                dataAdicao: new Date(),
                adicionadoPor: req.user?.id || 'sistema'
            };
            
            const grupoAtualizado = await GrupoModel.adicionarMembro(id, novoMembro);
            
            res.json({
                sucesso: true,
                grupo: grupoAtualizado,
                mensagem: 'Membro adicionado com sucesso'
            });
            
        } catch (error) {
            console.error('Erro ao adicionar membro:', error);
            res.status(500).json({
                sucesso: false,
                erro: 'Erro interno do servidor'
            });
        }
    }
    
    /**
     * Remover membro do grupo
     */
    static async removerMembro(req, res) {
        try {
            const { id, usuarioId } = req.params;
            
            const grupo = await GrupoModel.buscarPorId(id);
            if (!grupo) {
                return res.status(404).json({
                    sucesso: false,
                    erro: 'Grupo não encontrado'
                });
            }
            
            const membro = grupo.membros.find(m => m.usuarioId === usuarioId && m.ativo);
            if (!membro) {
                return res.status(404).json({
                    sucesso: false,
                    erro: 'Membro não encontrado no grupo'
                });
            }
            
            const grupoAtualizado = await GrupoModel.removerMembro(id, usuarioId);
            
            res.json({
                sucesso: true,
                grupo: grupoAtualizado,
                mensagem: 'Membro removido com sucesso'
            });
            
        } catch (error) {
            console.error('Erro ao remover membro:', error);
            res.status(500).json({
                sucesso: false,
                erro: 'Erro interno do servidor'
            });
        }
    }
    
    /**
     * Atualizar papel do membro
     */
    static async atualizarPapelMembro(req, res) {
        try {
            const { id, usuarioId } = req.params;
            const { papel } = req.body;
            
            if (!papel) {
                return res.status(400).json({
                    sucesso: false,
                    erro: 'Papel é obrigatório'
                });
            }
            
            const papeisValidos = ['membro', 'coordenador', 'analista', 'tecnico'];
            if (!papeisValidos.includes(papel)) {
                return res.status(400).json({
                    sucesso: false,
                    erro: 'Papel inválido'
                });
            }
            
            const grupo = await GrupoModel.buscarPorId(id);
            if (!grupo) {
                return res.status(404).json({
                    sucesso: false,
                    erro: 'Grupo não encontrado'
                });
            }
            
            const membro = grupo.membros.find(m => m.usuarioId === usuarioId && m.ativo);
            if (!membro) {
                return res.status(404).json({
                    sucesso: false,
                    erro: 'Membro não encontrado no grupo'
                });
            }
            
            const grupoAtualizado = await GrupoModel.atualizarPapelMembro(id, usuarioId, papel);
            
            res.json({
                sucesso: true,
                grupo: grupoAtualizado,
                mensagem: 'Papel atualizado com sucesso'
            });
            
        } catch (error) {
            console.error('Erro ao atualizar papel do membro:', error);
            res.status(500).json({
                sucesso: false,
                erro: 'Erro interno do servidor'
            });
        }
    }
    
    /**
     * Inicializar grupos padrão do sistema
     */
    static async inicializarGruposPadrao(req, res) {
        try {
            const gruposPadrao = [
                {
                    nome: 'ETIR',
                    descricao: 'Equipe de Prevenção, Tratamento e Resposta a Incidentes Cibernéticos',
                    tipo: 'etir',
                    ativo: true,
                    membros: []
                },
                {
                    nome: 'Equipe de TI',
                    descricao: 'Equipe de Tecnologia da Informação',
                    tipo: 'ti',
                    ativo: true,
                    membros: []
                },
                {
                    nome: 'Equipe de Desenvolvimento',
                    descricao: 'Equipe de Desenvolvimento de Software',
                    tipo: 'desenvolvimento',
                    ativo: true,
                    membros: []
                },
                {
                    nome: 'Gestão de Riscos',
                    descricao: 'Equipe de Análise e Gestão de Riscos',
                    tipo: 'gestao',
                    ativo: true,
                    membros: []
                },
                {
                    nome: 'Gestão',
                    descricao: 'Gestão Executiva',
                    tipo: 'gestao',
                    ativo: true,
                    membros: []
                }
            ];
            
            const gruposCriados = [];
            
            for (const grupoPadrao of gruposPadrao) {
                // Verificar se o grupo já existe
                const grupoExistente = await GrupoModel.buscarPorNome(grupoPadrao.nome);
                if (!grupoExistente) {
                    const novoGrupo = await GrupoModel.criar({
                        ...grupoPadrao,
                        criadoPor: req.user?.id || 'sistema',
                        dataCriacao: new Date()
                    });
                    gruposCriados.push(novoGrupo);
                }
            }
            
            res.json({
                sucesso: true,
                gruposCriados,
                mensagem: `${gruposCriados.length} grupos padrão inicializados`
            });
            
        } catch (error) {
            console.error('Erro ao inicializar grupos padrão:', error);
            res.status(500).json({
                sucesso: false,
                erro: 'Erro interno do servidor'
            });
        }
    }
    
    /**
     * Obter membros de um grupo
     */
    static async obterMembrosDoGrupo(req, res) {
        try {
            const { id } = req.params;
            
            console.log(`[API Grupos] GET /${id}/membros`, req.query);
            console.log('[obterMembrosDoGrupo] Iniciando busca...');
            console.log('[obterMembrosDoGrupo] ID recebido:', id);
            
            // Buscar todos os grupos e filtrar pelo ID
            console.log('[obterMembrosDoGrupo] Listando todos os grupos...');
            const todosGrupos = await GrupoModel.listar();
            console.log(`[obterMembrosDoGrupo] Total de grupos encontrados: ${todosGrupos.length}`);
            
            // Filtrar o grupo pelo ID (suporta tanto _id quanto id)
            const grupo = todosGrupos.find(g => {
                const grupoId = g._id ? g._id.toString() : g.id;
                console.log(`[obterMembrosDoGrupo] Comparando: ${grupoId} === ${id}`);
                return grupoId === id;
            });
            
            if (!grupo) {
                console.log('[obterMembrosDoGrupo] Grupo não encontrado após filtro');
                console.log('[obterMembrosDoGrupo] IDs disponíveis:', todosGrupos.map(g => g._id || g.id));
                return res.status(404).json({
                    sucesso: false,
                    erro: 'Grupo não encontrado'
                });
            }
            
            console.log('[obterMembrosDoGrupo] Grupo encontrado:', grupo.nome);
            console.log('[obterMembrosDoGrupo] Estrutura do grupo:', Object.keys(grupo));
            
            // Buscar membros (suporta vários formatos)
            const membros = grupo.usuarios || grupo.membros || grupo.participantes || [];
            console.log(`[obterMembrosDoGrupo] Encontrados ${membros.length} membros`);
            
            if (membros.length > 0) {
                console.log('[obterMembrosDoGrupo] Primeiro membro:', membros[0]);
            }
            
            res.json({
                sucesso: true,
                membros,
                debug: {
                    grupoNome: grupo.nome,
                    totalMembros: membros.length,
                    camposDisponiveis: Object.keys(grupo)
                }
            });
            
        } catch (error) {
            console.error('[obterMembrosDoGrupo] Erro:', error);
            console.error('[obterMembrosDoGrupo] Stack:', error.stack);
            res.status(500).json({
                sucesso: false,
                erro: 'Erro interno do servidor: ' + error.message
            });
        }
    }
}

module.exports = GrupoController;

