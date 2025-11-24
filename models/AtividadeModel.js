const { ObjectId } = require('mongodb');

/**
 * Modelo para gerenciamento de atividades customizáveis do fluxo de processo
 */
class AtividadeModel {
    constructor(db) {
        this.db = db;
        this.collection = db.collection('atividades');
        this.atribuicoesCollection = db.collection('atribuicoes_atividades');
    }

    /**
     * Inicializa atividades padrão se não existirem
     */
    async inicializarAtividadesPadrao() {
        try {
            const count = await this.collection.countDocuments();
            
            if (count === 0) {
                const atividadesPadrao = [
                    // Ciclo 1: Detecção
                    {
                        codigo: '1.1',
                        nome: 'Escopo',
                        descricao: 'Definir escopo da análise de vulnerabilidades',
                        cicloId: 1,
                        cicloNome: 'Detecção',
                        ordem: 1,
                        tempoEstimado: 2, // horas
                        ativo: true,
                        criadoEm: new Date(),
                        atualizadoEm: new Date()
                    },
                    {
                        codigo: '1.2',
                        nome: 'Otimizar Ferramentas',
                        descricao: 'Configurar e otimizar ferramentas de análise',
                        cicloId: 1,
                        cicloNome: 'Detecção',
                        ordem: 2,
                        tempoEstimado: 4,
                        ativo: true,
                        criadoEm: new Date(),
                        atualizadoEm: new Date()
                    },
                    {
                        codigo: '1.3',
                        nome: 'Realizar Testes',
                        descricao: 'Executar testes de vulnerabilidade',
                        cicloId: 1,
                        cicloNome: 'Detecção',
                        ordem: 3,
                        tempoEstimado: 8,
                        ativo: true,
                        criadoEm: new Date(),
                        atualizadoEm: new Date()
                    },
                    {
                        codigo: '1.4',
                        nome: 'Verificar Resultados',
                        descricao: 'Analisar e validar resultados dos testes',
                        cicloId: 1,
                        cicloNome: 'Detecção',
                        ordem: 4,
                        tempoEstimado: 3,
                        ativo: true,
                        criadoEm: new Date(),
                        atualizadoEm: new Date()
                    },
                    // Ciclo 2: Relatórios
                    {
                        codigo: '2.1',
                        nome: 'Criar Grupos de Ativos',
                        descricao: 'Organizar ativos por grupos e criticidade',
                        cicloId: 2,
                        cicloNome: 'Relatórios',
                        ordem: 1,
                        tempoEstimado: 3,
                        ativo: true,
                        criadoEm: new Date(),
                        atualizadoEm: new Date()
                    },
                    {
                        codigo: '2.2',
                        nome: 'Definir/Refinar Métricas',
                        descricao: 'Estabelecer métricas de avaliação',
                        cicloId: 2,
                        cicloNome: 'Relatórios',
                        ordem: 2,
                        tempoEstimado: 2,
                        ativo: true,
                        criadoEm: new Date(),
                        atualizadoEm: new Date()
                    },
                    {
                        codigo: '2.3',
                        nome: 'Gerar Relatórios',
                        descricao: 'Criar relatórios detalhados das vulnerabilidades',
                        cicloId: 2,
                        cicloNome: 'Relatórios',
                        ordem: 3,
                        tempoEstimado: 4,
                        ativo: true,
                        criadoEm: new Date(),
                        atualizadoEm: new Date()
                    },
                    {
                        codigo: '2.4',
                        nome: 'Apresentar Relatórios',
                        descricao: 'Apresentar resultados para stakeholders',
                        cicloId: 2,
                        cicloNome: 'Relatórios',
                        ordem: 4,
                        tempoEstimado: 2,
                        ativo: true,
                        criadoEm: new Date(),
                        atualizadoEm: new Date()
                    },
                    // Ciclo 3: Remediação
                    {
                        codigo: '3.1',
                        nome: 'Priorizar Vulnerabilidades',
                        descricao: 'Definir prioridades de correção',
                        cicloId: 3,
                        cicloNome: 'Remediação',
                        ordem: 1,
                        tempoEstimado: 3,
                        ativo: true,
                        criadoEm: new Date(),
                        atualizadoEm: new Date()
                    },
                    {
                        codigo: '3.2',
                        nome: 'Planejar Remediação',
                        descricao: 'Elaborar plano de correção',
                        cicloId: 3,
                        cicloNome: 'Remediação',
                        ordem: 2,
                        tempoEstimado: 4,
                        ativo: true,
                        criadoEm: new Date(),
                        atualizadoEm: new Date()
                    },
                    {
                        codigo: '3.3',
                        nome: 'Implementar Remediação',
                        descricao: 'Executar correções das vulnerabilidades',
                        cicloId: 3,
                        cicloNome: 'Remediação',
                        ordem: 3,
                        tempoEstimado: 12,
                        ativo: true,
                        criadoEm: new Date(),
                        atualizadoEm: new Date()
                    },
                    {
                        codigo: '3.4',
                        nome: 'Verificar Remediação',
                        descricao: 'Validar efetividade das correções',
                        cicloId: 3,
                        cicloNome: 'Remediação',
                        ordem: 4,
                        tempoEstimado: 4,
                        ativo: true,
                        criadoEm: new Date(),
                        atualizadoEm: new Date()
                    }
                ];

                await this.collection.insertMany(atividadesPadrao);
                console.log('Atividades padrão inicializadas com sucesso');
            }
        } catch (error) {
            console.error('Erro ao inicializar atividades padrão:', error);
            throw error;
        }
    }

    /**
     * Obtém todas as atividades organizadas por ciclo
     */
    async obterFluxoCompleto() {
        try {
            const atividades = await this.collection.find({ ativo: true })
                .sort({ cicloId: 1, ordem: 1 })
                .toArray();

            const ciclos = {};
            
            atividades.forEach(atividade => {
                const cicloId = atividade.cicloId;
                const cicloNome = atividade.cicloNome;
                
                if (!ciclos[cicloId]) {
                    ciclos[cicloId] = {
                        id: cicloId,
                        nome: cicloNome,
                        atividades: []
                    };
                }
                
                ciclos[cicloId].atividades.push(atividade);
            });

            return {
                ciclos: Object.values(ciclos),
                totalAtividades: atividades.length
            };
        } catch (error) {
            console.error('Erro ao obter fluxo completo:', error);
            throw error;
        }
    }

    /**
     * Cria nova atividade
     */
    async criarAtividade(dadosAtividade) {
        try {
            const novaAtividade = {
                ...dadosAtividade,
                ativo: true,
                criadoEm: new Date(),
                atualizadoEm: new Date()
            };

            const resultado = await this.collection.insertOne(novaAtividade);
            return await this.collection.findOne({ _id: resultado.insertedId });
        } catch (error) {
            console.error('Erro ao criar atividade:', error);
            throw error;
        }
    }

    /**
     * Atualiza atividade existente
     */
    async atualizarAtividade(id, dadosAtualizacao) {
        try {
            const dadosParaAtualizar = {
                ...dadosAtualizacao,
                atualizadoEm: new Date()
            };

            const resultado = await this.collection.updateOne(
                { _id: new ObjectId(id) },
                { $set: dadosParaAtualizar }
            );

            if (resultado.matchedCount === 0) {
                throw new Error('Atividade não encontrada');
            }

            return await this.collection.findOne({ _id: new ObjectId(id) });
        } catch (error) {
            console.error('Erro ao atualizar atividade:', error);
            throw error;
        }
    }

    /**
     * Remove atividade (soft delete)
     */
    async removerAtividade(id) {
        try {
            // Verificar se a atividade está sendo usada em workflows ativos
            const workflowsAtivos = await this.db.collection('workflows').countDocuments({
                'estadoAtual': { $regex: new RegExp(id, 'i') },
                status: 'ativo'
            });

            if (workflowsAtivos > 0) {
                throw new Error('Não é possível remover atividade que está sendo usada em workflows ativos');
            }

            const resultado = await this.collection.updateOne(
                { _id: new ObjectId(id) },
                { 
                    $set: { 
                        ativo: false,
                        removidoEm: new Date(),
                        atualizadoEm: new Date()
                    }
                }
            );

            if (resultado.matchedCount === 0) {
                throw new Error('Atividade não encontrada');
            }

            return { sucesso: true, mensagem: 'Atividade removida com sucesso' };
        } catch (error) {
            console.error('Erro ao remover atividade:', error);
            throw error;
        }
    }

    /**
     * Obtém atividade por ID
     */
    async obterAtividadePorId(id) {
        try {
            return await this.collection.findOne({ _id: new ObjectId(id) });
        } catch (error) {
            console.error('Erro ao obter atividade por ID:', error);
            throw error;
        }
    }

    /**
     * Obtém atividade (alias para obterAtividadePorId)
     */
    async obterAtividade(id) {
        return await this.obterAtividadePorId(id);
    }

    /**
     * Obtém atividade por código
     */
    async obterAtividadePorCodigo(codigo) {
        try {
            return await this.collection.findOne({ codigo: codigo, ativo: true });
        } catch (error) {
            console.error('Erro ao obter atividade por código:', error);
            throw error;
        }
    }

    /**
     * Reordena atividades dentro de um ciclo
     */
    async reordenarAtividades(cicloId, novaOrdem) {
        try {
            const operacoes = novaOrdem.map((item, index) => ({
                updateOne: {
                    filter: { _id: new ObjectId(item.id) },
                    update: { 
                        $set: { 
                            ordem: index + 1,
                            atualizadoEm: new Date()
                        }
                    }
                }
            }));

            await this.collection.bulkWrite(operacoes);
            return { sucesso: true, mensagem: 'Atividades reordenadas com sucesso' };
        } catch (error) {
            console.error('Erro ao reordenar atividades:', error);
            throw error;
        }
    }

    /**
     * Atribui atividade a um grupo
     */
    async atribuirAtividadeAoGrupo(atividadeId, grupoId, papel, opcoes = {}) {
        try {
            const atribuicao = {
                atividadeId: new ObjectId(atividadeId),
                grupoId: new ObjectId(grupoId),
                papel: papel,
                requerAprovacao: opcoes.requerAprovacao || false,
                notificarEmail: opcoes.notificarEmail || true,
                ativo: true,
                criadoEm: new Date(),
                atualizadoEm: new Date()
            };

            // Verificar se já existe atribuição para esta atividade
            const atribuicaoExistente = await this.atribuicoesCollection.findOne({
                atividadeId: new ObjectId(atividadeId),
                ativo: true
            });

            if (atribuicaoExistente) {
                // Atualizar atribuição existente
                await this.atribuicoesCollection.updateOne(
                    { _id: atribuicaoExistente._id },
                    { $set: { ...atribuicao, _id: atribuicaoExistente._id } }
                );
            } else {
                // Criar nova atribuição
                await this.atribuicoesCollection.insertOne(atribuicao);
            }

            return { sucesso: true, mensagem: 'Atividade atribuída ao grupo com sucesso' };
        } catch (error) {
            console.error('Erro ao atribuir atividade ao grupo:', error);
            throw error;
        }
    }

    /**
     * Obtém atribuições de atividades aos grupos
     */
    async obterAtribuicoes() {
        try {
            const pipeline = [
                {
                    $match: { ativo: true }
                },
                {
                    $lookup: {
                        from: 'atividades',
                        localField: 'atividadeId',
                        foreignField: '_id',
                        as: 'atividade'
                    }
                },
                {
                    $lookup: {
                        from: 'grupos',
                        localField: 'grupoId',
                        foreignField: '_id',
                        as: 'grupo'
                    }
                },
                {
                    $unwind: '$atividade'
                },
                {
                    $unwind: '$grupo'
                },
                {
                    $project: {
                        atividadeCodigo: '$atividade.codigo',
                        atividadeNome: '$atividade.nome',
                        grupoNome: '$grupo.nome',
                        papel: 1,
                        requerAprovacao: 1,
                        notificarEmail: 1,
                        criadoEm: 1
                    }
                }
            ];

            return await this.atribuicoesCollection.aggregate(pipeline).toArray();
        } catch (error) {
            console.error('Erro ao obter atribuições:', error);
            throw error;
        }
    }

    /**
     * Remove atribuição de atividade
     */
    async removerAtribuicao(atribuicaoId) {
        try {
            const resultado = await this.atribuicoesCollection.updateOne(
                { _id: new ObjectId(atribuicaoId) },
                { 
                    $set: { 
                        ativo: false,
                        removidoEm: new Date(),
                        atualizadoEm: new Date()
                    }
                }
            );

            if (resultado.matchedCount === 0) {
                throw new Error('Atribuição não encontrada');
            }

            return { sucesso: true, mensagem: 'Atribuição removida com sucesso' };
        } catch (error) {
            console.error('Erro ao remover atribuição:', error);
            throw error;
        }
    }

    /**
     * Obtém grupo responsável por uma atividade
     */
    async obterGrupoResponsavel(atividadeId) {
        try {
            const pipeline = [
                {
                    $match: { 
                        atividadeId: new ObjectId(atividadeId),
                        ativo: true 
                    }
                },
                {
                    $lookup: {
                        from: 'grupos',
                        localField: 'grupoId',
                        foreignField: '_id',
                        as: 'grupo'
                    }
                },
                {
                    $unwind: '$grupo'
                },
                {
                    $project: {
                        grupoId: '$grupo._id',
                        grupoNome: '$grupo.nome',
                        papel: 1,
                        requerAprovacao: 1
                    }
                }
            ];

            const resultado = await this.atribuicoesCollection.aggregate(pipeline).toArray();
            return resultado.length > 0 ? resultado[0] : null;
        } catch (error) {
            console.error('Erro ao obter grupo responsável:', error);
            throw error;
        }
    }
}

module.exports = AtividadeModel;

