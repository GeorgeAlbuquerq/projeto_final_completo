const nodemailer = require('nodemailer');

/**
 * Serviço de notificações por e-mail
 */
class NotificacaoService {
    constructor(config) {
        this.config = config;
        this.transporter = null;
        this.inicializarTransporter();
    }

    /**
     * Inicializa o transporter do nodemailer
     */
    inicializarTransporter() {
        // Configuração para desenvolvimento (usar ethereal ou configuração local)
        this.transporter = nodemailer.createTransport({
            host: this.config.smtp?.host || 'localhost',
            port: this.config.smtp?.port || 587,
            secure: this.config.smtp?.secure || false,
            auth: this.config.smtp?.auth || null,
            // Para desenvolvimento, usar configuração de teste
            ...(process.env.NODE_ENV === 'development' && {
                host: 'smtp.ethereal.email',
                port: 587,
                auth: {
                    user: 'ethereal.user@ethereal.email',
                    pass: 'ethereal.pass'
                }
            })
        });
    }

    /**
     * Envia notificação de entrada em novo estado
     */
    async enviarNotificacaoEntradaEstado(workflow, membrosGrupo) {
        const assunto = `[Central de Segurança] Nova atividade: ${workflow.vulnerabilidadeNome}`;
        
        const corpo = this.gerarTemplateEntradaEstado(workflow);
        
        const destinatarios = membrosGrupo.map(membro => membro.email).filter(email => email);
        
        if (destinatarios.length === 0) {
            console.warn(`Nenhum destinatário encontrado para o grupo ${workflow.grupoResponsavelAtual}`);
            return;
        }

        return await this.enviarEmail(destinatarios, assunto, corpo, workflow._id);
    }

    /**
     * Envia lembrete para atividade pendente
     */
    async enviarLembrete(workflow, membrosGrupo) {
        const assunto = `[Central de Segurança] Lembrete: ${workflow.vulnerabilidadeNome}`;
        
        const corpo = this.gerarTemplateLembrete(workflow);
        
        const destinatarios = membrosGrupo.map(membro => membro.email).filter(email => email);
        
        return await this.enviarEmail(destinatarios, assunto, corpo, workflow._id);
    }

    /**
     * Envia notificação de escalação
     */
    async enviarEscalacao(workflow, membrosGrupo) {
        const assunto = `[Central de Segurança] ESCALAÇÃO: ${workflow.vulnerabilidadeNome}`;
        
        const corpo = this.gerarTemplateEscalacao(workflow);
        
        const destinatarios = membrosGrupo.map(membro => membro.email).filter(email => email);
        
        return await this.enviarEmail(destinatarios, assunto, corpo, workflow._id);
    }

    /**
     * Envia notificação de aprovação pendente
     */
    async enviarAprovacaoPendente(workflow, membrosGrupo) {
        const assunto = `[Central de Segurança] Aprovação necessária: ${workflow.vulnerabilidadeNome}`;
        
        const corpo = this.gerarTemplateAprovacao(workflow);
        
        const destinatarios = membrosGrupo.map(membro => membro.email).filter(email => email);
        
        return await this.enviarEmail(destinatarios, assunto, corpo, workflow._id);
    }

    /**
     * Envia e-mail genérico
     */
    async enviarEmail(destinatarios, assunto, corpo, workflowId = null) {
        try {
            const opcoes = {
                from: this.config.remetente || 'central-seguranca@exemplo.gov.br',
                to: destinatarios.join(', '),
                subject: assunto,
                html: corpo
            };

            const resultado = await this.transporter.sendMail(opcoes);
            
            // Log da notificação (em produção, salvar no banco)
            console.log(`E-mail enviado para ${destinatarios.length} destinatários:`, resultado.messageId);
            
            return {
                sucesso: true,
                messageId: resultado.messageId,
                destinatarios: destinatarios.length
            };
        } catch (erro) {
            console.error('Erro ao enviar e-mail:', erro);
            return {
                sucesso: false,
                erro: erro.message
            };
        }
    }

    /**
     * Gera template para entrada em novo estado
     */
    gerarTemplateEntradaEstado(workflow) {
        const nomeEstado = this.obterNomeEstado(workflow.estadoAtual);
        const nomeCiclo = this.obterNomeCiclo(workflow.cicloAtual);
        
        return `
        <!DOCTYPE html>
        <html>
        <head>
            <meta charset="UTF-8">
            <title>Nova Atividade - Central de Segurança</title>
            <style>
                body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
                .container { max-width: 600px; margin: 0 auto; padding: 20px; }
                .header { background: #007bff; color: white; padding: 20px; text-align: center; }
                .content { padding: 20px; background: #f8f9fa; }
                .info-box { background: white; padding: 15px; margin: 10px 0; border-left: 4px solid #007bff; }
                .button { display: inline-block; padding: 10px 20px; background: #007bff; color: white; text-decoration: none; border-radius: 5px; }
                .footer { text-align: center; padding: 20px; color: #666; font-size: 12px; }
            </style>
        </head>
        <body>
            <div class="container">
                <div class="header">
                    <h1>Central de Segurança</h1>
                    <p>Nova atividade atribuída ao seu grupo</p>
                </div>
                
                <div class="content">
                    <h2>Detalhes da Vulnerabilidade</h2>
                    
                    <div class="info-box">
                        <strong>Vulnerabilidade:</strong> ${workflow.vulnerabilidadeNome}<br>
                        <strong>Host:</strong> ${workflow.hostName}<br>
                        <strong>Severidade:</strong> <span style="color: ${this.obterCorSeveridade(workflow.severidade)}">${workflow.severidade}</span><br>
                        <strong>Prioridade:</strong> ${workflow.prioridade}
                    </div>
                    
                    <h3>Estado Atual</h3>
                    <div class="info-box">
                        <strong>Ciclo:</strong> ${nomeCiclo}<br>
                        <strong>Tarefa:</strong> ${nomeEstado}<br>
                        <strong>Grupo Responsável:</strong> ${workflow.grupoResponsavelAtual}<br>
                        <strong>Prazo Estimado:</strong> ${new Date(workflow.prazoEstimado).toLocaleString('pt-BR')}
                    </div>
                    
                    <h3>Ações Necessárias</h3>
                    <p>${this.obterAcoesNecessarias(workflow.estadoAtual)}</p>
                    
                    <div style="text-align: center; margin: 30px 0;">
                        <a href="${this.config.baseUrl}/workflows/${workflow._id}" class="button">
                            Acessar Workflow
                        </a>
                    </div>
                </div>
                
                <div class="footer">
                    <p>Esta é uma notificação automática do Sistema Central de Segurança.</p>
                    <p>Não responda a este e-mail.</p>
                </div>
            </div>
        </body>
        </html>
        `;
    }

    /**
     * Gera template para lembrete
     */
    gerarTemplateLembrete(workflow) {
        const diasAtraso = Math.floor((new Date() - new Date(workflow.prazoEstimado)) / (1000 * 60 * 60 * 24));
        
        return `
        <!DOCTYPE html>
        <html>
        <head>
            <meta charset="UTF-8">
            <title>Lembrete - Central de Segurança</title>
            <style>
                body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
                .container { max-width: 600px; margin: 0 auto; padding: 20px; }
                .header { background: #ffc107; color: #212529; padding: 20px; text-align: center; }
                .content { padding: 20px; background: #f8f9fa; }
                .warning { background: #fff3cd; border: 1px solid #ffeaa7; padding: 15px; margin: 10px 0; border-radius: 5px; }
                .info-box { background: white; padding: 15px; margin: 10px 0; border-left: 4px solid #ffc107; }
                .button { display: inline-block; padding: 10px 20px; background: #ffc107; color: #212529; text-decoration: none; border-radius: 5px; }
            </style>
        </head>
        <body>
            <div class="container">
                <div class="header">
                    <h1>⚠️ Lembrete de Atividade</h1>
                    <p>Atividade pendente no workflow</p>
                </div>
                
                <div class="content">
                    ${diasAtraso > 0 ? `
                    <div class="warning">
                        <strong>⚠️ ATENÇÃO:</strong> Esta atividade está atrasada há ${diasAtraso} dia(s).
                    </div>
                    ` : ''}
                    
                    <h2>Detalhes da Vulnerabilidade</h2>
                    
                    <div class="info-box">
                        <strong>Vulnerabilidade:</strong> ${workflow.vulnerabilidadeNome}<br>
                        <strong>Host:</strong> ${workflow.hostName}<br>
                        <strong>Severidade:</strong> ${workflow.severidade}<br>
                        <strong>Estado Atual:</strong> ${this.obterNomeEstado(workflow.estadoAtual)}<br>
                        <strong>Prazo:</strong> ${new Date(workflow.prazoEstimado).toLocaleString('pt-BR')}
                    </div>
                    
                    <p>Esta atividade está aguardando ação do grupo <strong>${workflow.grupoResponsavelAtual}</strong>.</p>
                    
                    <div style="text-align: center; margin: 30px 0;">
                        <a href="${this.config.baseUrl}/workflows/${workflow._id}" class="button">
                            Acessar Workflow
                        </a>
                    </div>
                </div>
            </div>
        </body>
        </html>
        `;
    }

    /**
     * Gera template para escalação
     */
    gerarTemplateEscalacao(workflow) {
        return `
        <!DOCTYPE html>
        <html>
        <head>
            <meta charset="UTF-8">
            <title>ESCALAÇÃO - Central de Segurança</title>
            <style>
                body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
                .container { max-width: 600px; margin: 0 auto; padding: 20px; }
                .header { background: #dc3545; color: white; padding: 20px; text-align: center; }
                .content { padding: 20px; background: #f8f9fa; }
                .alert { background: #f8d7da; border: 1px solid #f5c6cb; padding: 15px; margin: 10px 0; border-radius: 5px; color: #721c24; }
                .info-box { background: white; padding: 15px; margin: 10px 0; border-left: 4px solid #dc3545; }
                .button { display: inline-block; padding: 10px 20px; background: #dc3545; color: white; text-decoration: none; border-radius: 5px; }
            </style>
        </head>
        <body>
            <div class="container">
                <div class="header">
                    <h1>🚨 ESCALAÇÃO NECESSÁRIA</h1>
                    <p>Atividade crítica com prazo vencido</p>
                </div>
                
                <div class="content">
                    <div class="alert">
                        <strong>🚨 ATENÇÃO:</strong> Esta vulnerabilidade ultrapassou significativamente o prazo estabelecido e requer ação imediata.
                    </div>
                    
                    <h2>Detalhes da Vulnerabilidade</h2>
                    
                    <div class="info-box">
                        <strong>Vulnerabilidade:</strong> ${workflow.vulnerabilidadeNome}<br>
                        <strong>Host:</strong> ${workflow.hostName}<br>
                        <strong>Severidade:</strong> ${workflow.severidade}<br>
                        <strong>Estado Atual:</strong> ${this.obterNomeEstado(workflow.estadoAtual)}<br>
                        <strong>Prazo Original:</strong> ${new Date(workflow.prazoEstimado).toLocaleString('pt-BR')}<br>
                        <strong>Grupo Responsável:</strong> ${workflow.grupoResponsavelAtual}
                    </div>
                    
                    <p>Esta vulnerabilidade requer atenção imediata da gestão devido ao atraso significativo no processo de correção.</p>
                    
                    <div style="text-align: center; margin: 30px 0;">
                        <a href="${this.config.baseUrl}/workflows/${workflow._id}" class="button">
                            Acessar Workflow Urgente
                        </a>
                    </div>
                </div>
            </div>
        </body>
        </html>
        `;
    }

    /**
     * Gera template para aprovação
     */
    gerarTemplateAprovacao(workflow) {
        return `
        <!DOCTYPE html>
        <html>
        <head>
            <meta charset="UTF-8">
            <title>Aprovação Necessária - Central de Segurança</title>
            <style>
                body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
                .container { max-width: 600px; margin: 0 auto; padding: 20px; }
                .header { background: #17a2b8; color: white; padding: 20px; text-align: center; }
                .content { padding: 20px; background: #f8f9fa; }
                .info-box { background: white; padding: 15px; margin: 10px 0; border-left: 4px solid #17a2b8; }
                .button-group { text-align: center; margin: 30px 0; }
                .button { display: inline-block; padding: 10px 20px; margin: 0 10px; text-decoration: none; border-radius: 5px; }
                .btn-approve { background: #28a745; color: white; }
                .btn-reject { background: #dc3545; color: white; }
                .btn-view { background: #17a2b8; color: white; }
            </style>
        </head>
        <body>
            <div class="container">
                <div class="header">
                    <h1>✅ Aprovação Necessária</h1>
                    <p>Workflow aguardando sua aprovação</p>
                </div>
                
                <div class="content">
                    <h2>Detalhes da Vulnerabilidade</h2>
                    
                    <div class="info-box">
                        <strong>Vulnerabilidade:</strong> ${workflow.vulnerabilidadeNome}<br>
                        <strong>Host:</strong> ${workflow.hostName}<br>
                        <strong>Severidade:</strong> ${workflow.severidade}<br>
                        <strong>Estado Atual:</strong> ${this.obterNomeEstado(workflow.estadoAtual)}<br>
                        <strong>Aguardando aprovação desde:</strong> ${new Date(workflow.dataUltimaAtualizacao).toLocaleString('pt-BR')}
                    </div>
                    
                    <p>O workflow chegou a um ponto que requer sua aprovação para prosseguir para a próxima etapa.</p>
                    
                    <div class="button-group">
                        <a href="${this.config.baseUrl}/workflows/${workflow._id}/aprovar" class="button btn-approve">
                            ✅ Aprovar
                        </a>
                        <a href="${this.config.baseUrl}/workflows/${workflow._id}/rejeitar" class="button btn-reject">
                            ❌ Rejeitar
                        </a>
                        <a href="${this.config.baseUrl}/workflows/${workflow._id}" class="button btn-view">
                            👁️ Visualizar
                        </a>
                    </div>
                </div>
            </div>
        </body>
        </html>
        `;
    }

    // Métodos auxiliares
    obterNomeEstado(estado) {
        const nomes = {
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
            "3.4": "Controlar Exceções"
        };
        return nomes[estado] || estado;
    }

    obterNomeCiclo(ciclo) {
        const nomes = {
            1: "Detecção",
            2: "Relatórios",
            3: "Remediação"
        };
        return nomes[ciclo] || `Ciclo ${ciclo}`;
    }

    obterCorSeveridade(severidade) {
        const cores = {
            'Critical': '#dc3545',
            'High': '#fd7e14',
            'Medium': '#ffc107',
            'Low': '#28a745'
        };
        return cores[severidade] || '#6c757d';
    }

    obterAcoesNecessarias(estado) {
        const acoes = {
            "1.1": "Analisar o escopo da vulnerabilidade e definir os critérios de avaliação.",
            "1.2": "Preparar e configurar as ferramentas necessárias para análise detalhada.",
            "1.3": "Executar testes para validar a vulnerabilidade identificada.",
            "1.4": "Analisar os resultados dos testes e confirmar a vulnerabilidade.",
            "2.1": "Identificar e agrupar os ativos afetados pela vulnerabilidade.",
            "2.2": "Estabelecer métricas de impacto e risco para a vulnerabilidade.",
            "2.3": "Compilar relatórios técnicos e executivos sobre a vulnerabilidade.",
            "2.4": "Apresentar os relatórios para as partes interessadas.",
            "3.1": "Priorizar a vulnerabilidade baseado em risco e impacto.",
            "3.2": "Desenvolver planos detalhados para correção da vulnerabilidade.",
            "3.3": "Implementar as correções conforme o plano estabelecido.",
            "3.4": "Gerenciar exceções e documentar riscos residuais."
        };
        return acoes[estado] || "Ação não definida para este estado.";
    }
}

module.exports = NotificacaoService;

