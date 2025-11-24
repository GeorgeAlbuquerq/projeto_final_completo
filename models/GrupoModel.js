const { ObjectId } = require('mongodb');

/**
 * Modelo de dados para Grupos de Usuários do Workflow
 */
class GrupoModel {
    constructor(db) {
        this.db = db;
        this.collection = db.collection('grupos');
    }

    /**
     * Lista todos os grupos
     */
    async listarGrupos(filtros = {}) {
        try {
            const query = {};
            
            if (filtros.ativo !== undefined) {
                query.ativo = filtros.ativo;
            }
            
            if (filtros.tipo) {
                query.tipo = filtros.tipo;
            }

            const grupos = await this.collection.find(query).toArray();
            return grupos;
        } catch (error) {
            console.error('Erro ao listar grupos:', error);
            throw error;
        }
    }

    /**
     * Obtém um grupo específico
     */
    async obterGrupo(grupoId) {
        try {
            const query = ObjectId.isValid(grupoId) 
                ? { _id: new ObjectId(grupoId) }
                : { nome: grupoId };
                
            const grupo = await this.collection.findOne(query);
            return grupo;
        } catch (error) {
            console.error('Erro ao obter grupo:', error);
            throw error;
        }
    }

    /**
     * Cria um novo grupo
     */
    async criarGrupo(dadosGrupo) {
        try {
            const grupo = {
                nome: dadosGrupo.nome,
                descricao: dadosGrupo.descricao || '',
                tipo: dadosGrupo.tipo,
                
                membros: [],
                
                responsabilidades: dadosGrupo.responsabilidades || [],
                
                notificacoes: {
                    email: dadosGrupo.notificacoes?.email || true,
                    sms: dadosGrupo.notificacoes?.sms || false,
                    webhook: dadosGrupo.notificacoes?.webhook || "",
                    frequencia: dadosGrupo.notificacoes?.frequencia || "imediata"
                },
                
                ativo: true,
                criadoEm: new Date(),
                atualizadoEm: new Date(),
                criadoPor: dadosGrupo.criadoPor || 'sistema'
            };

            const resultado = await this.collection.insertOne(grupo);
            return { ...grupo, _id: resultado.insertedId };
        } catch (error) {
            console.error('Erro ao criar grupo:', error);
            throw error;
        }
    }

    /**
     * Adiciona membro ao grupo
     */
    async adicionarMembro(grupoId, dadosMembro) {
        try {
            const membro = {
                usuarioId: dadosMembro.usuarioId,
                nome: dadosMembro.nome,
                email: dadosMembro.email,
                papel: dadosMembro.papel || "membro",
                ativo: true,
                adicionadoEm: new Date()
            };

            const query = ObjectId.isValid(grupoId) 
                ? { _id: new ObjectId(grupoId) }
                : { nome: grupoId };

            const resultado = await this.collection.updateOne(
                query,
                {
                    $push: { membros: membro },
                    $set: { atualizadoEm: new Date() }
                }
            );

            if (resultado.matchedCount === 0) {
                throw new Error('Grupo não encontrado');
            }

            return await this.obterGrupo(grupoId);
        } catch (error) {
            console.error('Erro ao adicionar membro:', error);
            throw error;
        }
    }

    /**
     * Remove membro do grupo
     */
    async removerMembro(grupoId, usuarioId) {
        try {
            const query = ObjectId.isValid(grupoId) 
                ? { _id: new ObjectId(grupoId) }
                : { nome: grupoId };

            const resultado = await this.collection.updateOne(
                query,
                {
                    $pull: { membros: { usuarioId: usuarioId } },
                    $set: { atualizadoEm: new Date() }
                }
            );

            if (resultado.matchedCount === 0) {
                throw new Error('Grupo não encontrado');
            }

            return await this.obterGrupo(grupoId);
        } catch (error) {
            console.error('Erro ao remover membro:', error);
            throw error;
        }
    }

    /**
     * Atualiza papel do membro
     */
    async atualizarPapelMembro(grupoId, usuarioId, novoPapel) {
        try {
            const query = ObjectId.isValid(grupoId) 
                ? { _id: new ObjectId(grupoId) }
                : { nome: grupoId };

            const resultado = await this.collection.updateOne(
                { ...query, "membros.usuarioId": usuarioId },
                {
                    $set: { 
                        "membros.$.papel": novoPapel,
                        atualizadoEm: new Date()
                    }
                }
            );

            if (resultado.matchedCount === 0) {
                throw new Error('Grupo ou membro não encontrado');
            }

            return await this.obterGrupo(grupoId);
        } catch (error) {
            console.error('Erro ao atualizar papel do membro:', error);
            throw error;
        }
    }

    /**
     * Obtém grupos de um usuário
     */
    async obterGruposDoUsuario(usuarioId) {
        try {
            const grupos = await this.collection.find({
                "membros.usuarioId": usuarioId,
                "membros.ativo": true,
                ativo: true
            }).toArray();

            return grupos;
        } catch (error) {
            console.error('Erro ao obter grupos do usuário:', error);
            throw error;
        }
    }

    /**
     * Obtém membros de um grupo
     */
    async obterMembrosDoGrupo(nomeOuId) {
        try {
            console.log('[GrupoModel.obterMembrosDoGrupo] Buscando grupo:', nomeOuId);
            
            // Tentar buscar por ID primeiro
            let grupo = null;
            
            // Se parece com ObjectId (24 caracteres hexadecimais)
            if (nomeOuId && nomeOuId.length === 24 && /^[0-9a-fA-F]{24}$/.test(nomeOuId)) {
                console.log('[GrupoModel.obterMembrosDoGrupo] Buscando por ID...');
                const { ObjectId } = require('mongodb');
                grupo = await this.collection.findOne({ _id: new ObjectId(nomeOuId) });
            }
            
            // Se não encontrou por ID, tentar por nome
            if (!grupo) {
                console.log('[GrupoModel.obterMembrosDoGrupo] Buscando por nome...');
                grupo = await this.collection.findOne({ nome: nomeOuId });
            }
            
            if (!grupo) {
                console.log('[GrupoModel.obterMembrosDoGrupo] Grupo não encontrado');
                return [];
            }
            
            console.log(`[GrupoModel.obterMembrosDoGrupo] Grupo encontrado: ${grupo.nome}`);
            console.log(`[GrupoModel.obterMembrosDoGrupo] Total de membros: ${grupo.membros ? grupo.membros.length : 0}`);

            const membrosAtivos = grupo.membros ? grupo.membros.filter(membro => membro.ativo) : [];
            console.log(`[GrupoModel.obterMembrosDoGrupo] Membros ativos: ${membrosAtivos.length}`);
            
            return membrosAtivos;
        } catch (error) {
            console.error('Erro ao obter membros do grupo:', error);
            throw error;
        }
    }

    /**
     * Inicializa grupos padrão do workflow
     */
    async inicializarGruposPadrao() {
        try {
            const gruposPadrao = [
                {
                    nome: "ETIR",
                    descricao: "Equipe de Tratamento e Resposta a Incidentes em Redes Computacionais",
                    tipo: "workflow",
                    responsabilidades: [
                        "1.1 - Escopo",
                        "1.4 - Verificar Resultados", 
                        "2.2 - Priorizar Correções",
                        "2.4 - Aprovar Plano",
                        "3.1 - Coordenar Correções",
                        "3.4 - Verificar Efetividade"
                    ],
                    notificacoes: {
                        email: true,
                        sms: false,
                        webhook: "",
                        frequencia: "imediata"
                    },
                    ativo: true,
                    criadoEm: new Date(),
                    atualizadoEm: new Date(),
                    criadoPor: "sistema"
                },
                {
                    nome: "Equipe de TI",
                    descricao: "Equipe de Tecnologia da Informação",
                    tipo: "workflow",
                    responsabilidades: [
                        "1.2 - Otimizar Ferramentas",
                        "1.3 - Realizar Testes",
                        "2.1 - Comunicar Impactos",
                        "2.3 - Planejar Remediação",
                        "3.3 - Testar Correções"
                    ],
                    notificacoes: {
                        email: true,
                        sms: false,
                        webhook: "",
                        frequencia: "imediata"
                    },
                    ativo: true,
                    criadoEm: new Date(),
                    atualizadoEm: new Date(),
                    criadoPor: "sistema"
                },
                {
                    nome: "Equipe de Desenvolvimento",
                    descricao: "Equipe de Desenvolvimento de Software",
                    tipo: "workflow",
                    responsabilidades: [
                        "3.2 - Implementar Correções"
                    ],
                    notificacoes: {
                        email: true,
                        sms: false,
                        webhook: "",
                        frequencia: "imediata"
                    },
                    ativo: true,
                    criadoEm: new Date(),
                    atualizadoEm: new Date(),
                    criadoPor: "sistema"
                }
            ];

            // Verificar se os grupos já existem
            for (const grupoPadrao of gruposPadrao) {
                const grupoExistente = await this.collection.findOne({ nome: grupoPadrao.nome });
                
                if (!grupoExistente) {
                    await this.collection.insertOne(grupoPadrao);
                    console.log(`Grupo padrão criado: ${grupoPadrao.nome}`);
                } else {
                    console.log(`Grupo padrão já existe: ${grupoPadrao.nome}`);
                }
            }

            return true;
        } catch (error) {
            console.error('Erro ao inicializar grupos padrão:', error);
            throw error;
        }
    }

    /**
     * Atualiza grupo
     */
    async atualizarGrupo(grupoId, dadosAtualizacao) {
        try {
            const query = ObjectId.isValid(grupoId) 
                ? { _id: new ObjectId(grupoId) }
                : { nome: grupoId };

            const resultado = await this.collection.updateOne(
                query,
                {
                    $set: {
                        ...dadosAtualizacao,
                        atualizadoEm: new Date()
                    }
                }
            );

            if (resultado.matchedCount === 0) {
                throw new Error('Grupo não encontrado');
            }

            return await this.obterGrupo(grupoId);
        } catch (error) {
            console.error('Erro ao atualizar grupo:', error);
            throw error;
        }
    }

    /**
     * Obtém grupo por nome
     */
    async obterGrupoPorNome(nome) {
        try {
            const grupo = await this.collection.findOne({ nome: nome });
            return grupo;
        } catch (error) {
            console.error('Erro ao obter grupo por nome:', error);
            throw error;
        }
    }

    /**
     * Verifica se um usuário pertence a um grupo
     */
    async usuarioPertenceAoGrupo(usuarioId, grupoId) {
        try {
            const query = ObjectId.isValid(grupoId) 
                ? { _id: new ObjectId(grupoId) }
                : { nome: grupoId };

            const grupo = await this.collection.findOne({
                ...query,
                "membros.usuarioId": usuarioId,
                "membros.ativo": true,
                ativo: true
            });

            return grupo !== null;
        } catch (error) {
            console.error('Erro ao verificar se usuário pertence ao grupo:', error);
            return false;
        }
    }

    /**
     * Remove grupo
     */
    async removerGrupo(grupoId) {
        try {
            const query = ObjectId.isValid(grupoId) 
                ? { _id: new ObjectId(grupoId) }
                : { nome: grupoId };

            const resultado = await this.collection.deleteOne(query);

            if (resultado.deletedCount === 0) {
                throw new Error('Grupo não encontrado');
            }

            return true;
        } catch (error) {
            console.error('Erro ao remover grupo:', error);
            throw error;
        }
    }
}

module.exports = GrupoModel;

