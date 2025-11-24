/**
 * Rotas para autenticação
 */
const express = require("express");
const router = express.Router();
const passport = require("passport");
const crypto = require("crypto");
const nodemailer = require("nodemailer");
const bcrypt = require("bcryptjs");
const { ObjectId } = require("mongodb");
const config = require("../config/config"); // Carrega config geral (para status LDAP)

// Função factory para injetar o DB
module.exports = function(db) {

    // Função auxiliar para buscar configurações SMTP do DB
    async function getSmtpSettings() {
        if (!db) return null;
        try {
            const settings = await db.collection("settings").findOne({ type: "smtp" });
            // Validar se as configurações essenciais existem
            if (settings && settings.host && settings.port && settings.from && settings.user && settings.pass) {
                return settings;
            }
            return null;
        } catch (error) {
            console.error("Erro ao buscar configurações SMTP:", error);
            return null;
        }
    }

    // Rota para a página de login
    router.get("/login", (req, res) => {
        if (req.isAuthenticated()) {
            return res.redirect("/dashboard");
        }
        res.render("login", {
            title: "Login - Central de Segurança",
            activePage: "",
            // Mensagens flash são passadas via res.locals no app.js
            ldapEnabled: config.ldap && config.ldap.enabled,
            nodeEnv: config.env
        });
    });

    // Rota para processar o login (com suporte a MFA)
    router.post("/login", (req, res, next) => {
        passport.authenticate("local", (err, user, info) => {
            if (err) {
                return next(err);
            }
            
            if (!user) {
                // Verificar se requer MFA
                if (info && info.message === "MFA_REQUIRED") {
                    return res.redirect("/mfa/verify");
                }
                
                req.flash("error", info ? info.message : "Usuário ou senha inválidos.");
                return res.redirect("/auth/login");
            }
            
            req.login(user, (err) => {
                if (err) {
                    return next(err);
                }
                return res.redirect("/dashboard");
            });
        })(req, res, next);
    });

    // Rota para logout
    router.get("/logout", (req, res, next) => {
        req.logout(function(err) {
            if (err) {
                console.error("Erro ao fazer logout:", err);
                return next(err);
            }
            req.flash("success", "Logout realizado com sucesso.");
            res.redirect("/auth/login");
        });
    });

    // --- Recuperação de Senha ---

    // GET - Exibe o formulário para solicitar recuperação
    router.get("/forgot-password", (req, res) => {
        res.render("forgot-password", {
            title: "Recuperar Senha - Central de Segurança"
            // Mensagens flash são passadas via res.locals
        });
    });

    // POST - Processa a solicitação de recuperação (Lógica ajustada)
    router.post("/forgot-password", async (req, res, next) => {
        if (!db) {
            req.flash("error", "Serviço indisponível: Banco de dados não conectado.");
            return res.redirect("/auth/forgot-password");
        }
        const { username } = req.body;
        try {
            // 1. Buscar usuário no MongoDB
            const user = await db.collection("usuarios").findOne({ username: username });

            if (user) {
                // --- Usuário LOCAL encontrado --- 
                if (!user.email) {
                    req.flash("error", "Este usuário local não possui um e-mail cadastrado para recuperação.");
                    return res.redirect("/auth/forgot-password");
                }

                // Buscar configurações SMTP
                const smtpConfig = await getSmtpSettings();
                if (!smtpConfig) {
                    console.warn(`Tentativa de recuperação para ${username}, mas SMTP não configurado.`);
                    req.flash("error", "O serviço de envio de e-mail não está configurado corretamente. Contate o administrador.");
                    return res.redirect("/auth/forgot-password");
                }

                // Gerar token seguro
                const token = crypto.randomBytes(32).toString("hex");
                const tokenExpiry = Date.now() + 3600000; // Token válido por 1 hora

                // Salvar token e expiração no usuário
                await db.collection("usuarios").updateOne(
                    { _id: user._id },
                    { $set: { resetPasswordToken: token, resetPasswordExpires: new Date(tokenExpiry) } }
                );

                // Configurar Nodemailer com dados do DB
                const transporter = nodemailer.createTransport({
                    host: smtpConfig.host,
                    port: smtpConfig.port,
                    secure: smtpConfig.secure,
                    auth: {
                        user: smtpConfig.user,
                        pass: smtpConfig.pass,
                    },
                    // tls: { rejectUnauthorized: false } // Descomentar se necessário
                });

                // Montar e enviar e-mail
                const resetUrl = `http://${req.headers.host}/auth/reset-password/${token}`;
                const mailOptions = {
                    from: `"Central de Segurança" <${smtpConfig.from}>`,
                    to: user.email,
                    subject: "Recuperação de Senha - Central de Segurança",
                    text: `Você está recebendo este e-mail porque você (ou alguém) solicitou a redefinição da senha para sua conta local na Central de Segurança.\n\n` +
                          `Por favor, clique no link a seguir ou cole-o em seu navegador para completar o processo:\n\n` +
                          `${resetUrl}\n\n` +
                          `Se você não solicitou isso, por favor ignore este e-mail e sua senha permanecerá inalterada.\n` +
                          `Este link expirará em 1 hora.\n`,
                    html: `<p>Você está recebendo este e-mail porque você (ou alguém) solicitou a redefinição da senha para sua conta <strong>local</strong> na Central de Segurança.</p>` +
                          `<p>Por favor, clique no link a seguir para completar o processo:</p>` +
                          `<p><a href="${resetUrl}">${resetUrl}</a></p>` +
                          `<p>Se você não solicitou isso, por favor ignore este e-mail e sua senha permanecerá inalterada.</p>` +
                          `<p>Este link expirará em 1 hora.</p>`
                };

                await transporter.sendMail(mailOptions);

                req.flash("info", `Um e-mail foi enviado para ${user.email} com instruções para redefinir a senha da sua conta local.`);
                res.redirect("/auth/forgot-password");

            } else {
                // --- Usuário NÃO encontrado localmente --- 
                // Pode ser um usuário LDAP/AD ou um usuário inexistente.
                req.flash("info", "Usuário não encontrado no banco de dados local. Se você utiliza um usuário de rede (AD/LDAP), entre em contato com o administrador da sua rede para assistência com a senha.");
                return res.redirect("/auth/forgot-password");
            }

        } catch (error) {
            console.error("Erro ao processar esqueceu senha:", error);
            req.flash("error", "Ocorreu um erro ao processar sua solicitação. Tente novamente mais tarde.");
            // Usar next(error) para um tratamento de erro mais robusto se necessário
            res.redirect("/auth/forgot-password");
        }
    });

    // GET - Exibe o formulário para redefinir a senha (Funciona apenas para tokens válidos de usuários locais)
    router.get("/reset-password/:token", async (req, res) => {
        if (!db) {
            req.flash("error", "Serviço indisponível: Banco de dados não conectado.");
            return res.redirect("/auth/login"); // Redireciona para login se DB off
        }
        try {
            const token = req.params.token;
            const user = await db.collection("usuarios").findOne({
                resetPasswordToken: token,
                resetPasswordExpires: { $gt: new Date() }
            });

            if (!user) {
                req.flash("error", "Token de redefinição de senha inválido ou expirado.");
                return res.redirect("/auth/forgot-password");
            }

            res.render("reset-password", {
                title: "Redefinir Senha - Central de Segurança",
                token: token,
                // Passar mensagens flash explicitamente para a view
                message: req.flash("info"), 
                error: req.flash("error") 
            });

        } catch (error) {
            console.error("Erro ao exibir formulário de reset:", error);
            req.flash("error", "Ocorreu um erro ao processar sua solicitação.");
            res.redirect("/auth/forgot-password");
        }
    });

    // POST - Processa a redefinição da senha (Funciona apenas para tokens válidos de usuários locais)
    router.post("/reset-password/:token", async (req, res, next) => {
        if (!db) {
            req.flash("error", "Serviço indisponível: Banco de dados não conectado.");
            return res.redirect("/auth/login");
        }
        try {
            const token = req.params.token;
            const { password, confirmPassword } = req.body;

            if (password !== confirmPassword) {
                req.flash("error", "As senhas não coincidem.");
                return res.redirect(`/auth/reset-password/${token}`);
            }
            if (!password || password.length < 6) { // Exemplo simples de validação
                 req.flash("error", "A senha deve ter pelo menos 6 caracteres.");
                 return res.redirect(`/auth/reset-password/${token}`);
            }

            const user = await db.collection("usuarios").findOne({
                resetPasswordToken: token,
                resetPasswordExpires: { $gt: new Date() }
            });

            if (!user) {
                req.flash("error", "Token de redefinição de senha inválido ou expirado.");
                return res.redirect("/auth/forgot-password");
            }

            const salt = await bcrypt.genSalt(10);
            const hashedPassword = await bcrypt.hash(password, salt);

            await db.collection("usuarios").updateOne(
                { _id: user._id },
                {
                    $set: { password: hashedPassword },
                    $unset: { resetPasswordToken: "", resetPasswordExpires: "" }
                }
            );

            // TODO: Enviar e-mail de confirmação de alteração de senha (usando SMTP config)

            req.flash("success", "Sua senha foi redefinida com sucesso. Você já pode fazer login.");
            res.redirect("/auth/login");

        } catch (error) {
            console.error("Erro ao redefinir senha:", error);
            req.flash("error", "Ocorreu um erro ao tentar redefinir sua senha.");
            res.redirect(`/auth/reset-password/${req.params.token}`);
        }
    });

    return router; // Retorna o router configurado
};

