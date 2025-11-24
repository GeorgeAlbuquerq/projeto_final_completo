const IncidenteModel = require('../models/IncidenteModel');

/**
 * Controlador para gerenciamento de Incidentes de Segurança Cibernética
 */
class IncidentesController {
    constructor(db) {
        this.incidenteModel = new IncidenteModel(db);
    }

    /**
     * Lista todos os incidentes
     */
    async listar(req, res) {
        try {
            const filtros = {
                status: req.query.status,
                prioridade: req.query.prioridade,
                severidade: req.query.severidade,
                responsavel: req.query.responsavel,
                etapa: req.query.etapa,
                dataInicio: req.query.dataInicio,
                dataFim: req.query.dataFim,
                busca: req.query.busca
            };

            const incidentes = await this.incidenteModel.listarIncidentes(filtros);
            
            res.render('incidentes', {
                title: 'Incidentes de Segurança Cibernética',
                activePage: 'incidentes',
                user: req.user,
                incidentes,
                filtros,
                successMessage: req.flash('success'),
                errorMessage: req.flash('error')
            });
        } catch (error) {
            console.error('Erro ao listar incidentes:', error);
            req.flash('error', 'Erro ao carregar incidentes');
            res.redirect('/dashboard');
        }
    }

    /**
     * Exibe formulário de novo incidente
     */
    async novoFormulario(req, res) {
        try {
            res.render('incidente-novo', {
                title: 'Novo Incidente de Segurança',
                activePage: 'incidentes',
                user: req.user,
                successMessage: req.flash('success'),
                errorMessage: req.flash('error')
            });
        } catch (error) {
            console.error('Erro ao exibir formulário:', error);
            req.flash('error', 'Erro ao carregar formulário');
            res.redirect('/incidentes');
        }
    }

    /**
     * Cria um novo incidente
     */
    async criar(req, res) {
        try {
            const usuario = req.user.username;
            const { grupoNotificacao, enviarNotificacaoImediata } = req.body;
            
            // Criar incidente
            const incidente = await this.incidenteModel.criarIncidente(req.body, usuario);
            
            // Enviar notificação se solicitado
            if (enviarNotificacaoImediata === 'on' && grupoNotificacao) {
                await this.enviarNotificacaoCriacao(incidente, grupoNotificacao);
            }
            
            req.flash('success', `Incidente ${incidente.numeroIncidente} criado com sucesso!` + 
                (enviarNotificacaoImediata === 'on' ? ' Notificações enviadas ao grupo.' : ''));
            res.redirect(`/incidentes/${incidente._id}`);
        } catch (error) {
            console.error('Erro ao criar incidente:', error);
            req.flash('error', 'Erro ao criar incidente: ' + error.message);
            res.redirect('/incidentes/novo');
        }
    }
    
    /**
     * Envia notificação de criação de incidente para grupo
     */
    async enviarNotificacaoCriacao(incidente, grupoId) {
        try {
            console.log('[NOTIFICAÇÃO] Enviando email de criação do incidente:', incidente.numeroIncidente);
            console.log('[NOTIFICAÇÃO] Grupo ID:', grupoId);
            
            // Buscar grupo e seus membros
            // TODO: Implementar busca do grupo
            // const grupo = await buscarGrupoPorId(grupoId);
            
            // Por enquanto, usar email genérico
            const destinatarios = ['etir@empresa.com'];
            
            // TODO: Buscar emails dos membros do grupo
            // if (grupo && grupo.membros) {
            //     grupo.membros.forEach(membro => {
            //         if (membro.email) destinatarios.push(membro.email);
            //     });
            // }
            
            // Remover duplicatas
            const destinatariosUnicos = [...new Set(destinatarios)];
            
            // Montar email
            const assunto = `[🚨 NOVO INCIDENTE] ${incidente.numeroIncidente} - ${incidente.titulo}`;
            
            const corpoEmail = `
                <html>
                <head>
                    <style>
                        body { font-family: Arial, sans-serif; }
                        .header { background: #dc3545; color: white; padding: 20px; text-align: center; }
                        .content { padding: 20px; }
                        .info-box { background: #f8f9fa; border-left: 4px solid #dc3545; padding: 15px; margin: 15px 0; }
                        .footer { background: #f5f5f5; padding: 10px; text-align: center; font-size: 12px; }
                        table { width: 100%; border-collapse: collapse; }
                        td { padding: 8px; border-bottom: 1px solid #ddd; }
                        td:first-child { font-weight: bold; width: 30%; }
                        .badge { padding: 5px 10px; border-radius: 3px; color: white; font-weight: bold; }
                        .badge-critica { background: #dc3545; }
                        .badge-alta { background: #fd7e14; }
                        .badge-media { background: #ffc107; color: #000; }
                        .badge-baixa { background: #6c757d; }
                    </style>
                </head>
                <body>
                    <div class="header">
                        <h2>🚨 Novo Incidente de Segurança</h2>
                    </div>
                    <div class="content">
                        <p>Um novo incidente de segurança foi registrado e requer atenção.</p>
                        
                        <div class="info-box">
                            <h3>Dados do Incidente</h3>
                            <table>
                                <tr><td>Número:</td><td><strong>${incidente.numeroIncidente}</strong></td></tr>
                                <tr><td>Título:</td><td>${incidente.titulo}</td></tr>
                                <tr>
                                    <td>Prioridade:</td>
                                    <td>
                                        <span class="badge badge-${incidente.prioridade}">${incidente.prioridade.toUpperCase()}</span>
                                    </td>
                                </tr>
                                <tr><td>Status:</td><td>${incidente.status.replace('_', ' ').toUpperCase()}</td></tr>
                                <tr><td>Sistema Afetado:</td><td>${incidente.sistemaAfetado?.nome || 'N/A'}</td></tr>
                                <tr><td>Data/Hora:</td><td>${new Date(incidente.dataIncidente).toLocaleString('pt-BR')}</td></tr>
                                <tr><td>Responsável:</td><td>${incidente.responsavelAtual || 'Não atribuído'}</td></tr>
                            </table>
                        </div>
                        
                        <h3>Descrição:</h3>
                        <p>${incidente.descricao}</p>
                        
                        ${incidente.tipoAtaque?.categoria ? `
                        <h3>Tipo de Ataque:</h3>
                        <p><strong>${incidente.tipoAtaque.categoria}</strong></p>
                        ` : ''}
                        
                        <div style="margin-top: 30px; padding: 15px; background: #fff3cd; border-left: 4px solid #ffc107;">
                            <strong>⚠️ Ação Necessária:</strong><br>
                            Por favor, acesse o sistema para revisar e tomar as ações necessárias.
                        </div>
                        
                        <p style="margin-top: 20px;">
                            <a href="http://10.222.80.27:4000/incidentes/${incidente._id}" 
                               style="background: #dc3545; color: white; padding: 10px 20px; text-decoration: none; border-radius: 5px;">
                                Ver Detalhes do Incidente
                            </a>
                        </p>
                    </div>
                    <div class="footer">
                        <p>Central de Segurança Positivo S+ | Não responda este email</p>
                    </div>
                </body>
                </html>
            `;
            
            // TODO: Implementar envio real de email
            console.log('[EMAIL] Destinatários:', destinatariosUnicos.join(', '));
            console.log('[EMAIL] Assunto:', assunto);
            console.log('[EMAIL] Incidente:', incidente.numeroIncidente);
            
            // Aqui você deve implementar o envio real usando nodemailer
            
            return true;
        } catch (error) {
            console.error('[ERRO] Falha ao enviar notificação de criação:', error);
            return false;
        }
    }

    /**
     * Exibe detalhes de um incidente
     */
    async detalhes(req, res) {
        try {
            const incidente = await this.incidenteModel.buscarPorId(req.params.id);
            
            if (!incidente) {
                req.flash('error', 'Incidente não encontrado');
                return res.redirect('/incidentes');
            }
            
            res.render('incidente-detalhes', {
                title: `Incidente ${incidente.numeroIncidente}`,
                activePage: 'incidentes',
                user: req.user,
                incidente,
                successMessage: req.flash('success'),
                errorMessage: req.flash('error')
            });
        } catch (error) {
            console.error('Erro ao buscar incidente:', error);
            req.flash('error', 'Erro ao carregar incidente');
            res.redirect('/incidentes');
        }
    }

    /**
     * Exibe formulário de edição
     */
    async editarFormulario(req, res) {
        try {
            const incidente = await this.incidenteModel.buscarPorId(req.params.id);
            
            if (!incidente) {
                req.flash('error', 'Incidente não encontrado');
                return res.redirect('/incidentes');
            }
            
            res.render('incidente-editar', {
                title: `Editar Incidente ${incidente.numeroIncidente}`,
                activePage: 'incidentes',
                user: req.user,
                incidente,
                successMessage: req.flash('success'),
                errorMessage: req.flash('error')
            });
        } catch (error) {
            console.error('Erro ao buscar incidente:', error);
            req.flash('error', 'Erro ao carregar incidente');
            res.redirect('/incidentes');
        }
    }

    /**
     * Atualiza um incidente
     */
    async atualizar(req, res) {
        try {
            const usuario = req.user.username;
            await this.incidenteModel.atualizarIncidente(req.params.id, req.body, usuario);
            
            req.flash('success', 'Incidente atualizado com sucesso!');
            res.redirect(`/incidentes/${req.params.id}`);
        } catch (error) {
            console.error('Erro ao atualizar incidente:', error);
            req.flash('error', 'Erro ao atualizar incidente: ' + error.message);
            res.redirect(`/incidentes/${req.params.id}/editar`);
        }
    }

    /**
     * Avança para a próxima etapa
     */
    async avancarEtapa(req, res) {
        try {
            const usuario = req.user.username;
            const { numeroEtapa } = req.body;
            
            await this.incidenteModel.avancarEtapa(req.params.id, parseInt(numeroEtapa), usuario);
            
            req.flash('success', `Incidente avançado para a Etapa ${numeroEtapa}!`);
            res.redirect(`/incidentes/${req.params.id}`);
        } catch (error) {
            console.error('Erro ao avançar etapa:', error);
            req.flash('error', 'Erro ao avançar etapa: ' + error.message);
            res.redirect(`/incidentes/${req.params.id}`);
        }
    }

    /**
     * Adiciona ação de contenção
     */
    async adicionarAcaoContencao(req, res) {
        try {
            const usuario = req.user.username;
            await this.incidenteModel.adicionarAcaoContencao(req.params.id, req.body, usuario);
            
            req.flash('success', 'Ação de contenção adicionada!');
            res.redirect(`/incidentes/${req.params.id}`);
        } catch (error) {
            console.error('Erro ao adicionar ação:', error);
            req.flash('error', 'Erro ao adicionar ação: ' + error.message);
            res.redirect(`/incidentes/${req.params.id}`);
        }
    }

    /**
     * Adiciona evidência
     */
    async adicionarEvidencia(req, res) {
        try {
            const usuario = req.user.username;
            await this.incidenteModel.adicionarEvidencia(req.params.id, req.body, usuario);
            
            req.flash('success', 'Evidência adicionada!');
            res.redirect(`/incidentes/${req.params.id}`);
        } catch (error) {
            console.error('Erro ao adicionar evidência:', error);
            req.flash('error', 'Erro ao adicionar evidência: ' + error.message);
            res.redirect(`/incidentes/${req.params.id}`);
        }
    }

    /**
     * Adiciona IOC
     */
    async adicionarIOC(req, res) {
        try {
            const usuario = req.user.username;
            await this.incidenteModel.adicionarIOC(req.params.id, req.body, usuario);
            
            req.flash('success', 'IOC adicionado!');
            res.redirect(`/incidentes/${req.params.id}`);
        } catch (error) {
            console.error('Erro ao adicionar IOC:', error);
            req.flash('error', 'Erro ao adicionar IOC: ' + error.message);
            res.redirect(`/incidentes/${req.params.id}`);
        }
    }

    /**
     * Adiciona medida corretiva
     */
    async adicionarMedidaCorretiva(req, res) {
        try {
            const usuario = req.user.username;
            await this.incidenteModel.adicionarMedidaCorretiva(req.params.id, req.body, usuario);
            
            req.flash('success', 'Medida corretiva adicionada!');
            res.redirect(`/incidentes/${req.params.id}`);
        } catch (error) {
            console.error('Erro ao adicionar medida:', error);
            req.flash('error', 'Erro ao adicionar medida: ' + error.message);
            res.redirect(`/incidentes/${req.params.id}`);
        }
    }

    /**
     * Adiciona melhoria
     */
    async adicionarMelhoria(req, res) {
        try {
            const usuario = req.user.username;
            await this.incidenteModel.adicionarMelhoria(req.params.id, req.body, usuario);
            
            req.flash('success', 'Melhoria adicionada!');
            res.redirect(`/incidentes/${req.params.id}`);
        } catch (error) {
            console.error('Erro ao adicionar melhoria:', error);
            req.flash('error', 'Erro ao adicionar melhoria: ' + error.message);
            res.redirect(`/incidentes/${req.params.id}`);
        }
    }

    /**
     * Adiciona notificação
     */
    async adicionarNotificacao(req, res) {
        try {
            const usuario = req.user.username;
            await this.incidenteModel.adicionarNotificacao(req.params.id, req.body, usuario);
            
            req.flash('success', 'Notificação registrada!');
            res.redirect(`/incidentes/${req.params.id}`);
        } catch (error) {
            console.error('Erro ao adicionar notificação:', error);
            req.flash('error', 'Erro ao adicionar notificação: ' + error.message);
            res.redirect(`/incidentes/${req.params.id}`);
        }
    }

    /**
     * Fecha um incidente
     */
    async fechar(req, res) {
        try {
            const usuario = req.user.username;
            const { observacoes, notificarInteressados } = req.body;
            
            // Buscar incidente antes de fechar para pegar dados para email
            const incidente = await this.incidenteModel.buscarPorId(req.params.id);
            
            // Fechar incidente
            await this.incidenteModel.fecharIncidente(req.params.id, usuario, observacoes);
            
            // Enviar notificações se solicitado
            if (notificarInteressados === 'on') {
                await this.enviarNotificacaoFechamento(incidente, observacoes);
            }
            
            req.flash('success', 'Incidente fechado com sucesso!' + (notificarInteressados === 'on' ? ' Notificações enviadas.' : ''));
            res.redirect(`/incidentes/${req.params.id}`);
        } catch (error) {
            console.error('Erro ao fechar incidente:', error);
            req.flash('error', 'Erro ao fechar incidente: ' + error.message);
            res.redirect(`/incidentes/${req.params.id}`);
        }
    }
    
    /**
     * Envia notificação de fechamento para interessados
     */
    async enviarNotificacaoFechamento(incidente, observacoes) {
        try {
            console.log('[NOTIFICAÇÃO] Enviando email de fechamento do incidente:', incidente.numeroIncidente);
            
            // Lista de destinatários
            const destinatarios = [];
            
            // Responsável pelo incidente
            if (incidente.responsavel?.email) {
                destinatarios.push(incidente.responsavel.email);
            }
            
            // Gestor do sistema afetado
            if (incidente.sistemaAfetado?.responsavel) {
                // Assumindo que o campo tem email ou precisa buscar
                destinatarios.push(incidente.sistemaAfetado.responsavel);
            }
            
            // Equipe ETIR (adicionar emails da equipe)
            // TODO: Buscar emails da equipe ETIR do banco de dados
            destinatarios.push('etir@empresa.com'); // Email genérico
            
            // Remover duplicatas
            const destinatariosUnicos = [...new Set(destinatarios)];
            
            // Montar email
            const assunto = `[INCIDENTE FECHADO] ${incidente.numeroIncidente} - ${incidente.titulo}`;
            
            const corpoEmail = `
                <html>
                <head>
                    <style>
                        body { font-family: Arial, sans-serif; }
                        .header { background: #28a745; color: white; padding: 20px; text-align: center; }
                        .content { padding: 20px; }
                        .info-box { background: #f8f9fa; border-left: 4px solid #28a745; padding: 15px; margin: 15px 0; }
                        .footer { background: #f5f5f5; padding: 10px; text-align: center; font-size: 12px; }
                        table { width: 100%; border-collapse: collapse; }
                        td { padding: 8px; border-bottom: 1px solid #ddd; }
                        td:first-child { font-weight: bold; width: 30%; }
                    </style>
                </head>
                <body>
                    <div class="header">
                        <h2>✅ Incidente Fechado</h2>
                    </div>
                    <div class="content">
                        <p>O incidente foi oficialmente fechado.</p>
                        
                        <div class="info-box">
                            <h3>Dados do Incidente</h3>
                            <table>
                                <tr><td>Número:</td><td>${incidente.numeroIncidente}</td></tr>
                                <tr><td>Título:</td><td>${incidente.titulo}</td></tr>
                                <tr><td>Prioridade:</td><td>${incidente.prioridade.toUpperCase()}</td></tr>
                                <tr><td>Sistema Afetado:</td><td>${incidente.sistemaAfetado?.nome || 'N/A'}</td></tr>
                                <tr><td>Data de Abertura:</td><td>${new Date(incidente.dataIncidente).toLocaleString('pt-BR')}</td></tr>
                                <tr><td>Data de Fechamento:</td><td>${new Date().toLocaleString('pt-BR')}</td></tr>
                            </table>
                        </div>
                        
                        <h3>Observações Finais:</h3>
                        <p>${observacoes || 'Nenhuma observação registrada.'}</p>
                        
                        <h3>Etapas Concluídas:</h3>
                        <ul>
                            ${incidente.etapas.map(e => `<li>Etapa ${e.numero}: ${e.nome} - <strong>${e.status.replace('_', ' ').toUpperCase()}</strong></li>`).join('')}
                        </ul>
                        
                        <p style="margin-top: 20px;">
                            <a href="http://10.222.80.27:4000/incidentes/${incidente._id}" 
                               style="background: #28a745; color: white; padding: 10px 20px; text-decoration: none; border-radius: 5px;">
                                Ver Detalhes do Incidente
                            </a>
                        </p>
                    </div>
                    <div class="footer">
                        <p>Central de Segurança Positivo S+ | Não responda este email</p>
                    </div>
                </body>
                </html>
            `;
            
            // TODO: Implementar envio real de email
            // Por enquanto, apenas loga
            console.log('[EMAIL] Destinatários:', destinatariosUnicos.join(', '));
            console.log('[EMAIL] Assunto:', assunto);
            console.log('[EMAIL] Corpo:', corpoEmail.substring(0, 200) + '...');
            
            // Aqui você deve implementar o envio real usando nodemailer ou similar
            // Exemplo:
            // const nodemailer = require('nodemailer');
            // const transporter = nodemailer.createTransport({ ... });
            // await transporter.sendMail({
            //     from: 'noreply@empresa.com',
            //     to: destinatariosUnicos.join(','),
            //     subject: assunto,
            //     html: corpoEmail
            // });
            
            return true;
        } catch (error) {
            console.error('[ERRO] Falha ao enviar notificação de fechamento:', error);
            // Não lança erro para não impedir o fechamento do incidente
            return false;
        }
    }

    /**
     * Deleta um incidente
     */
    async deletar(req, res) {
        try {
            const usuario = req.user.username;
            await this.incidenteModel.deletarIncidente(req.params.id, usuario);
            
            req.flash('success', 'Incidente deletado com sucesso!');
            res.redirect('/incidentes');
        } catch (error) {
            console.error('Erro ao deletar incidente:', error);
            req.flash('error', 'Erro ao deletar incidente: ' + error.message);
            res.redirect('/incidentes');
        }
    }

    /**
     * Obtém estatísticas (API)
     */
    async estatisticas(req, res) {
        try {
            const stats = await this.incidenteModel.obterEstatisticas();
            res.json(stats);
        } catch (error) {
            console.error('Erro ao obter estatísticas:', error);
            res.status(500).json({ error: 'Erro ao obter estatísticas' });
        }
    }

    /**
     * API: Lista incidentes em JSON
     */
    async listarAPI(req, res) {
        try {
            const filtros = {
                status: req.query.status,
                prioridade: req.query.prioridade,
                severidade: req.query.severidade,
                responsavel: req.query.responsavel,
                etapa: req.query.etapa,
                dataInicio: req.query.dataInicio,
                dataFim: req.query.dataFim,
                busca: req.query.busca
            };

            const incidentes = await this.incidenteModel.listarIncidentes(filtros);
            res.json(incidentes);
        } catch (error) {
            console.error('Erro ao listar incidentes (API):', error);
            res.status(500).json({ error: 'Erro ao listar incidentes' });
        }
    }

    /**
     * API: Busca incidente por ID
     */
    async buscarAPI(req, res) {
        try {
            const incidente = await this.incidenteModel.buscarPorId(req.params.id);
            
            if (!incidente) {
                return res.status(404).json({ error: 'Incidente não encontrado' });
            }
            
            res.json(incidente);
        } catch (error) {
            console.error('Erro ao buscar incidente (API):', error);
            res.status(500).json({ error: 'Erro ao buscar incidente' });
        }
    }

    /**
     * API: Cria incidente
     */
    async criarAPI(req, res) {
        try {
            const usuario = req.user.username;
            const incidente = await this.incidenteModel.criarIncidente(req.body, usuario);
            
            res.status(201).json(incidente);
        } catch (error) {
            console.error('Erro ao criar incidente (API):', error);
            res.status(500).json({ error: 'Erro ao criar incidente: ' + error.message });
        }
    }

    /**
     * API: Atualiza incidente
     */
    async atualizarAPI(req, res) {
        try {
            const usuario = req.user.username;
            const incidente = await this.incidenteModel.atualizarIncidente(req.params.id, req.body, usuario);
            
            res.json(incidente);
        } catch (error) {
            console.error('Erro ao atualizar incidente (API):', error);
            res.status(500).json({ error: 'Erro ao atualizar incidente: ' + error.message });
        }
    }
}

module.exports = IncidentesController;

