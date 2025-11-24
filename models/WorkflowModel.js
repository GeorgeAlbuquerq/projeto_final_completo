const { ObjectId } = require('mongodb');

/**
 * Modelo de dados para Workflows de Vulnerabilidades
 */
class WorkflowModel {
    constructor(db) {
        this.db = db;
        this.collection = db.collection('workflows');
    }

    /**
     * Cria um novo workflow para uma vulnerabilidade
     */
    async criarWorkflow(dadosVulnerabilidade) {
        console.log('[WorkflowModel.criarWorkflow] Dados recebidos:', JSON.stringify(dadosVulnerabilidade, null, 2));
        
        const workflow = {
            vulnerabilidadeId: dadosVulnerabilidade.vulnerabilidadeId,
            hostId: dadosVulnerabilidade.hostId || dadosVulnerabilidade.vulnerabilidadeId,
            hostName: dadosVulnerabilidade.hostName || 'Host não identificado',
            vulnerabilidadeNome: dadosVulnerabilidade.vulnerabilidadeNome || `Vulnerabilidade ${dadosVulnerabilidade.vulnerabilidadeId}`,
            severidade: dadosVulnerabilidade.severidade || 'Medium',
            
            // Estado inicial sempre é 1.1 (Escopo - ETIR)
            estadoAtual: dadosVulnerabilidade.estadoAtual || "1.1",
            cicloAtual: dadosVulnerabilidade.cicloAtual || 1,
            tarefaAtual: dadosVulnerabilidade.tarefaAtual || "1.1",
            
            // Metadados
            dataInicio: new Date(),
            dataUltimaAtualizacao: new Date(),
            prazoEstimado: this.calcularPrazoEstimado(dadosVulnerabilidade.severidade || 'Medium'),
            prioridade: dadosVulnerabilidade.prioridade || this.calcularPrioridade(dadosVulnerabilidade.severidade || 'Medium'),
            
            // Responsabilidades iniciais
            grupoResponsavelAtual: dadosVulnerabilidade.grupoResponsavelAtual || "ETIR",
            usuarioResponsavelAtual: dadosVulnerabilidade.usuarioResponsavelAtual || null,
            
            // Histórico inicial
            historico: dadosVulnerabilidade.historico || [{
                dataTransicao: new Date(),
                estadoAnterior: null,
                estadoNovo: "1.1",
                usuarioResponsavel: dadosVulnerabilidade.criadoPor || 'sistema',
                grupoResponsavel: "ETIR",
                observacoes: dadosVulnerabilidade.observacoes || "Workflow iniciado automaticamente",
                anexos: []
            }],
            
            // Status
            status: dadosVulnerabilidade.status || "Triagem",
            aguardandoAprovacao: dadosVulnerabilidade.aguardandoAprovacao || false,
            notificacaoEnviada: dadosVulnerabilidade.notificacaoEnviada || false,
            dataUltimaNotificacao: dadosVulnerabilidade.dataUltimaNotificacao || null,
            
            // Dados da vulnerabilidade
            dadosVulnerabilidade: {
                cve: dadosVulnerabilidade.cve || null,
                cvss: dadosVulnerabilidade.cvss || null,
                descricao: dadosVulnerabilidade.descricao || "",
                solucao: dadosVulnerabilidade.solucao || "",
                referencias: dadosVulnerabilidade.referencias || []
            },
            
            // Auditoria
            criadoPor: dadosVulnerabilidade.criadoPor || 'sistema',
            atualizadoPor: dadosVulnerabilidade.atualizadoPor || dadosVulnerabilidade.criadoPor || 'sistema',
            versao: 1
        };
        
        console.log('[WorkflowModel.criarWorkflow] Workflow a ser inserido:', JSON.stringify(workflow, null, 2));

        const resultado = await this.collection.insertOne(workflow);
        const workflowCriado = { ...workflow, _id: resultado.insertedId };
        
        console.log('[WorkflowModel.criarWorkflow] Workflow criado com sucesso:', {
            _id: workflowCriado._id,
            vulnerabilidadeId: workflowCriado.vulnerabilidadeId,
            vulnerabilidadeNome: workflowCriado.vulnerabilidadeNome,
            hostName: workflowCriado.hostName,
            severidade: workflowCriado.severidade
        });
        
        return workflowCriado;
    }

    /**
     * Avança o workflow para o próximo estado
     */
    async avancarWorkflow(workflowId, dadosTransicao) {
        const workflow = await this.collection.findOne({ _id: new ObjectId(workflowId) });
        if (!workflow) {
            throw new Error('Workflow não encontrado');
        }

        const proximoEstado = dadosTransicao.proximoEstado || this.obterProximoEstado(workflow.estadoAtual);
        const proximoCiclo = this.obterCicloDoEstado(proximoEstado);
        const grupoResponsavel = this.obterGrupoResponsavel(proximoEstado);

        // Separar $set e $push para evitar erro do MongoDB
        const dadosSet = {
            estadoAtual: proximoEstado,
            cicloAtual: proximoCiclo,
            tarefaAtual: proximoEstado,
            grupoResponsavelAtual: grupoResponsavel,
            usuarioResponsavelAtual: dadosTransicao.usuarioResponsavel || null,
            dataUltimaAtualizacao: new Date(),
            aguardandoAprovacao: this.estadoRequerAprovacao(proximoEstado),
            notificacaoEnviada: false,
            atualizadoPor: dadosTransicao.usuarioResponsavel,
            versao: workflow.versao + 1
        };

        const dadosPush = {
            historico: {
                dataTransicao: new Date(),
                estadoAnterior: workflow.estadoAtual,
                estadoNovo: proximoEstado,
                usuarioResponsavel: dadosTransicao.usuarioResponsavel,
                grupoResponsavel: grupoResponsavel,
                observacoes: dadosTransicao.observacoes || "",
                anexos: dadosTransicao.anexos || []
            }
        };

        await this.collection.updateOne(
            { _id: new ObjectId(workflowId) },
            { 
                $set: dadosSet,
                $push: dadosPush
            }
        );

        return await this.collection.findOne({ _id: new ObjectId(workflowId) });
    }

    /**
     * Aprova uma transição pendente
     */
    async aprovarTransicao(workflowId, dadosAprovacao) {
        const workflow = await this.collection.findOne({ _id: new ObjectId(workflowId) });
        if (!workflow || !workflow.aguardandoAprovacao) {
            throw new Error('Workflow não encontrado ou não está aguardando aprovação');
        }

        return await this.avancarWorkflow(workflowId, {
            usuarioResponsavel: dadosAprovacao.usuarioResponsavel,
            observacoes: `Aprovado: ${dadosAprovacao.observacoes || ''}`,
            anexos: dadosAprovacao.anexos || []
        });
    }

    /**
     * Rejeita uma transição e retorna ao estado anterior
     */
    async rejeitarTransicao(workflowId, dadosRejeicao) {
        const workflow = await this.collection.findOne({ _id: new ObjectId(workflowId) });
        if (!workflow) {
            throw new Error('Workflow não encontrado');
        }

        const estadoAnterior = this.obterEstadoAnterior(workflow.estadoAtual);
        const cicloAnterior = this.obterCicloDoEstado(estadoAnterior);
        const grupoResponsavel = this.obterGrupoResponsavel(estadoAnterior);

        const atualizacao = {
            estadoAtual: estadoAnterior,
            cicloAtual: cicloAnterior,
            tarefaAtual: estadoAnterior,
            grupoResponsavelAtual: grupoResponsavel,
            dataUltimaAtualizacao: new Date(),
            aguardandoAprovacao: false,
            notificacaoEnviada: false,
            atualizadoPor: dadosRejeicao.usuarioResponsavel,
            versao: workflow.versao + 1,
            $push: {
                historico: {
                    dataTransicao: new Date(),
                    estadoAnterior: workflow.estadoAtual,
                    estadoNovo: estadoAnterior,
                    usuarioResponsavel: dadosRejeicao.usuarioResponsavel,
                    grupoResponsavel: grupoResponsavel,
                    observacoes: `Rejeitado: ${dadosRejeicao.observacoes || ''}`,
                    anexos: dadosRejeicao.anexos || []
                }
            }
        };

        await this.collection.updateOne(
            { _id: new ObjectId(workflowId) },
            atualizacao
        );

        return await this.collection.findOne({ _id: new ObjectId(workflowId) });
    }

    /**
     * Lista workflows com filtros
     */
    async listarWorkflows(filtros = {}, paginacao = {}) {
        const query = {};
        
        // Aceitar array de status ou status único
        if (filtros.status) {
            if (Array.isArray(filtros.status)) {
                query.status = { $in: filtros.status };
            } else {
                query.status = filtros.status;
            }
        }
        if (filtros.grupo) query.grupoResponsavelAtual = filtros.grupo;
        if (filtros.severidade) query.severidade = filtros.severidade;
        if (filtros.ciclo) query.cicloAtual = parseInt(filtros.ciclo);
        if (filtros.usuario) query.usuarioResponsavelAtual = filtros.usuario;

        const opcoes = {
            sort: { dataUltimaAtualizacao: -1 },
            limit: paginacao.limit || 20,
            skip: ((paginacao.page || 1) - 1) * (paginacao.limit || 20)
        };
        
        console.log('[WorkflowModel.listarWorkflows] Query MongoDB:', JSON.stringify(query));
        console.log('[WorkflowModel.listarWorkflows] Opções MongoDB:', JSON.stringify(opcoes));

        const workflows = await this.collection.find(query, opcoes).toArray();
        const total = await this.collection.countDocuments(query);
        
        console.log('[WorkflowModel.listarWorkflows] Total de documentos encontrados:', total);

        return {
            workflows,
            total,
            pagina: paginacao.page || 1,
            totalPaginas: Math.ceil(total / (paginacao.limit || 20))
        };
    }

    /**
     * Obtém resumo para dashboard
     */
    async obterResumo() {
        const pipeline = [
            {
                $group: {
                    _id: null,
                    totalWorkflows: { $sum: 1 },
                    workflowsAtivos: {
                        $sum: { $cond: [{ $in: ["$status", ["Triagem", "Atribuído", "Em Correção", "Em Validação", "Em Andamento"]] }, 1, 0] }
                    },
                    workflowsPendentes: {
                        $sum: { $cond: ["$aguardandoAprovacao", 1, 0] }
                    }
                }
            }
        ];

        const resumoGeral = await this.collection.aggregate(pipeline).toArray();

        // Resumo por severidade
        const porSeveridade = await this.collection.aggregate([
            { $group: { _id: "$severidade", count: { $sum: 1 } } }
        ]).toArray();

        // Resumo por grupo
        const porGrupo = await this.collection.aggregate([
            { $group: { _id: "$grupoResponsavelAtual", count: { $sum: 1 } } }
        ]).toArray();

        return {
            ...resumoGeral[0],
            porSeveridade: porSeveridade.reduce((acc, item) => {
                acc[item._id] = item.count;
                return acc;
            }, {}),
            porGrupo: porGrupo.reduce((acc, item) => {
                acc[item._id] = item.count;
                return acc;
            }, {})
        };
    }

    /**
     * Obtém dados para timeline com porcentagens de progresso
     */
    async obterTimelineProgresso() {
        const statusAtivos = ["Triagem", "Atribuído", "Em Correção", "Em Validação", "Em Andamento"];
        const workflowsAtivos = await this.collection.find({ 
            status: { $in: statusAtivos } 
        }).sort({ dataUltimaAtualizacao: -1 }).toArray();

        const timelineData = workflowsAtivos.map(workflow => {
            const progresso = this.calcularProgressoWorkflow(workflow.estadoAtual);
            const tempoDecorrido = this.calcularTempoDecorrido(workflow.dataInicio);
            const prazoRestante = this.calcularPrazoRestante(workflow.prazoEstimado);
            
            return {
                ...workflow,
                progresso: {
                    porcentagem: progresso,
                    estadoAtual: workflow.estadoAtual,
                    nomeTarefa: this.obterNomeTarefa(workflow.estadoAtual),
                    cicloAtual: workflow.cicloAtual,
                    corCiclo: this.obterCorCiclo(workflow.cicloAtual)
                },
                tempo: {
                    decorrido: tempoDecorrido,
                    prazoRestante: prazoRestante,
                    atrasado: prazoRestante < 0
                }
            };
        });

        // Calcular estatísticas gerais
        const estatisticas = {
            totalAtivos: workflowsAtivos.length,
            progressoMedio: workflowsAtivos.length > 0 ? 
                workflowsAtivos.reduce((acc, w) => acc + this.calcularProgressoWorkflow(w.estadoAtual), 0) / workflowsAtivos.length : 0,
            atrasados: timelineData.filter(w => w.tempo.atrasado).length,
            porCiclo: {
                deteccao: workflowsAtivos.filter(w => w.cicloAtual === 1).length,
                relatorios: workflowsAtivos.filter(w => w.cicloAtual === 2).length,
                remediacao: workflowsAtivos.filter(w => w.cicloAtual === 3).length
            }
        };

        return {
            workflows: timelineData,
            estatisticas
        };
    }

    /**
     * Calcula porcentagem de progresso baseada no estado atual
     */
    calcularProgressoWorkflow(estadoAtual) {
        const estadosProgresso = {
            "1.1": 8.33,   // Escopo (1/12)
            "1.2": 16.66,  // Otimizar Ferramentas (2/12)
            "1.3": 25,     // Realizar Testes (3/12)
            "1.4": 33.33,  // Verificar Resultados (4/12)
            "2.1": 41.66,  // Criar Grupos de Ativos (5/12)
            "2.2": 50,     // Definir/Refinar Métricas (6/12)
            "2.3": 58.33,  // Gerar Relatórios (7/12)
            "2.4": 66.66,  // Apresentar Relatórios (8/12)
            "3.1": 75,     // Priorizar Vulnerabilidades (9/12)
            "3.2": 83.33,  // Planejar Remediação (10/12)
            "3.3": 91.66,  // Implementar Remediação (11/12)
            "3.4": 100,    // Verificar Remediação (12/12)
            "concluido": 100
        };
        
        return estadosProgresso[estadoAtual] || 0;
    }

    /**
     * Obtém nome da tarefa baseado no estado
     */
    obterNomeTarefa(estado) {
        const nomesTarefas = {
            "1.1": "Escopo",
            "1.2": "Otimizar Ferramentas",
            "1.3": "Realizar Testes",
            "1.4": "Verificar Resultados",
            "2.1": "Criar Grupos de Ativos",
            "2.2": "Definir/Refinar Métricas",
            "2.3": "Gerar Relatórios",
            "2.4": "Apresentar Relatórios",
            "3.1": "Priorizar Vulnerabilidades",
            "3.2": "Planejar Remediação",
            "3.3": "Implementar Remediação",
            "3.4": "Verificar Remediação",
            "concluido": "Concluído"
        };
        
        return nomesTarefas[estado] || "Desconhecido";
    }

    /**
     * Obtém cor do ciclo
     */
    obterCorCiclo(ciclo) {
        const cores = {
            1: "#3B82F6", // Azul - Detecção
            2: "#10B981", // Verde - Relatórios
            3: "#F59E0B"  // Amarelo - Remediação
        };
        return cores[ciclo] || "#6B7280";
    }

    /**
     * Calcula tempo decorrido desde o início
     */
    calcularTempoDecorrido(dataInicio) {
        const agora = new Date();
        const inicio = new Date(dataInicio);
        const diffMs = agora - inicio;
        
        const dias = Math.floor(diffMs / (1000 * 60 * 60 * 24));
        const horas = Math.floor((diffMs % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
        const minutos = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60));
        
        return {
            total: diffMs,
            dias,
            horas,
            minutos,
            formatado: dias > 0 ? `${dias}d ${horas}h` : 
                      horas > 0 ? `${horas}h ${minutos}min` : 
                      `${minutos}min`
        };
    }

    /**
     * Calcula tempo restante até o prazo
     */
    calcularPrazoRestante(prazoEstimado) {
        if (!prazoEstimado) return null;
        
        const agora = new Date();
        const prazo = new Date(prazoEstimado);
        const diffMs = prazo - agora;
        
        const dias = Math.floor(diffMs / (1000 * 60 * 60 * 24));
        const horas = Math.floor((diffMs % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
        
        return {
            total: diffMs,
            dias,
            horas,
            formatado: diffMs < 0 ? 
                      `Atrasado ${Math.abs(dias)}d ${Math.abs(horas)}h` :
                      dias > 0 ? `${dias}d ${horas}h restantes` : 
                      `${horas}h restantes`
        };
    }

    // Métodos auxiliares
    calcularPrazoEstimado(severidade) {
        const prazos = {
            'Critical': 24, // 24 horas
            'High': 72,     // 3 dias
            'Medium': 168,  // 7 dias
            'Low': 720      // 30 dias
        };
        
        const horas = prazos[severidade] || 168;
        return new Date(Date.now() + horas * 60 * 60 * 1000);
    }

    calcularPrioridade(severidade) {
        const prioridades = {
            'Critical': 1,
            'High': 2,
            'Medium': 3,
            'Low': 4
        };
        return prioridades[severidade] || 3;
    }

    obterProximoEstado(estadoAtual) {
        const transicoes = {
            "1.1": "1.2",
            "1.2": "1.3",
            "1.3": "1.4",
            "1.4": "2.1",
            "2.1": "2.2",
            "2.2": "2.3",
            "2.3": "2.4",
            "2.4": "3.1",
            "3.1": "3.2",
            "3.2": "3.3",
            "3.3": "3.4",
            "3.4": "concluido"
        };
        return transicoes[estadoAtual] || "concluido";
    }

    obterEstadoAnterior(estadoAtual) {
        const transicoes = {
            "1.2": "1.1",
            "1.3": "1.2",
            "1.4": "1.3",
            "2.1": "1.4",
            "2.2": "2.1",
            "2.3": "2.2",
            "2.4": "2.3",
            "3.1": "2.4",
            "3.2": "3.1",
            "3.3": "3.2",
            "3.4": "3.3"
        };
        return transicoes[estadoAtual] || estadoAtual;
    }

    obterCicloDoEstado(estado) {
        if (estado.startsWith("1.")) return 1;
        if (estado.startsWith("2.")) return 2;
        if (estado.startsWith("3.")) return 3;
        return 0;
    }

    obterGrupoResponsavel(estado) {
        const responsabilidades = {
            "1.1": "ETIR",
            "1.2": "Equipe de TI",
            "1.3": "ETIR",
            "1.4": "ETIR",
            "2.1": "Equipe de TI",
            "2.2": "ETIR",
            "2.3": "ETIR",
            "2.4": "ETIR",
            "3.1": "ETIR",
            "3.2": "Equipe de Desenvolvimento",
            "3.3": "Equipe de TI",
            "3.4": "ETIR"
        };
        return responsabilidades[estado] || "ETIR";
    }

    estadoRequerAprovacao(estado) {
        const estadosComAprovacao = ["1.4", "2.4", "3.1", "3.4"];
        return estadosComAprovacao.includes(estado);
    }
}

module.exports = WorkflowModel;

