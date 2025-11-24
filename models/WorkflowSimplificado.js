const { ObjectId } = require('mongodb');

/**
 * Modelo de Workflow Simplificado para Correção de Vulnerabilidades
 * Segue as 9 fases governamentais com integração total ao DefectDojo
 */
class WorkflowSimplificado {
    constructor(db) {
        this.db = db;
        this.collection = db.collection('workflows_simplificado');
    }

    /**
     * SLAs por severidade (em dias úteis)
     */
    static SLA_DIAS_UTEIS = {
        'Critical': 3,
        'High': 7,
        'Medium': 15,
        'Low': 30
    };

    /**
     * Definição das 9 fases do workflow
     */
    static FASES = {
        'fase_1_deteccao': {
            nome: 'Detecção e Disparo',
            grupo: 'Sistema',
            ordem: 1,
            descricao: 'Vulnerabilidade identificada e importada do DefectDojo'
        },
        'fase_2_triagem': {
            nome: 'Triagem e Classificação',
            grupo: 'ETIR',
            ordem: 2,
            descricao: 'Validação, classificação CVSS→SISP, definição de SLA'
        },
        'fase_3_analise': {
            nome: 'Análise de Impacto',
            grupo: 'ETIR',
            ordem: 3,
            descricao: 'Avaliação técnica, negócio, legal e dependências'
        },
        'fase_4_atribuicao': {
            nome: 'Atribuição e Planejamento',
            grupo: 'ASI',
            ordem: 4,
            descricao: 'Definir owner, aprovadores, recursos e comunicação'
        },
        'fase_5_desenvolvimento': {
            nome: 'Desenvolvimento da Correção',
            grupo: 'DEV',
            ordem: 5,
            descricao: 'Implementação, code review e documentação'
        },
        'fase_6_testes': {
            nome: 'Testes e Validação',
            grupo: 'QA',
            ordem: 6,
            descricao: 'Testes funcionais, segurança, performance e aprovação NSI'
        },
        'fase_7_producao': {
            nome: 'Implementação em Produção',
            grupo: 'OPS',
            ordem: 7,
            descricao: 'Deploy, monitoramento e comunicação'
        },
        'fase_8_verificacao': {
            nome: 'Verificação Pós-Correção',
            grupo: 'ETIR',
            ordem: 8,
            descricao: 'Rescan, validação e atualização SEI'
        },
        'fase_9_encerramento': {
            nome: 'Encerramento e Métricas',
            grupo: 'ETIR',
            ordem: 9,
            descricao: 'Lições aprendidas, métricas e documentação'
        }
    };

    /**
     * Cria um novo workflow a partir de uma vulnerabilidade do DefectDojo
     */
    async criarWorkflow(vulnerabilidade, criadoPor = 'sistema') {
        // Verificar se já existe workflow para esta vulnerabilidade
        const existente = await this.collection.findOne({
            vulnerabilidadeId: vulnerabilidade.id,
            status: { $in: ['ativo', 'pausado'] }
        });

        if (existente) {
            throw new Error(`Já existe um workflow ativo para a vulnerabilidade ${vulnerabilidade.id}`);
        }

        // Gerar número do workflow
        const contador = await this.collection.countDocuments({});
        const ano = new Date().getFullYear();
        const numeroWorkflow = `WF-${ano}-${String(contador + 1).padStart(4, '0')}`;

        // Calcular SLA
        const sla = this.calcularSLA(vulnerabilidade.severity);

        // Criar documento do workflow
        const workflow = {
            // Identificação
            numeroWorkflow,
            vulnerabilidadeId: vulnerabilidade.id,

            // Dados da Vulnerabilidade (cache do DefectDojo)
            vulnerabilidadeNome: vulnerabilidade.title,
            severidade: vulnerabilidade.severity,
            hostId: vulnerabilidade.endpoints && vulnerabilidade.endpoints.length > 0 ? vulnerabilidade.endpoints[0] : null,
            hostName: this.extrairHostName(vulnerabilidade),

            // Estado do Workflow
            faseAtual: 'fase_1_deteccao',
            status: 'ativo', // ativo, pausado, concluido, cancelado

            // SLA e Prazos
            sla,

            // Classificação (Fase 2) - será preenchido
            classificacao: {
                falsoPositivo: false,
                criticidadeSISP: null,
                impactoServicoPublico: null,
                lgpdDadosPessoais: null,
                justificativa: null
            },

            // Análise de Impacto (Fase 3) - será preenchido
            analiseImpacto: {
                complexidadeExploracao: null,
                impactoCidadao: null,
                conformidadeLegal: [],
                sistemasInterligados: [],
                workaroundPossivel: null,
                workaroundDescricao: null
            },

            // Atribuição (Fase 4) - será preenchido
            atribuicao: {
                timeResponsavel: null,
                aprovadores: [],
                recursos: {
                    pessoas: [],
                    ambientes: [],
                    ferramentas: []
                },
                comunicacao: {
                    stakeholders: [],
                    notificados: false,
                    dataNotificacao: null
                }
            },

            // Desenvolvimento (Fase 5) - será preenchido
            desenvolvimento: {
                tipo: null,
                mergeRequestUrl: null,
                codeReviewAprovado: false,
                documentacao: null,
                ambientesTeste: [],
                planoRollback: null
            },

            // Testes (Fase 6) - será preenchido
            testes: {
                funcionais: { executado: false, passou: false, observacoes: '' },
                seguranca: { executado: false, passou: false, observacoes: '' },
                performance: { executado: false, passou: false, observacoes: '' },
                regressao: { executado: false, passou: false, observacoes: '' },
                aprovacaoNSI: { aprovado: false, aprovador: null, data: null }
            },

            // Produção (Fase 7) - será preenchido
            producao: {
                janelaManutencao: null,
                deployRealizado: false,
                monitoramentoAtivo: false,
                incidentes: [],
                rollbackNecessario: false,
                comunicadoUsuarios: false
            },

            // Verificação (Fase 8) - será preenchido
            verificacao: {
                rescanRealizado: false,
                rescanData: null,
                rescanResultado: null,
                comportamentoNormal: false,
                validacaoCERTGov: false,
                seiAtualizado: false,
                seiNumeroProcesso: null,
                slaAtendido: null
            },

            // Encerramento (Fase 9) - será preenchido
            encerramento: {
                licoesAprendidas: null,
                metricas: {
                    tempoTotal: null,
                    custoEstimado: null,
                    eficacia: null
                },
                documentacaoBaseConhecimento: false,
                documentacaoUrl: null,
                dataEncerramento: null
            },

            // Responsabilidades
            grupoResponsavelAtual: 'Sistema',
            usuarioResponsavelAtual: null,

            // Histórico de Transições
            historico: [{
                fase: 'fase_1_deteccao',
                dataEntrada: new Date(),
                dataSaida: null,
                usuario: criadoPor,
                grupo: 'Sistema',
                observacoes: 'Vulnerabilidade detectada automaticamente',
                anexos: []
            }],

            // Notificações e Escalações
            notificacoes: [],
            escalacoes: [],

            // Dados da vulnerabilidade (cache completo)
            dadosVulnerabilidade: {
                cve: vulnerabilidade.cve || null,
                cvss: vulnerabilidade.cvss || null,
                descricao: vulnerabilidade.description || '',
                solucao: vulnerabilidade.mitigation || '',
                referencias: vulnerabilidade.references || []
            },

            // Metadados
            criadoPor,
            criadoEm: new Date(),
            atualizadoPor: criadoPor,
            atualizadoEm: new Date(),
            versao: 1
        };

        const resultado = await this.collection.insertOne(workflow);
        workflow._id = resultado.insertedId;

        // Avançar automaticamente para fase 2
        await this.avancarFase(workflow._id, 'fase_2_triagem', criadoPor, 'Workflow criado, iniciando triagem');

        return workflow;
    }

    /**
     * Avança o workflow para a próxima fase
     */
    async avancarFase(workflowId, proximaFase, usuario, observacoes = '') {
        const workflow = await this.collection.findOne({ _id: new ObjectId(workflowId) });
        if (!workflow) {
            throw new Error('Workflow não encontrado');
        }

        if (workflow.status !== 'ativo') {
            throw new Error('Apenas workflows ativos podem avançar de fase');
        }

        // Validar se a próxima fase é válida
        if (!WorkflowSimplificado.FASES[proximaFase]) {
            throw new Error(`Fase inválida: ${proximaFase}`);
        }

        const faseAtualInfo = WorkflowSimplificado.FASES[workflow.faseAtual];
        const proximaFaseInfo = WorkflowSimplificado.FASES[proximaFase];

        // Verificar se está avançando na ordem correta
        if (proximaFaseInfo.ordem !== faseAtualInfo.ordem + 1) {
            throw new Error(`Não é possível avançar de ${faseAtualInfo.nome} para ${proximaFaseInfo.nome}`);
        }

        // Atualizar histórico
        const historicoAtualizado = [...workflow.historico];
        
        // Fechar a entrada atual
        const ultimaEntrada = historicoAtualizado[historicoAtualizado.length - 1];
        ultimaEntrada.dataSaida = new Date();

        // Adicionar nova entrada
        historicoAtualizado.push({
            fase: proximaFase,
            dataEntrada: new Date(),
            dataSaida: null,
            usuario,
            grupo: proximaFaseInfo.grupo,
            observacoes,
            anexos: []
        });

        // Atualizar SLA
        const slaAtualizado = this.atualizarSLA(workflow.sla);

        // Atualizar workflow
        const atualizacao = {
            $set: {
                faseAtual: proximaFase,
                grupoResponsavelAtual: proximaFaseInfo.grupo,
                historico: historicoAtualizado,
                sla: slaAtualizado,
                atualizadoPor: usuario,
                atualizadoEm: new Date(),
                versao: workflow.versao + 1
            }
        };

        // Se chegou na fase 9, marcar como concluído
        if (proximaFase === 'fase_9_encerramento') {
            atualizacao.$set.status = 'concluido';
            atualizacao.$set['encerramento.dataEncerramento'] = new Date();
            atualizacao.$set['encerramento.metricas.tempoTotal'] = this.calcularTempoTotal(workflow);
            atualizacao.$set['verificacao.slaAtendido'] = !slaAtualizado.emAtraso;
        }

        await this.collection.updateOne(
            { _id: new ObjectId(workflowId) },
            atualizacao
        );

        return await this.collection.findOne({ _id: new ObjectId(workflowId) });
    }

    /**
     * Atualiza dados de uma fase específica
     */
    async atualizarFase(workflowId, fase, dados, usuario) {
        const workflow = await this.collection.findOne({ _id: new ObjectId(workflowId) });
        if (!workflow) {
            throw new Error('Workflow não encontrado');
        }

        if (workflow.faseAtual !== fase) {
            throw new Error(`Workflow não está na fase ${fase}`);
        }

        const campoAtualizar = fase.replace('fase_', '').replace(/_/g, '');
        const atualizacao = {
            $set: {
                [campoAtualizar]: dados,
                atualizadoPor: usuario,
                atualizadoEm: new Date(),
                versao: workflow.versao + 1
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
    async listar(filtros = {}, paginacao = {}) {
        const query = {};

        if (filtros.status) {
            query.status = filtros.status;
        }

        if (filtros.faseAtual) {
            query.faseAtual = filtros.faseAtual;
        }

        if (filtros.severidade) {
            query.severidade = filtros.severidade;
        }

        if (filtros.grupoResponsavel) {
            query.grupoResponsavelAtual = filtros.grupoResponsavel;
        }

        if (filtros.emAtraso) {
            query['sla.emAtraso'] = true;
        }

        const limit = paginacao.limit || 25;
        const offset = paginacao.offset || 0;
        const sort = paginacao.sort || { criadoEm: -1 };

        const total = await this.collection.countDocuments(query);
        const workflows = await this.collection
            .find(query)
            .sort(sort)
            .skip(offset)
            .limit(limit)
            .toArray();

        return {
            workflows,
            total,
            limit,
            offset
        };
    }

    /**
     * Busca workflow por ID
     */
    async buscarPorId(id) {
        return await this.collection.findOne({ _id: new ObjectId(id) });
    }

    /**
     * Busca workflow por ID da vulnerabilidade
     */
    async buscarPorVulnerabilidade(vulnerabilidadeId) {
        return await this.collection.findOne({
            vulnerabilidadeId,
            status: { $in: ['ativo', 'pausado'] }
        });
    }

    /**
     * Calcula SLA baseado na severidade
     */
    calcularSLA(severidade) {
        const diasUteis = WorkflowSimplificado.SLA_DIAS_UTEIS[severidade] || 30;
        const dataInicio = new Date();
        const dataLimite = this.adicionarDiasUteis(dataInicio, diasUteis);

        return {
            prazoTotal: diasUteis,
            dataInicio,
            dataLimite,
            diasDecorridos: 0,
            diasRestantes: diasUteis,
            percentualConcluido: 0,
            emAtraso: false
        };
    }

    /**
     * Atualiza cálculo do SLA
     */
    atualizarSLA(sla) {
        const agora = new Date();
        const diasDecorridos = this.calcularDiasUteis(sla.dataInicio, agora);
        const diasRestantes = sla.prazoTotal - diasDecorridos;
        const percentualConcluido = Math.min(100, Math.round((diasDecorridos / sla.prazoTotal) * 100));
        const emAtraso = agora > sla.dataLimite;

        return {
            ...sla,
            diasDecorridos,
            diasRestantes: Math.max(0, diasRestantes),
            percentualConcluido,
            emAtraso
        };
    }

    /**
     * Adiciona dias úteis a uma data
     */
    adicionarDiasUteis(data, dias) {
        let resultado = new Date(data);
        let diasAdicionados = 0;

        while (diasAdicionados < dias) {
            resultado.setDate(resultado.getDate() + 1);
            // Pular finais de semana (0 = Domingo, 6 = Sábado)
            if (resultado.getDay() !== 0 && resultado.getDay() !== 6) {
                diasAdicionados++;
            }
        }

        return resultado;
    }

    /**
     * Calcula dias úteis entre duas datas
     */
    calcularDiasUteis(dataInicio, dataFim) {
        let dias = 0;
        let data = new Date(dataInicio);

        while (data < dataFim) {
            if (data.getDay() !== 0 && data.getDay() !== 6) {
                dias++;
            }
            data.setDate(data.getDate() + 1);
        }

        return dias;
    }

    /**
     * Calcula tempo total do workflow
     */
    calcularTempoTotal(workflow) {
        const dataInicio = workflow.criadoEm;
        const dataFim = new Date();
        return this.calcularDiasUteis(dataInicio, dataFim);
    }

    /**
     * Extrai hostname da vulnerabilidade
     */
    extrairHostName(vulnerabilidade) {
        if (vulnerabilidade.endpoints && vulnerabilidade.endpoints.length > 0) {
            // Buscar o endpoint e extrair o host
            return vulnerabilidade.endpoints[0].host || 'N/A';
        }
        return 'N/A';
    }

    /**
     * Obtém estatísticas dos workflows
     */
    async obterEstatisticas() {
        const pipeline = [
            {
                $facet: {
                    porStatus: [
                        { $group: { _id: '$status', count: { $sum: 1 } } }
                    ],
                    porFase: [
                        { $match: { status: 'ativo' } },
                        { $group: { _id: '$faseAtual', count: { $sum: 1 } } }
                    ],
                    porSeveridade: [
                        { $match: { status: 'ativo' } },
                        { $group: { _id: '$severidade', count: { $sum: 1 } } }
                    ],
                    emAtraso: [
                        { $match: { status: 'ativo', 'sla.emAtraso': true } },
                        { $count: 'total' }
                    ]
                }
            }
        ];

        const resultado = await this.collection.aggregate(pipeline).toArray();
        return resultado[0];
    }
}

module.exports = WorkflowSimplificado;

