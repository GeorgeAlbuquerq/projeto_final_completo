const nodemailer = require('nodemailer');
const fs = require('fs');
const path = require('path');

class EmailService {
    constructor() {
        this.transporter = null;
        this.configurarTransporter();
    }
    
    /**
     * Configurar transporter do Nodemailer
     */
    configurarTransporter() {
        try {
            // Configuração do SMTP
            const config = {
                host: process.env.SMTP_HOST || 'smtp.gmail.com',
                port: parseInt(process.env.SMTP_PORT) || 587,
                secure: process.env.SMTP_SECURE === 'true', // true para 465, false para outras portas
                auth: {
                    user: process.env.SMTP_USER,
                    pass: process.env.SMTP_PASS
                }
            };
            
            // Se não houver configuração de SMTP, usar modo de teste (Ethereal)
            if (!process.env.SMTP_USER) {
                console.log('[EMAIL] SMTP não configurado. Emails serão apenas logados.');
                this.transporter = null;
                return;
            }
            
            this.transporter = nodemailer.createTransporter(config);
            
            // Verificar conexão
            this.transporter.verify((error, success) => {
                if (error) {
                    console.error('[EMAIL] Erro ao verificar conexão SMTP:', error);
                    this.transporter = null;
                } else {
                    console.log('[EMAIL] Servidor SMTP pronto para enviar emails');
                }
            });
            
        } catch (error) {
            console.error('[EMAIL] Erro ao configurar transporter:', error);
            this.transporter = null;
        }
    }
    
    /**
     * Enviar email com relatório PDF
     * @param {Object} options - Opções do email
     * @param {string} options.para - Email do destinatário
     * @param {string} options.assunto - Assunto do email
     * @param {string} options.pdfPath - Caminho do arquivo PDF
     * @returns {Promise<Object>} - Resultado do envio
     */
    async enviarRelatorio(options) {
        console.log('[EMAIL] Iniciando envio de relatório');
        console.log('[EMAIL] Destinatário:', options.para);
        console.log('[EMAIL] Assunto:', options.assunto);
        console.log('[EMAIL] PDF:', options.pdfPath);
        
        try {
            // Verificar se o PDF existe
            if (!fs.existsSync(options.pdfPath)) {
                throw new Error(`Arquivo PDF não encontrado: ${options.pdfPath}`);
            }
            
            // Preparar email
            const mailOptions = {
                from: `"Central de Segurança Positivo S+" <${process.env.SMTP_USER || 'noreply@centraldeseguranca.gov.br'}>`,
                to: options.para,
                subject: options.assunto || 'Relatório Executivo de Vulnerabilidades',
                html: this.gerarCorpoEmail(options),
                attachments: [
                    {
                        filename: path.basename(options.pdfPath),
                        path: options.pdfPath,
                        contentType: 'application/pdf'
                    }
                ]
            };
            
            // Se não houver transporter configurado, apenas logar
            if (!this.transporter) {
                console.log('[EMAIL] SMTP não configurado. Email não será enviado.');
                console.log('[EMAIL] Detalhes do email:', JSON.stringify(mailOptions, null, 2));
                
                return {
                    sucesso: false,
                    mensagem: 'SMTP não configurado. Configure as variáveis de ambiente SMTP_HOST, SMTP_USER e SMTP_PASS.',
                    detalhes: mailOptions
                };
            }
            
            // Enviar email
            console.log('[EMAIL] Enviando email...');
            const info = await this.transporter.sendMail(mailOptions);
            
            console.log('[EMAIL] Email enviado com sucesso!');
            console.log('[EMAIL] Message ID:', info.messageId);
            
            return {
                sucesso: true,
                mensagem: 'Email enviado com sucesso',
                messageId: info.messageId,
                response: info.response
            };
            
        } catch (error) {
            console.error('[EMAIL] Erro ao enviar email:', error);
            
            return {
                sucesso: false,
                mensagem: 'Erro ao enviar email',
                erro: error.message
            };
        }
    }
    
    /**
     * Gerar corpo do email em HTML
     */
    gerarCorpoEmail(options) {
        const dataAtual = new Date().toLocaleDateString('pt-BR', {
            day: '2-digit',
            month: 'long',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
        });
        
        return `
<!DOCTYPE html>
<html lang="pt-BR">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Relatório Executivo</title>
    <style>
        body {
            font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
            line-height: 1.6;
            color: #333;
            max-width: 600px;
            margin: 0 auto;
            padding: 20px;
            background-color: #f4f4f4;
        }
        .container {
            background-color: #ffffff;
            border-radius: 8px;
            padding: 30px;
            box-shadow: 0 2px 10px rgba(0,0,0,0.1);
        }
        .header {
            background: linear-gradient(135deg, #C72C8B 0%, #8B2C8B 100%);
            color: white;
            padding: 20px;
            border-radius: 8px 8px 0 0;
            margin: -30px -30px 30px -30px;
        }
        .header h1 {
            margin: 0;
            font-size: 24px;
        }
        .header p {
            margin: 5px 0 0 0;
            font-size: 14px;
            opacity: 0.9;
        }
        .content {
            margin-bottom: 30px;
        }
        .content p {
            margin: 15px 0;
            text-align: justify;
        }
        .highlight-box {
            background-color: #fff3cd;
            border-left: 4px solid #ffc107;
            padding: 15px;
            margin: 20px 0;
            border-radius: 4px;
        }
        .highlight-box strong {
            color: #856404;
        }
        .button {
            display: inline-block;
            background: linear-gradient(135deg, #C72C8B 0%, #8B2C8B 100%);
            color: white;
            padding: 12px 30px;
            text-decoration: none;
            border-radius: 5px;
            margin: 20px 0;
            font-weight: bold;
        }
        .footer {
            margin-top: 30px;
            padding-top: 20px;
            border-top: 1px solid #dee2e6;
            font-size: 12px;
            color: #6c757d;
            text-align: center;
        }
        .footer a {
            color: #C72C8B;
            text-decoration: none;
        }
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <h1>🛡️ Relatório Executivo</h1>
            <p>Gestão de Vulnerabilidades</p>
        </div>
        
        <div class="content">
            <p>Prezado(a),</p>
            
            <p>
                Segue em anexo o <strong>Relatório Executivo de Vulnerabilidades</strong> 
                gerado pela Central de Segurança Positivo S+.
            </p>
            
            <div class="highlight-box">
                <strong>📊 O relatório contém:</strong>
                <ul>
                    <li>Sumário executivo com destaques</li>
                    <li>Estatísticas gerais e detalhadas</li>
                    <li>Distribuição por severidade e status</li>
                    <li>Top 10 vulnerabilidades críticas</li>
                    <li>Análise por sistema/serviço</li>
                    <li>Tendências mensais</li>
                    <li>Recomendações de segurança</li>
                </ul>
            </div>
            
            <p>
                Este relatório foi gerado automaticamente em <strong>${dataAtual}</strong> 
                e contém informações consolidadas sobre o estado atual da segurança 
                dos sistemas da organização.
            </p>
            
            <p>
                <strong>Atenção:</strong> Este documento contém informações sensíveis 
                sobre vulnerabilidades de segurança. Mantenha-o em local seguro e 
                compartilhe apenas com pessoas autorizadas.
            </p>
        </div>
        
        <div class="footer">
            <p>
                <strong>Central de Segurança Positivo S+</strong><br>
                Proteção completa contra ciberataques com monitoramento 24x7
            </p>
            <p>
                Este é um email automático. Por favor, não responda.<br>
                Em caso de dúvidas, entre em contato com a equipe de segurança.
            </p>
        </div>
    </div>
</body>
</html>
        `;
    }
    
    /**
     * Enviar email de notificação simples
     * @param {Object} options - Opções do email
     * @param {string} options.para - Email do destinatário
     * @param {string} options.assunto - Assunto do email
     * @param {string} options.mensagem - Mensagem do email
     * @returns {Promise<Object>} - Resultado do envio
     */
    async enviarNotificacao(options) {
        console.log('[EMAIL] Enviando notificação');
        console.log('[EMAIL] Destinatário:', options.para);
        console.log('[EMAIL] Assunto:', options.assunto);
        
        try {
            const mailOptions = {
                from: `"Central de Segurança Positivo S+" <${process.env.SMTP_USER || 'noreply@centraldeseguranca.gov.br'}>`,
                to: options.para,
                subject: options.assunto,
                html: `
                    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
                        <div style="background: linear-gradient(135deg, #C72C8B 0%, #8B2C8B 100%); color: white; padding: 20px; border-radius: 8px 8px 0 0;">
                            <h2 style="margin: 0;">🛡️ Central de Segurança</h2>
                        </div>
                        <div style="background: white; padding: 30px; border-radius: 0 0 8px 8px; box-shadow: 0 2px 10px rgba(0,0,0,0.1);">
                            ${options.mensagem}
                        </div>
                        <div style="text-align: center; margin-top: 20px; font-size: 12px; color: #6c757d;">
                            <p>Central de Segurança Positivo S+ | Proteção 24x7</p>
                        </div>
                    </div>
                `
            };
            
            if (!this.transporter) {
                console.log('[EMAIL] SMTP não configurado. Email não será enviado.');
                return {
                    sucesso: false,
                    mensagem: 'SMTP não configurado'
                };
            }
            
            const info = await this.transporter.sendMail(mailOptions);
            
            console.log('[EMAIL] Notificação enviada com sucesso!');
            
            return {
                sucesso: true,
                mensagem: 'Notificação enviada com sucesso',
                messageId: info.messageId
            };
            
        } catch (error) {
            console.error('[EMAIL] Erro ao enviar notificação:', error);
            
            return {
                sucesso: false,
                mensagem: 'Erro ao enviar notificação',
                erro: error.message
            };
        }
    }
}

module.exports = new EmailService();

