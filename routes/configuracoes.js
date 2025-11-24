const express = require("express");
const router = express.Router();
const { isAuthenticated, isAdmin, isAtivo } = require("../middlewares/auth"); // Adicionar isAtivo
const { updateLdapEnabled } = require("../utils/envUpdater");
const config = require("../config/config");
const nodemailer = require("nodemailer");
const bcrypt = require("bcryptjs"); // Necessário para verificar senha atual
const { ObjectId } = require("mongodb"); // Necessário para buscar usuário

// Função factory para injetar o DB
module.exports = function(db) {

    // Função auxiliar para buscar configurações do DB
    async function getSettings(type) {
        if (!db) return null;
        try {
            const settings = await db.collection("settings").findOne({ type: type });
            return settings;
        } catch (error) {
            console.error(`Erro ao buscar configurações (${type}):`, error);
            return null;
        }
    }

    // Função auxiliar para salvar/atualizar configurações no DB
    async function saveSettings(type, data) {
        if (!db) throw new Error("Conexão com MongoDB não disponível.");
        try {
            await db.collection("settings").updateOne(
                { type: type },
                { $set: { ...data, type: type, updatedAt: new Date() } },
                { upsert: true } // Cria o documento se não existir
            );
            return true;
        } catch (error) {
            console.error(`Erro ao salvar configurações (${type}):`, error);
            throw error;
        }
    }

    // Rota para a página principal de configurações (ADMIN ONLY)
    router.get("/", isAuthenticated, isAdmin, async (req, res) => {
        try {
            const ldapStatus = config.ldap.enabled;
            const smtpConfig = await getSettings("smtp");
            
            res.render("configuracoes", {
                title: "Configurações - Central de Segurança",
                activePage: "configuracoes",
                user: req.user,
                ldapEnabled: ldapStatus,
                mongoConnected: !!db,
                smtpConfig: smtpConfig || {},
            });
        } catch (error) {
            console.error("Erro ao carregar página de configurações:", error);
            req.flash("error", "Erro ao carregar configurações. Tente novamente.");
            res.redirect("/dashboard");
        }
    });

    // --- ROTAS DE PERFIL DO USUÁRIO --- 

    // Rota para exibir a página de perfil do usuário logado (GET /perfil)
    // Requer apenas que o usuário esteja autenticado e ativo
    router.get("/perfil", isAuthenticated, isAtivo, (req, res) => {
        // Os dados do usuário já estão em req.user
        res.render("perfil", {
            title: "Meu Perfil - Central de Segurança",
            activePage: "perfil", // Pode precisar adicionar isso ao menu
            // user: req.user, // Já disponível globalmente via res.locals
            erroPerfil: req.flash("errorPerfil"), // Usar flash específico para perfil
            successPerfil: req.flash("successPerfil")
        });
    });

    // Rota para atualizar o perfil do usuário logado (POST /perfil/editar)
    // Requer autenticação e status ativo
    router.post("/perfil/editar", isAuthenticated, isAtivo, async (req, res) => {
        const { nome, email, currentPassword, newPassword, confirmPassword } = req.body;
        const userId = req.user._id; // ID do usuário logado

        // Validações básicas
        if (!nome || !email) {
            req.flash("errorPerfil", "Nome e E-mail são obrigatórios.");
            return res.redirect("/configuracoes/perfil");
        }

        try {
            if (!db) {
                req.flash("errorPerfil", "Erro interno: Conexão com banco de dados indisponível.");
                return res.redirect("/configuracoes/perfil");
            }

            const user = await db.collection("usuarios").findOne({ _id: new ObjectId(userId) });
            if (!user) {
                req.flash("error", "Usuário não encontrado. Por favor, faça login novamente."); // Erro geral, força relogin
                return res.redirect("/auth/logout");
            }

            const atualizacao = {
                nome: nome,
                email: email,
                updatedAt: new Date()
            };

            let senhaAlterada = false;

            // Lógica para alteração de senha (somente para usuários locais)
            if (newPassword || currentPassword) { // Se algum campo de senha foi preenchido
                if (user.authType !== "local") {
                    req.flash("errorPerfil", "Usuários autenticados via LDAP não podem alterar a senha aqui.");
                    return res.redirect("/configuracoes/perfil");
                }

                if (!currentPassword || !newPassword || !confirmPassword) {
                    req.flash("errorPerfil", "Para alterar a senha, preencha a senha atual, a nova senha e a confirmação.");
                    return res.redirect("/configuracoes/perfil");
                }

                if (newPassword !== confirmPassword) {
                    req.flash("errorPerfil", "A nova senha e a confirmação não coincidem.");
                    return res.redirect("/configuracoes/perfil");
                }

                // Verificar senha atual
                const isMatch = await bcrypt.compare(currentPassword, user.password);
                if (!isMatch) {
                    req.flash("errorPerfil", "Senha atual incorreta.");
                    return res.redirect("/configuracoes/perfil");
                }

                // Tudo certo, hash da nova senha
                atualizacao.password = await bcrypt.hash(newPassword, 10);
                senhaAlterada = true;
            }

            // Atualizar dados no banco
            await db.collection("usuarios").updateOne(
                { _id: new ObjectId(userId) },
                { $set: atualizacao }
            );

            // Atualizar dados na sessão (importante para nome/email exibidos)
            req.user.nome = nome;
            req.user.email = email;
            // Se a senha foi alterada, a sessão atual ainda é válida, mas o hash antigo não funcionaria mais

            req.flash("successPerfil", `Perfil atualizado com sucesso.${senhaAlterada ? " Sua senha foi alterada." : ""}`);
            res.redirect("/configuracoes/perfil");

        } catch (error) {
            console.error("Erro ao atualizar perfil:", error);
            req.flash("errorPerfil", "Ocorreu um erro ao atualizar seu perfil. Tente novamente.");
            res.redirect("/configuracoes/perfil");
        }
    });

    // --- ROTAS DE CONFIGURAÇÃO GLOBAL (ADMIN ONLY) --- 

    // Rota para salvar configurações LDAP (toggle via .env)
    router.post("/ldap/toggle", isAuthenticated, isAdmin, async (req, res) => {
        // ... (código existente)
        try {
            const currentLdapState = config.ldap.enabled;
            const newLdapState = !currentLdapState;
            const success = await updateLdapEnabled(newLdapState);
            if (success) {
                req.flash("success", `LDAP foi ${newLdapState ? "habilitado" : "desabilitado"}. É necessário reiniciar a aplicação para que as alterações tenham efeito.`);
            } else {
                req.flash("error", "Erro ao atualizar a configuração LDAP no arquivo .env.");
            }
        } catch (error) {
            console.error("Erro ao tentar alterar o status do LDAP:", error);
            req.flash("error", `Erro ao tentar alterar o status do LDAP: ${error.message}`);
        }
        res.redirect("/configuracoes"); // Redireciona para a aba correta se o front-end permitir
    });

    // Rota para salvar configurações SMTP
    router.post("/smtp", isAuthenticated, isAdmin, async (req, res) => {
         if (!db) {
            req.flash("error", "Não é possível salvar configurações SMTP sem conexão com o MongoDB.");
            return res.redirect("/configuracoes#email-tab-pane"); // Redireciona para a aba correta
        }
        try {
            const { smtpHost, smtpPort, smtpSecure, smtpAuthEnabled, smtpUser, smtpPass, smtpFrom } = req.body;
            const authEnabled = smtpAuthEnabled === "true"; // Converte valor do checkbox

            if (!smtpHost || !smtpPort || !smtpFrom) {
                 req.flash("error", "Host, Porta e Remetente SMTP são obrigatórios.");
                 return res.redirect("/configuracoes#email-tab-pane");
            }
            // Se autenticação está habilitada, usuário é obrigatório
            if (authEnabled && !smtpUser) {
                 req.flash("error", "Usuário SMTP é obrigatório quando a autenticação está habilitada.");
                 return res.redirect("/configuracoes#email-tab-pane");
            }

            const currentSmtpConfig = await getSettings("smtp") || {};
            const newSmtpConfig = {
                host: smtpHost,
                port: parseInt(smtpPort, 10),
                secure: smtpSecure === "true",
                authEnabled: authEnabled,
                user: authEnabled ? smtpUser : null, // Salva usuário apenas se auth habilitada
                from: smtpFrom,
                // Salva senha apenas se auth habilitada E uma nova senha foi fornecida
                pass: authEnabled && smtpPass ? smtpPass : (authEnabled ? currentSmtpConfig.pass : null)
            };

            // Se a autenticação foi desabilitada, remove a senha salva
            if (!authEnabled) {
                newSmtpConfig.pass = null;
            }

            await saveSettings("smtp", newSmtpConfig);
            req.flash("success", "Configurações SMTP salvas com sucesso.");
        } catch (error) {
            console.error("Erro ao salvar configurações SMTP:", error);
            req.flash("error", "Erro ao salvar configurações SMTP. Verifique os logs.");
        }
        res.redirect("/configuracoes#email-tab-pane"); // Redireciona para a aba correta
    });

    // Rota para testar configurações SMTP
    router.post("/smtp/test", isAuthenticated, isAdmin, async (req, res) => {
         if (!db) {
            req.flash("error", "Não é possível testar SMTP sem conexão com o MongoDB.");
            return res.redirect("/configuracoes#email-tab-pane");
        }
        const { recipientEmail } = req.body;
        if (!recipientEmail) {
             req.flash("error", "E-mail destinatário é obrigatório para o teste.");
             return res.redirect("/configuracoes#email-tab-pane");
        }

        let smtpConfig;
        try {
            smtpConfig = await getSettings("smtp");
            if (!smtpConfig || !smtpConfig.host || !smtpConfig.port || !smtpConfig.from) {
                req.flash("error", "Configuração SMTP (Host, Porta, Remetente) incompleta ou não encontrada. Salve as configurações primeiro.");
                return res.redirect("/configuracoes#email-tab-pane");
            }
            // Validar se usuário/senha são necessários e existem, se authEnabled
            if (smtpConfig.authEnabled && (!smtpConfig.user || !smtpConfig.pass)) {
                 req.flash("error", "Autenticação SMTP está habilitada, mas o usuário ou senha não foram configurados.");
                 return res.redirect("/configuracoes#email-tab-pane");
            }

            // Configurar transporter
            const transportOptions = {
                host: smtpConfig.host,
                port: smtpConfig.port,
                secure: smtpConfig.secure, // true for 465, false for other ports
                // Adicionar timeout para evitar travamentos longos
                connectionTimeout: 5000, // 5 segundos
                greetingTimeout: 5000,
                socketTimeout: 5000,
            };

            // Adicionar autenticação apenas se habilitada
            if (smtpConfig.authEnabled) {
                transportOptions.auth = {
                    user: smtpConfig.user,
                    pass: smtpConfig.pass,
                };
            }

            const transporter = nodemailer.createTransport(transportOptions);

            // 1. Testar Conexão e Autenticação (se aplicável)
            try {
                await transporter.verify();
                req.flash("info", `✅ Conexão com ${smtpConfig.host}:${smtpConfig.port} bem-sucedida.`);
                if (smtpConfig.authEnabled) {
                    req.flash("info", `✅ Autenticação como ${smtpConfig.user} bem-sucedida.`);
                }
            } catch (verifyError) {
                console.error("Erro na verificação SMTP (conexão/auth):", verifyError);
                req.flash("error", `❌ Falha na conexão/autenticação com ${smtpConfig.host}:${smtpConfig.port}. Erro: ${verifyError.message}`);
                // Não continuar se a verificação falhar
                return res.redirect("/configuracoes#email-tab-pane");
            }

            // 2. Tentar enviar o e-mail
            try {
                const mailOptions = {
                    from: `"Central de Segurança (Teste)" <${smtpConfig.from}>`,
                    to: recipientEmail,
                    subject: "Teste de Configuração SMTP - Central de Segurança",
                    text: "Se você recebeu este e-mail, a configuração SMTP está funcionando corretamente.",
                    html: "<p>Se você recebeu este e-mail, a configuração SMTP está funcionando corretamente.</p>"
                };
                await transporter.sendMail(mailOptions);
                req.flash("success", `✅ E-mail de teste enviado com sucesso para ${recipientEmail}.`);
            } catch (sendError) {
                 console.error("Erro ao enviar e-mail de teste SMTP:", sendError);
                 req.flash("error", `❌ Falha ao enviar e-mail para ${recipientEmail}. Erro: ${sendError.message}`);
            }

        } catch (error) {
            // Erro geral (ex: buscar config no DB)
            console.error("Erro geral no teste SMTP:", error);
            req.flash("error", `Erro inesperado durante o teste SMTP: ${error.message}`);
        }
        res.redirect("/configuracoes#email-tab-pane");
    });

    // Rota para exibir logs de seguranca (ADMIN ONLY)
    router.get("/security-logs", isAuthenticated, isAdmin, async (req, res) => {
        try {
            const { action, username, days } = req.query;
            const filter = {};

            // Filtrar por acao
            if (action) {
                filter.action = action;
            }

            // Filtrar por usuario
            if (username) {
                filter.username = { $regex: username, $options: 'i' };
            }

            // Filtrar por dias
            if (days) {
                const daysNum = parseInt(days);
                const dateFrom = new Date();
                dateFrom.setDate(dateFrom.getDate() - daysNum);
                filter.timestamp = { $gte: dateFrom };
            }

            // Buscar logs
            const logs = await db.collection("securityLogs")
                .find(filter)
                .sort({ timestamp: -1 })
                .limit(500)
                .toArray();

            // Calcular resumo dos ultimos 7 dias
            const sevenDaysAgo = new Date();
            sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
            const summaryLogs = await db.collection("securityLogs")
                .find({ timestamp: { $gte: sevenDaysAgo } })
                .toArray();

            const summary = {
                loginSuccess: summaryLogs.filter(l => l.action === 'LOGIN_SUCCESS').length,
                loginFailed: summaryLogs.filter(l => l.action === 'LOGIN_FAILED').length,
                accountLocked: summaryLogs.filter(l => l.action === 'ACCOUNT_LOCKED').length,
                mfaEnabled: summaryLogs.filter(l => l.action === 'MFA_ENABLED').length,
                passwordExpired: summaryLogs.filter(l => l.action === 'PASSWORD_EXPIRED').length
            };

            // Buscar usuarios com MFA ativado
            const mfaUsers = await db.collection("usuarios")
                .find({ mfaEnabled: true })
                .project({ username: 1, mfaEnabledAt: 1 })
                .limit(10)
                .toArray();

            res.render("security-logs", {
                title: "Logs de Seguranca - Central de Seguranca",
                activePage: "security-logs",
                logs: logs,
                summary: summary,
                mfaUsers: mfaUsers,
                filters: req.query
            });
        } catch (error) {
            console.error("Erro ao buscar logs de seguranca:", error);
            req.flash("error", "Erro ao carregar logs de seguranca.");
            res.redirect("/configuracoes");
        }
    });

    return router; // Retorna o router configurado
};

