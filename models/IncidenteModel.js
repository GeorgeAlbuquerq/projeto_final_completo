const { ObjectId } = require('mongodb');

/**
 * Modelo de dados para Incidentes de Segurança Cibernética
 * Baseado nas diretrizes do GSI (Gabinete de Segurança Institucional)
 */
class IncidenteModel {
    constructor(db) {
        this.db = db;
        this.collection = db.collection('incidentes');
    }

    /**
     * Gera o próximo número de incidente no formato INC-YYYY-NNNN
     */
    async gerarNumeroIncidente() {
        const ano = new Date().getFullYear();
        const prefixo = `INC-${ano}-`;
        
        // Buscar o último incidente do ano
        const ultimoIncidente = await this.collection
            .find({ numeroIncidente: new RegExp(`^${prefixo}`) })
            .sort({ numeroIncidente: -1 })
            .limit(1)
            .toArray();
        
        let proximoNumero = 1;
        if (ultimoIncidente.length > 0) {
            const ultimoNumero = parseInt(ultimoIncidente[0].numeroIncidente.split('-')[2]);
            proximoNumero = ultimoNumero + 1;
        }
        
        return `${prefixo}${String(proximoNumero).padStart(4, '0')}`;
    }

    /**
     * Cria um novo incidente
     */
    async criarIncidente(dados, usuarioCriador) {
        const numeroIncidente = await this.gerarNumeroIncidente();
        const dataAtual = new Date();
        
        const incidente = {
            numeroIncidente,
            titulo: dados.titulo,
            descricao: dados.descricao,
            dataIncidente: dados.dataIncidente ? new Date(dados.dataIncidente) : dataAtual,
            dataRegistro: dataAtual,
            
            // Sistema/Serviço Afetado
            sistemaAfetado: {
                nome: dados.sistemaAfetado?.nome || '',
                criticidade: dados.sistemaAfetado?.criticidade || 'Médio',
                descricao: dados.sistemaAfetado?.descricao || '',
                responsavel: dados.sistemaAfetado?.responsavel || '',
                url: dados.sistemaAfetado?.url || ''
            },
            
            // Tipo de Ataque e Pilar de SI
            tipoAtaque: {
                categoria: dados.tipoAtaque?.categoria || '',
                pilarAfetado: dados.tipoAtaque?.pilarAfetado || [],
                vetorAtaque: dados.tipoAtaque?.vetorAtaque || '',
                tecnicasTTP: dados.tipoAtaque?.tecnicasTTP || []
            },
            
            // Impactos
            impactos: {
                dadosPessoais: {
                    afetado: dados.impactos?.dadosPessoais?.afetado || false,
                    quantidade: dados.impactos?.dadosPessoais?.quantidade || 0,
                    tiposDados: dados.impactos?.dadosPessoais?.tiposDados || [],
                    descricao: dados.impactos?.dadosPessoais?.descricao || ''
                },
                dadosPessoaisSensiveis: {
                    afetado: dados.impactos?.dadosPessoaisSensiveis?.afetado || false,
                    quantidade: dados.impactos?.dadosPessoaisSensiveis?.quantidade || 0,
                    tiposDados: dados.impactos?.dadosPessoaisSensiveis?.tiposDados || [],
                    descricao: dados.impactos?.dadosPessoaisSensiveis?.descricao || ''
                },
                outrosImpactos: {
                    financeiro: {
                        estimativa: dados.impactos?.outrosImpactos?.financeiro?.estimativa || 0,
                        descricao: dados.impactos?.outrosImpactos?.financeiro?.descricao || ''
                    },
                    reputacional: dados.impactos?.outrosImpactos?.reputacional || '',
                    operacional: dados.impactos?.outrosImpactos?.operacional || '',
                    legal: dados.impactos?.outrosImpactos?.legal || ''
                }
            },
            
            // Estado do Incidente (5 macro etapas do GSI)
            estadoAtual: '1',
            etapaAtual: {
                numero: 1,
                nome: 'Identificação de Ameaça, Atividade Anômala e Triagem',
                dataInicio: dataAtual,
                dataFim: null,
                status: 'em_andamento',
                responsavel: usuarioCriador
            },
            
            // Macro Etapas
            etapas: this.inicializarEtapas(dataAtual, usuarioCriador),
            
            // Etapa 1: Identificação
            etapa1: {
                fonteDeteccao: dados.etapa1?.fonteDeteccao || '',
                indicadoresCompromisso: dados.etapa1?.indicadoresCompromisso || [],
                atividadesAnomala: dados.etapa1?.atividadesAnomala || '',
                classificacaoInicial: dados.etapa1?.classificacaoInicial || '',
                prioridade: dados.etapa1?.prioridade || this.calcularPrioridade(dados)
            },
            
            // Etapa 2: Contenção
            etapa2: {
                acoesContencao: [],
                evidenciasColetadas: [],
                sistemaIsolado: false,
                dataIsolamento: null
            },
            
            // Etapa 3: Análise
            etapa3: {
                causaRaiz: '',
                iocs: [],
                ttps: [],
                linhaDoTempo: [],
                analiseForense: ''
            },
            
            // Etapa 4: Correção
            etapa4: {
                medidasCorretivas: [],
                dataReestabelecimento: null,
                servicoRestaurado: false,
                validacao: ''
            },
            
            // Etapa 5: Melhoria
            etapa5: {
                licoesAprendidas: '',
                recomendacoes: [],
                melhorias: [],
                documentacaoAtualizada: false
            },
            
            // Comunicação
            comunicacao: {
                fluxoComunicacao: {
                    autoridade_retirada_servico: dados.comunicacao?.fluxoComunicacao?.autoridade_retirada_servico || '',
                    areas_envolvidas: dados.comunicacao?.fluxoComunicacao?.areas_envolvidas || [],
                    contatos: dados.comunicacao?.fluxoComunicacao?.contatos || []
                },
                notificacoes: [],
                comunicadosExternos: []
            },
            
            // Tempo de Resposta
            tempoResposta: {
                tempoDeteccao: 0,
                tempoContencao: 0,
                tempoErradicacao: 0,
                tempoRecuperacao: 0,
                tempoTotal: 0
            },
            
            // Status e Metadados
            status: 'aberto',
            prioridade: dados.prioridade || this.calcularPrioridade(dados),
            severidade: dados.severidade || this.calcularSeveridade(dados),
            
            // Responsabilidades
            responsavelAtual: usuarioCriador,
            equipeResponsavel: dados.equipeResponsavel || [usuarioCriador],
            
            // Histórico
            historico: [{
                data: dataAtual,
                usuario: usuarioCriador,
                acao: 'Criação do incidente',
                detalhes: 'Incidente registrado no sistema',
                estadoAnterior: null,
                estadoNovo: '1'
            }],
            
            // Anexos
            anexos: [],
            
            // Auditoria
            criadoPor: usuarioCriador,
            atualizadoPor: usuarioCriador,
            dataCriacao: dataAtual,
            dataAtualizacao: dataAtual,
            versao: 1
        };
        
        const resultado = await this.collection.insertOne(incidente);
        return { ...incidente, _id: resultado.insertedId };
    }

    /**
     * Inicializa as 5 macro etapas do GSI
     */
    inicializarEtapas(dataAtual, responsavel) {
        const etapasGSI = [
            {
                numero: 1,
                nome: 'Identificação de Ameaça, Atividade Anômala e Triagem',
                descricao: 'Detecção, identificação e classificação inicial do incidente',
                dataInicio: dataAtual,
                dataFim: null,
                status: 'em_andamento',
                responsavel: responsavel,
                observacoes: '',
                evidencias: [],
                checklistItens: [
                    { item: 'Identificar fonte da detecção', concluido: false, dataConlusao: null, responsavel: '' },
                    { item: 'Coletar indicadores de comprometimento (IOCs)', concluido: false, dataConlusao: null, responsavel: '' },
                    { item: 'Classificar tipo de incidente', concluido: false, dataConlusao: null, responsavel: '' },
                    { item: 'Determinar prioridade', concluido: false, dataConlusao: null, responsavel: '' },
                    { item: 'Notificar equipe responsável', concluido: false, dataConlusao: null, responsavel: '' }
                ]
            },
            {
                numero: 2,
                nome: 'Contenção e Preservação de Evidências',
                descricao: 'Isolar sistemas afetados e preservar evidências (imagem bit-a-bit, logs)',
                dataInicio: null,
                dataFim: null,
                status: 'pendente',
                responsavel: '',
                observacoes: '',
                evidencias: [],
                checklistItens: [
                    { item: 'Isolar sistemas/redes afetados', concluido: false, dataConlusao: null, responsavel: '' },
                    { item: 'Coletar imagem bit-a-bit dos sistemas', concluido: false, dataConlusao: null, responsavel: '' },
                    { item: 'Preservar logs de sistemas', concluido: false, dataConlusao: null, responsavel: '' },
                    { item: 'Documentar estado do ambiente', concluido: false, dataConlusao: null, responsavel: '' },
                    { item: 'Calcular hash das evidências', concluido: false, dataConlusao: null, responsavel: '' }
                ]
            },
            {
                numero: 3,
                nome: 'Análise dos Impactos e Identificação da Causa Raiz',
                descricao: 'Análise forense, identificação de IOCs, evidências e TTPs do ataque',
                dataInicio: null,
                dataFim: null,
                status: 'pendente',
                responsavel: '',
                observacoes: '',
                evidencias: [],
                checklistItens: [
                    { item: 'Realizar análise forense', concluido: false, dataConlusao: null, responsavel: '' },
                    { item: 'Identificar causa raiz', concluido: false, dataConlusao: null, responsavel: '' },
                    { item: 'Mapear TTPs do atacante', concluido: false, dataConlusao: null, responsavel: '' },
                    { item: 'Construir linha do tempo do ataque', concluido: false, dataConlusao: null, responsavel: '' },
                    { item: 'Avaliar impactos completos', concluido: false, dataConlusao: null, responsavel: '' }
                ]
            },
            {
                numero: 4,
                nome: 'Ações Corretivas e Reestabelecimento do Serviço/Sistema',
                descricao: 'Implementar correções e restaurar operações normais',
                dataInicio: null,
                dataFim: null,
                status: 'pendente',
                responsavel: '',
                observacoes: '',
                evidencias: [],
                checklistItens: [
                    { item: 'Implementar medidas corretivas', concluido: false, dataConlusao: null, responsavel: '' },
                    { item: 'Remover artefatos maliciosos', concluido: false, dataConlusao: null, responsavel: '' },
                    { item: 'Aplicar patches e atualizações', concluido: false, dataConlusao: null, responsavel: '' },
                    { item: 'Restaurar sistemas afetados', concluido: false, dataConlusao: null, responsavel: '' },
                    { item: 'Validar funcionamento', concluido: false, dataConlusao: null, responsavel: '' }
                ]
            },
            {
                numero: 5,
                nome: 'Melhoria e Aprendizado Contínuo',
                descricao: 'Documentar lições aprendidas e implementar melhorias',
                dataInicio: null,
                dataFim: null,
                status: 'pendente',
                responsavel: '',
                observacoes: '',
                evidencias: [],
                checklistItens: [
                    { item: 'Documentar lições aprendidas', concluido: false, dataConlusao: null, responsavel: '' },
                    { item: 'Identificar melhorias necessárias', concluido: false, dataConlusao: null, responsavel: '' },
                    { item: 'Atualizar procedimentos', concluido: false, dataConlusao: null, responsavel: '' },
                    { item: 'Implementar controles adicionais', concluido: false, dataConlusao: null, responsavel: '' },
                    { item: 'Realizar treinamento da equipe', concluido: false, dataConlusao: null, responsavel: '' }
                ]
            }
        ];
        
        return etapasGSI;
    }

    /**
     * Calcula a prioridade baseada nos dados do incidente
     */
    calcularPrioridade(dados) {
        // Lógica de cálculo de prioridade
        if (dados.sistemaAfetado?.criticidade === 'Crítico') return 'critica';
        if (dados.impactos?.dadosPessoaisSensiveis?.afetado) return 'alta';
        if (dados.impactos?.dadosPessoais?.afetado) return 'alta';
        return 'media';
    }

    /**
     * Calcula a severidade baseada nos dados do incidente
     */
    calcularSeveridade(dados) {
        // Lógica de cálculo de severidade
        const pilares = dados.tipoAtaque?.pilarAfetado || [];
        if (pilares.length >= 3) return 'critica';
        if (pilares.length >= 2) return 'alta';
        if (pilares.length >= 1) return 'media';
        return 'baixa';
    }

    /**
     * Busca todos os incidentes com filtros opcionais
     */
    async listarIncidentes(filtros = {}) {
        const query = {};
        
        if (filtros.status) query.status = filtros.status;
        if (filtros.prioridade) query.prioridade = filtros.prioridade;
        if (filtros.severidade) query.severidade = filtros.severidade;
        if (filtros.responsavel) query.responsavelAtual = filtros.responsavel;
        if (filtros.etapa) query.estadoAtual = filtros.etapa;
        
        // Filtro por data
        if (filtros.dataInicio || filtros.dataFim) {
            query.dataIncidente = {};
            if (filtros.dataInicio) query.dataIncidente.$gte = new Date(filtros.dataInicio);
            if (filtros.dataFim) query.dataIncidente.$lte = new Date(filtros.dataFim);
        }
        
        // Busca por texto
        if (filtros.busca) {
            query.$or = [
                { numeroIncidente: new RegExp(filtros.busca, 'i') },
                { titulo: new RegExp(filtros.busca, 'i') },
                { descricao: new RegExp(filtros.busca, 'i') }
            ];
        }
        
        const incidentes = await this.collection
            .find(query)
            .sort({ dataRegistro: -1 })
            .toArray();
        
        return incidentes;
    }

    /**
     * Busca um incidente por ID
     */
    async buscarPorId(id) {
        return await this.collection.findOne({ _id: new ObjectId(id) });
    }

    /**
     * Busca um incidente por número
     */
    async buscarPorNumero(numeroIncidente) {
        return await this.collection.findOne({ numeroIncidente });
    }

    /**
     * Atualiza um incidente
     */
    async atualizarIncidente(id, dados, usuarioAtualizador) {
        const incidenteAtual = await this.buscarPorId(id);
        if (!incidenteAtual) {
            throw new Error('Incidente não encontrado');
        }
        
        const dataAtual = new Date();
        
        // Separar dados de $set e $push para evitar erro do MongoDB
        const dadosSet = {
            ...dados,
            atualizadoPor: usuarioAtualizador,
            dataAtualizacao: dataAtual,
            versao: incidenteAtual.versao + 1
        };
        
        // Remover campos que começam com $ do $set
        Object.keys(dadosSet).forEach(key => {
            if (key.startsWith('$')) {
                delete dadosSet[key];
            }
        });
        
        const dadosPush = {
            historico: {
                data: dataAtual,
                usuario: usuarioAtualizador,
                acao: 'Atualização do incidente',
                detalhes: 'Dados do incidente foram atualizados',
                estadoAnterior: incidenteAtual.estadoAtual,
                estadoNovo: dados.estadoAtual || incidenteAtual.estadoAtual
            }
        };
        
        await this.collection.updateOne(
            { _id: new ObjectId(id) },
            { 
                $set: dadosSet, 
                $push: dadosPush 
            }
        );
        
        return await this.buscarPorId(id);
    }

    /**
     * Avança para a próxima etapa
     */
    async avancarEtapa(id, numeroEtapa, usuario) {
        const incidente = await this.buscarPorId(id);
        if (!incidente) {
            throw new Error('Incidente não encontrado');
        }
        
        const dataAtual = new Date();
        const etapaAtual = incidente.etapas.find(e => e.numero === parseInt(incidente.estadoAtual));
        const proximaEtapa = incidente.etapas.find(e => e.numero === numeroEtapa);
        
        if (!proximaEtapa) {
            throw new Error('Etapa não encontrada');
        }
        
        // Finalizar etapa atual
        if (etapaAtual) {
            etapaAtual.dataFim = dataAtual;
            etapaAtual.status = 'concluida';
        }
        
        // Iniciar próxima etapa
        proximaEtapa.dataInicio = dataAtual;
        proximaEtapa.status = 'em_andamento';
        proximaEtapa.responsavel = usuario;
        
        // Separar $set e $push para evitar erro do MongoDB
        const dadosSet = {
            estadoAtual: numeroEtapa.toString(),
            etapaAtual: {
                numero: proximaEtapa.numero,
                nome: proximaEtapa.nome,
                dataInicio: dataAtual,
                dataFim: null,
                status: 'em_andamento',
                responsavel: usuario
            },
            etapas: incidente.etapas,
            atualizadoPor: usuario,
            dataAtualizacao: dataAtual,
            versao: incidente.versao + 1
        };
        
        const dadosPush = {
            historico: {
                data: dataAtual,
                usuario: usuario,
                acao: `Avanço para Etapa ${numeroEtapa}`,
                detalhes: proximaEtapa.nome,
                estadoAnterior: incidente.estadoAtual,
                estadoNovo: numeroEtapa.toString()
            }
        };
        
        await this.collection.updateOne(
            { _id: new ObjectId(id) },
            { 
                $set: dadosSet,
                $push: dadosPush
            }
        );
        
        return await this.buscarPorId(id);
    }

    /**
     * Adiciona uma ação de contenção (Etapa 2)
     */
    async adicionarAcaoContencao(id, acao, usuario) {
        const dataAtual = new Date();
        await this.collection.updateOne(
            { _id: new ObjectId(id) },
            {
                $push: {
                    'etapa2.acoesContencao': {
                        acao: acao.acao,
                        dataHora: dataAtual,
                        responsavel: usuario,
                        resultado: acao.resultado || ''
                    },
                    historico: {
                        data: dataAtual,
                        usuario: usuario,
                        acao: 'Ação de contenção adicionada',
                        detalhes: acao.acao,
                        estadoAnterior: null,
                        estadoNovo: null
                    }
                }
            }
        );
        
        return await this.buscarPorId(id);
    }

    /**
     * Adiciona evidência (Etapa 2)
     */
    async adicionarEvidencia(id, evidencia, usuario) {
        const dataAtual = new Date();
        await this.collection.updateOne(
            { _id: new ObjectId(id) },
            {
                $push: {
                    'etapa2.evidenciasColetadas': {
                        tipo: evidencia.tipo,
                        descricao: evidencia.descricao,
                        dataColeta: dataAtual,
                        responsavel: usuario,
                        localizacao: evidencia.localizacao || '',
                        hash: evidencia.hash || ''
                    },
                    historico: {
                        data: dataAtual,
                        usuario: usuario,
                        acao: 'Evidência adicionada',
                        detalhes: `${evidencia.tipo}: ${evidencia.descricao}`,
                        estadoAnterior: null,
                        estadoNovo: null
                    }
                }
            }
        );
        
        return await this.buscarPorId(id);
    }

    /**
     * Adiciona IOC (Etapa 3)
     */
    async adicionarIOC(id, ioc, usuario) {
        const dataAtual = new Date();
        await this.collection.updateOne(
            { _id: new ObjectId(id) },
            {
                $push: {
                    'etapa3.iocs': {
                        tipo: ioc.tipo,
                        valor: ioc.valor,
                        descricao: ioc.descricao || '',
                        fonte: ioc.fonte || ''
                    },
                    historico: {
                        data: dataAtual,
                        usuario: usuario,
                        acao: 'IOC adicionado',
                        detalhes: `${ioc.tipo}: ${ioc.valor}`,
                        estadoAnterior: null,
                        estadoNovo: null
                    }
                }
            }
        );
        
        return await this.buscarPorId(id);
    }

    /**
     * Adiciona medida corretiva (Etapa 4)
     */
    async adicionarMedidaCorretiva(id, medida, usuario) {
        const dataAtual = new Date();
        await this.collection.updateOne(
            { _id: new ObjectId(id) },
            {
                $push: {
                    'etapa4.medidasCorretivas': {
                        medida: medida.medida,
                        dataImplementacao: dataAtual,
                        responsavel: usuario,
                        status: medida.status || 'Planejada',
                        resultado: medida.resultado || ''
                    },
                    historico: {
                        data: dataAtual,
                        usuario: usuario,
                        acao: 'Medida corretiva adicionada',
                        detalhes: medida.medida,
                        estadoAnterior: null,
                        estadoNovo: null
                    }
                }
            }
        );
        
        return await this.buscarPorId(id);
    }

    /**
     * Adiciona melhoria (Etapa 5)
     */
    async adicionarMelhoria(id, melhoria, usuario) {
        const dataAtual = new Date();
        await this.collection.updateOne(
            { _id: new ObjectId(id) },
            {
                $push: {
                    'etapa5.melhorias': {
                        melhoria: melhoria.melhoria,
                        prioridade: melhoria.prioridade || 'Média',
                        responsavel: melhoria.responsavel || usuario,
                        prazo: melhoria.prazo ? new Date(melhoria.prazo) : null,
                        status: melhoria.status || 'Planejada'
                    },
                    historico: {
                        data: dataAtual,
                        usuario: usuario,
                        acao: 'Melhoria adicionada',
                        detalhes: melhoria.melhoria,
                        estadoAnterior: null,
                        estadoNovo: null
                    }
                }
            }
        );
        
        return await this.buscarPorId(id);
    }

    /**
     * Adiciona notificação
     */
    async adicionarNotificacao(id, notificacao, usuario) {
        const dataAtual = new Date();
        await this.collection.updateOne(
            { _id: new ObjectId(id) },
            {
                $push: {
                    'comunicacao.notificacoes': {
                        data: dataAtual,
                        destinatario: notificacao.destinatario,
                        tipo: notificacao.tipo,
                        mensagem: notificacao.mensagem,
                        status: notificacao.status || 'Enviada'
                    },
                    historico: {
                        data: dataAtual,
                        usuario: usuario,
                        acao: 'Notificação enviada',
                        detalhes: `Para: ${notificacao.destinatario}`,
                        estadoAnterior: null,
                        estadoNovo: null
                    }
                }
            }
        );
        
        return await this.buscarPorId(id);
    }

    /**
     * Fecha o incidente
     */
    async fecharIncidente(id, usuario, observacoes) {
        const incidente = await this.buscarPorId(id);
        if (!incidente) {
            throw new Error('Incidente não encontrado');
        }
        
        const dataAtual = new Date();
        
        // Calcular tempo total de resposta
        const tempoTotal = Math.floor((dataAtual - incidente.dataIncidente) / 60000); // em minutos
        
        await this.collection.updateOne(
            { _id: new ObjectId(id) },
            {
                $set: {
                    status: 'fechado',
                    'tempoResposta.tempoTotal': tempoTotal,
                    atualizadoPor: usuario,
                    dataAtualizacao: dataAtual,
                    versao: incidente.versao + 1
                },
                $push: {
                    historico: {
                        data: dataAtual,
                        usuario: usuario,
                        acao: 'Incidente fechado',
                        detalhes: observacoes || 'Incidente resolvido e fechado',
                        estadoAnterior: incidente.status,
                        estadoNovo: 'fechado'
                    }
                }
            }
        );
        
        return await this.buscarPorId(id);
    }

    /**
     * Obtém estatísticas de incidentes
     */
    async obterEstatisticas() {
        const total = await this.collection.countDocuments();
        const abertos = await this.collection.countDocuments({ status: 'aberto' });
        const emAnalise = await this.collection.countDocuments({ status: 'em_analise' });
        const resolvidos = await this.collection.countDocuments({ status: 'resolvido' });
        const fechados = await this.collection.countDocuments({ status: 'fechado' });
        
        const porPrioridade = await this.collection.aggregate([
            { $group: { _id: '$prioridade', count: { $sum: 1 } } }
        ]).toArray();
        
        const porSeveridade = await this.collection.aggregate([
            { $group: { _id: '$severidade', count: { $sum: 1 } } }
        ]).toArray();
        
        const porTipoAtaque = await this.collection.aggregate([
            { $group: { _id: '$tipoAtaque.categoria', count: { $sum: 1 } } }
        ]).toArray();
        
        const tempoMedioResposta = await this.collection.aggregate([
            { $match: { 'tempoResposta.tempoTotal': { $gt: 0 } } },
            { $group: { _id: null, media: { $avg: '$tempoResposta.tempoTotal' } } }
        ]).toArray();
        
        return {
            total,
            abertos,
            emAnalise,
            resolvidos,
            fechados,
            porPrioridade,
            porSeveridade,
            porTipoAtaque,
            tempoMedioResposta: tempoMedioResposta.length > 0 ? tempoMedioResposta[0].media : 0
        };
    }

    /**
     * Deleta um incidente (soft delete)
     */
    async deletarIncidente(id, usuario) {
        const dataAtual = new Date();
        await this.collection.updateOne(
            { _id: new ObjectId(id) },
            {
                $set: {
                    status: 'deletado',
                    atualizadoPor: usuario,
                    dataAtualizacao: dataAtual
                },
                $push: {
                    historico: {
                        data: dataAtual,
                        usuario: usuario,
                        acao: 'Incidente deletado',
                        detalhes: 'Incidente removido do sistema',
                        estadoAnterior: null,
                        estadoNovo: 'deletado'
                    }
                }
            }
        );
        
        return true;
    }
}

module.exports = IncidenteModel;

