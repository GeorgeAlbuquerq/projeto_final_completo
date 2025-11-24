const WorkflowSimplificado = require('../models/WorkflowSimplificado');
const defectDojoAPI = require('../config/defectdojo');
const NotificacaoService = require('./NotificacaoService');

/**
 * Serviço de Automação de Workflows
 * Responsável por:
 * - Detecção automática de novas vulnerabilidades
 * - Criação automática de workflows
 * - Sincronização com DefectDojo
 * - Execução de rescans
 */
class WorkflowAutomationService {
    constructor(db) {
        this.db = db;
        this.workflowModel = new WorkflowSimplificado(db);
        this.notificacaoService = new NotificacaoService(db);
        this.ultimaVerificacao = null;
    }

    /**
     * Detecta novas vulnerabilidades no DefectDojo e cria workflows automaticamente
     */
    async detectarNovasVulnerabilidades() {
        console.log('[WorkflowAutomation] Iniciando detecção de novas vulnerabilidades...');

        try {
            // Buscar vulnerabilidades ativas no DefectDojo
            const filtros = {
                active: true,
                verified: false, // Apenas não verificadas (novas)
                false_positive: false,
                risk_accepted: false,
                limit: 100
            };

            // Se houver última verificação, buscar apenas as mais recentes
            if (this.ultimaVerificacao) {
                filtros.created__gte = this.ultimaVerificacao.toISOString();
            }

            const vulnerabilidades = await defectDojoAPI.getVulnerabilidades(filtros);
            console.log(`[WorkflowAutomation] Encontradas ${vulnerabilidades.results?.length || 0} vulnerabilidades`);

            let workflowsCriados = 0;
            let workflowsExistentes = 0;
            let erros = 0;

            for (const vuln of vulnerabilidades.results || []) {
                try {
                    // Verificar se já existe workflow para esta vulnerabilidade
                    const workflowExistente = await this.workflowModel.buscarPorVulnerabilidade(vuln.id);
                    
                    if (workflowExistente) {
                        workflowsExistentes++;
                        continue;
                    }

                    // Criar workflow
                    const workflow = await this.workflowModel.criarWorkflow(vuln, 'sistema');
                    workflowsCriados++;

                    console.log(`[WorkflowAutomation] Workflow criado: ${workflow.numeroWorkflow} para vulnerabilidade ${vuln.id}`);

                    // Enviar notificação para o grupo ETIR
                    await this.notificacaoService.notificarNovoWorkflow(workflow);

                } catch (error) {
                    console.error(`[WorkflowAutomation] Erro ao criar workflow para vulnerabilidade ${vuln.id}:`, error.message);
                    erros++;
                }
            }

            this.ultimaVerificacao = new Date();

            console.log(`[WorkflowAutomation] Detecção concluída:`, {
                workflowsCriados,
                workflowsExistentes,
                erros
            });

            return {
                sucesso: true,
                workflowsCriados,
                workflowsExistentes,
                erros
            };

        } catch (error) {
            console.error('[WorkflowAutomation] Erro na detecção de vulnerabilidades:', error);
            return {
                sucesso: false,
                erro: error.message
            };
        }
    }

    /**
     * Sincroniza status do workflow com o DefectDojo
     */
    async sincronizarComDefectDojo(workflowId) {
        console.log(`[WorkflowAutomation] Sincronizando workflow ${workflowId} com DefectDojo...`);

        try {
            const workflow = await this.workflowModel.buscarPorId(workflowId);
            if (!workflow) {
                throw new Error('Workflow não encontrado');
            }

            const atualizacoes = this.obterAtualizacoesDefectDojo(workflow);
            
            if (Object.keys(atualizacoes.campos).length > 0) {
                await defectDojoAPI.updateVulnerabilidade(workflow.vulnerabilidadeId, atualizacoes.campos);
                console.log(`[WorkflowAutomation] Campos atualizados no DefectDojo:`, atualizacoes.campos);
            }

            if (atualizacoes.nota) {
                await defectDojoAPI.createNota(workflow.vulnerabilidadeId, atualizacoes.nota);
                console.log(`[WorkflowAutomation] Nota adicionada no DefectDojo`);
            }

            if (atualizacoes.tags && atualizacoes.tags.length > 0) {
                // Adicionar tags (se a API suportar)
                console.log(`[WorkflowAutomation] Tags a adicionar:`, atualizacoes.tags);
            }

            return { sucesso: true };

        } catch (error) {
            console.error(`[WorkflowAutomation] Erro ao sincronizar com DefectDojo:`, error);
            return { sucesso: false, erro: error.message };
        }
    }

    /**
     * Determina quais campos devem ser atualizados no DefectDojo baseado na fase
     */
    obterAtualizacoesDefectDojo(workflow) {
        const SYNC_MAP = {
            'fase_2_triagem': {
                campos: { verified: true },
                nota: `[Central de Segurança] Vulnerabilidade triada e classificada como ${workflow.classificacao.criticidadeSISP || workflow.severidade}`,
                tags: ['triado']
            },
            'fase_4_atribuicao': {
                campos: {},
                nota: `[Central de Segurança] Vulnerabilidade atribuída para ${workflow.atribuicao.timeResponsavel || 'time de desenvolvimento'}`,
                tags: ['em_correcao']
            },
            'fase_7_producao': {
                campos: {
                    is_mitigated: true,
                    mitigated: new Date().toISOString().split('T')[0]
                },
                nota: '[Central de Segurança] Correção implementada em produção',
                tags: ['corrigido']
            },
            'fase_9_encerramento': {
                campos: {
                    active: false
                },
                nota: `[Central de Segurança] Workflow de correção concluído. Tempo total: ${workflow.encerramento.metricas.tempoTotal} dias`,
                tags: ['concluido']
            }
        };

        return SYNC_MAP[workflow.faseAtual] || { campos: {}, nota: null, tags: [] };
    }

    /**
     * Executa rescan da vulnerabilidade usando a ferramenta original
     */
    async executarRescan(workflowId) {
        console.log(`[WorkflowAutomation] Executando rescan para workflow ${workflowId}...`);

        try {
            const workflow = await this.workflowModel.buscarPorId(workflowId);
            if (!workflow) {
                throw new Error('Workflow não encontrado');
            }

            // Buscar dados da vulnerabilidade no DefectDojo
            const vuln = await defectDojoAPI.getVulnerabilidade(workflow.vulnerabilidadeId);
            
            // Identificar ferramenta de scan original
            const ferramenta = this.identificarFerramentaScan(vuln);
            console.log(`[WorkflowAutomation] Ferramenta identificada: ${ferramenta}`);

            let resultado;

            switch (ferramenta) {
                case 'openvas':
                    resultado = await this.rescanOpenVAS(workflow, vuln);
                    break;
                case 'zap':
                    resultado = await this.rescanZAP(workflow, vuln);
                    break;
                case 'trivy':
                    resultado = await this.rescanTrivy(workflow, vuln);
                    break;
                default:
                    resultado = {
                        realizado: false,
                        erro: `Ferramenta ${ferramenta} não suportada para rescan automático`
                    };
            }

            // Atualizar workflow com resultado do rescan
            if (resultado.realizado) {
                await this.workflowModel.atualizarFase(workflowId, 'fase_8_verificacao', {
                    ...workflow.verificacao,
                    rescanRealizado: true,
                    rescanData: new Date(),
                    rescanResultado: resultado.vulnerabilidadeAindaExiste ? 
                        'Vulnerabilidade ainda detectada' : 
                        'Vulnerabilidade não detectada',
                    comportamentoNormal: !resultado.vulnerabilidadeAindaExiste
                }, 'sistema');

                console.log(`[WorkflowAutomation] Rescan concluído:`, resultado);
            }

            return resultado;

        } catch (error) {
            console.error(`[WorkflowAutomation] Erro ao executar rescan:`, error);
            return {
                realizado: false,
                erro: error.message
            };
        }
    }

    /**
     * Identifica a ferramenta de scan original da vulnerabilidade
     */
    identificarFerramentaScan(vulnerabilidade) {
        // Verificar pelo test (engagement test)
        if (vulnerabilidade.test) {
            const testName = vulnerabilidade.test.title?.toLowerCase() || '';
            
            if (testName.includes('openvas') || testName.includes('gvm')) {
                return 'openvas';
            }
            if (testName.includes('zap') || testName.includes('owasp')) {
                return 'zap';
            }
            if (testName.includes('trivy')) {
                return 'trivy';
            }
        }

        // Verificar por tags
        const tags = vulnerabilidade.tags || [];
        if (tags.some(t => t.toLowerCase().includes('openvas'))) return 'openvas';
        if (tags.some(t => t.toLowerCase().includes('zap'))) return 'zap';
        if (tags.some(t => t.toLowerCase().includes('trivy'))) return 'trivy';

        return 'desconhecido';
    }

    /**
     * Executa rescan usando OpenVAS
     */
    async rescanOpenVAS(workflow, vuln) {
        // TODO: Implementar integração com OpenVAS para rescan
        console.log(`[WorkflowAutomation] Rescan OpenVAS não implementado ainda`);
        return {
            realizado: false,
            erro: 'Rescan OpenVAS não implementado'
        };
    }

    /**
     * Executa rescan usando OWASP ZAP
     */
    async rescanZAP(workflow, vuln) {
        // TODO: Implementar integração com ZAP para rescan
        console.log(`[WorkflowAutomation] Rescan ZAP não implementado ainda`);
        return {
            realizado: false,
            erro: 'Rescan ZAP não implementado'
        };
    }

    /**
     * Executa rescan usando Trivy
     */
    async rescanTrivy(workflow, vuln) {
        // TODO: Implementar integração com Trivy para rescan
        console.log(`[WorkflowAutomation] Rescan Trivy não implementado ainda`);
        return {
            realizado: false,
            erro: 'Rescan Trivy não implementado'
        };
    }

    /**
     * Verifica workflows com SLA próximo do vencimento e envia lembretes
     */
    async verificarSLAs() {
        console.log('[WorkflowAutomation] Verificando SLAs...');

        try {
            const workflows = await this.workflowModel.listar({
                status: 'ativo'
            }, { limit: 1000 });

            let lembretesEnviados = 0;
            let escalacoesEnviadas = 0;

            for (const workflow of workflows.workflows) {
                const sla = this.workflowModel.atualizarSLA(workflow.sla);
                
                // Atualizar SLA no banco
                await this.db.collection('workflows_simplificado').updateOne(
                    { _id: workflow._id },
                    { $set: { sla } }
                );

                // Verificar se precisa enviar lembrete ou escalação
                if (sla.percentualConcluido >= 50 && sla.percentualConcluido < 75) {
                    // Lembrete aos 50%
                    const jaEnviou = workflow.notificacoes.some(
                        n => n.tipo === 'lembrete' && n.fase === workflow.faseAtual
                    );
                    
                    if (!jaEnviou) {
                        await this.notificacaoService.enviarLembrete(workflow);
                        lembretesEnviados++;
                    }
                } else if (sla.percentualConcluido >= 75 || sla.emAtraso) {
                    // Escalação aos 75% ou em atraso
                    const jaEscalou = workflow.escalacoes.some(
                        e => e.fase === workflow.faseAtual
                    );
                    
                    if (!jaEscalou) {
                        await this.notificacaoService.enviarEscalacao(workflow);
                        escalacoesEnviadas++;
                    }
                }
            }

            console.log(`[WorkflowAutomation] Verificação de SLAs concluída:`, {
                workflowsVerificados: workflows.workflows.length,
                lembretesEnviados,
                escalacoesEnviadas
            });

            return {
                sucesso: true,
                workflowsVerificados: workflows.workflows.length,
                lembretesEnviados,
                escalacoesEnviadas
            };

        } catch (error) {
            console.error('[WorkflowAutomation] Erro ao verificar SLAs:', error);
            return {
                sucesso: false,
                erro: error.message
            };
        }
    }

    /**
     * Inicia jobs agendados
     */
    iniciarJobs() {
        console.log('[WorkflowAutomation] Iniciando jobs agendados...');

        // Detectar novas vulnerabilidades a cada 15 minutos
        setInterval(() => {
            this.detectarNovasVulnerabilidades();
        }, 15 * 60 * 1000);

        // Verificar SLAs a cada hora
        setInterval(() => {
            this.verificarSLAs();
        }, 60 * 60 * 1000);

        // Executar imediatamente na inicialização
        setTimeout(() => {
            this.detectarNovasVulnerabilidades();
            this.verificarSLAs();
        }, 5000);

        console.log('[WorkflowAutomation] Jobs agendados iniciados');
    }
}

module.exports = WorkflowAutomationService;

