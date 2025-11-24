/**
 * Rotas para Multi-Factor Authentication (MFA)
 */
const express = require("express");
const router = express.Router();
const { isAuthenticated } = require("../middlewares/auth");
const { generateMFASecret, generateMFAQRCode, verifyMFAToken } = require("../utils/mfa-utils");

// Função factory para injetar o DB
module.exports = function(db) {

    // GET - Página de configuração do MFA
    router.get("/setup", isAuthenticated, async (req, res) => {
        if (!db) {
            req.flash("error", "Serviço indisponível: Banco de dados não conectado.");
            return res.redirect("/dashboard");
        }

        try {
            const user = await db.collection("usuarios").findOne({ _id: req.user._id });
            
            if (user.mfaEnabled) {
                req.flash("info", "MFA já está ativado para sua conta.");
                return res.redirect("/profile");
            }

            // Gerar novo secret
            const { secret, otpauthUrl } = generateMFASecret(user.username);
            const qrCode = await generateMFAQRCode(otpauthUrl);

            // Armazenar secret temporário na sessão (não no banco ainda)
            req.session.tempMfaSecret = secret;

            res.render("mfa-setup", {
                title: "Configurar MFA - Central de Segurança",
                activePage: "profile",
                qrCode,
                secret,
                user: req.user
            });

        } catch (error) {
            console.error("Erro ao configurar MFA:", error);
            req.flash("error", "Erro ao configurar MFA. Tente novamente.");
            res.redirect("/profile");
        }
    });

    // POST - Verificar e ativar MFA
    router.post("/setup/verify", isAuthenticated, async (req, res) => {
        if (!db) {
            req.flash("error", "Serviço indisponível: Banco de dados não conectado.");
            return res.redirect("/dashboard");
        }

        const { token } = req.body;
        const tempSecret = req.session.tempMfaSecret;

        if (!tempSecret) {
            req.flash("error", "Sessão expirada. Inicie o processo novamente.");
            return res.redirect("/mfa/setup");
        }

        try {
            // Verificar token
            const isValid = verifyMFAToken(token, tempSecret);

            if (!isValid) {
                req.flash("error", "Código inválido. Verifique e tente novamente.");
                return res.redirect("/mfa/setup");
            }

            // Salvar secret no banco e ativar MFA
            await db.collection("usuarios").updateOne(
                { _id: req.user._id },
                { 
                    $set: { 
                        mfaSecret: tempSecret,
                        mfaEnabled: true,
                        mfaEnabledAt: new Date()
                    } 
                }
            );

            // Limpar secret temporário da sessão
            delete req.session.tempMfaSecret;

            // Registrar log de segurança
            await db.collection("securityLogs").insertOne({
                userId: req.user._id,
                username: req.user.username,
                action: "MFA_ENABLED",
                description: "MFA ativado com sucesso",
                ipAddress: req.ip,
                userAgent: req.get("user-agent"),
                timestamp: new Date()
            });

            req.flash("success", "MFA ativado com sucesso! Use seu aplicativo autenticador para fazer login.");
            res.redirect("/profile");

        } catch (error) {
            console.error("Erro ao verificar MFA:", error);
            req.flash("error", "Erro ao ativar MFA. Tente novamente.");
            res.redirect("/mfa/setup");
        }
    });

    // POST - Desativar MFA
    router.post("/disable", isAuthenticated, async (req, res) => {
        if (!db) {
            req.flash("error", "Serviço indisponível: Banco de dados não conectado.");
            return res.redirect("/dashboard");
        }

        const { password } = req.body;

        if (!password) {
            req.flash("error", "Senha é obrigatória para desativar o MFA.");
            return res.redirect("/profile");
        }

        try {
            const user = await db.collection("usuarios").findOne({ _id: req.user._id });

            if (!user.mfaEnabled) {
                req.flash("info", "MFA já está desativado.");
                return res.redirect("/profile");
            }

            // Verificar senha (apenas para usuários locais)
            if (user.authType === 'local' || !user.authType) {
                const bcrypt = require("bcryptjs");
                const isMatch = await bcrypt.compare(password, user.password);

                if (!isMatch) {
                    req.flash("error", "Senha incorreta.");
                    return res.redirect("/profile");
                }
            }

            // Desativar MFA
            await db.collection("usuarios").updateOne(
                { _id: req.user._id },
                { 
                    $set: { 
                        mfaEnabled: false,
                        mfaDisabledAt: new Date()
                    },
                    $unset: { mfaSecret: "" }
                }
            );

            // Registrar log de segurança
            await db.collection("securityLogs").insertOne({
                userId: req.user._id,
                username: req.user.username,
                action: "MFA_DISABLED",
                description: "MFA desativado",
                ipAddress: req.ip,
                userAgent: req.get("user-agent"),
                timestamp: new Date()
            });

            req.flash("success", "MFA desativado com sucesso.");
            res.redirect("/profile");

        } catch (error) {
            console.error("Erro ao desativar MFA:", error);
            req.flash("error", "Erro ao desativar MFA. Tente novamente.");
            res.redirect("/profile");
        }
    });

    // GET - Página de verificação MFA no login
    router.get("/verify", (req, res) => {
        if (!req.session.pendingMfaUserId) {
            return res.redirect("/auth/login");
        }

        res.render("mfa-verify", {
            title: "Verificação MFA - Central de Segurança",
            activePage: ""
        });
    });

    // POST - Verificar código MFA no login
    router.post("/verify", async (req, res) => {
        if (!db) {
            req.flash("error", "Serviço indisponível: Banco de dados não conectado.");
            return res.redirect("/auth/login");
        }

        const { token } = req.body;
        const userId = req.session.pendingMfaUserId;

        if (!userId) {
            req.flash("error", "Sessão expirada. Faça login novamente.");
            return res.redirect("/auth/login");
        }

        try {
            const user = await db.collection("usuarios").findOne({ _id: userId });

            if (!user || !user.mfaEnabled) {
                req.flash("error", "Configuração de MFA inválida.");
                return res.redirect("/auth/login");
            }

            // Verificar token
            const isValid = verifyMFAToken(token, user.mfaSecret);

            if (!isValid) {
                // Incrementar tentativas falhadas
                await db.collection("usuarios").updateOne(
                    { _id: user._id },
                    { $inc: { failedLoginAttempts: 1 } }
                );

                // Registrar log de segurança
                await db.collection("securityLogs").insertOne({
                    userId: user._id,
                    username: user.username,
                    action: "MFA_FAILED",
                    description: "Código MFA inválido",
                    ipAddress: req.ip,
                    userAgent: req.get("user-agent"),
                    timestamp: new Date()
                });

                req.flash("error", "Código inválido. Verifique e tente novamente.");
                return res.redirect("/mfa/verify");
            }

            // MFA válido - fazer login
            req.login(user, (err) => {
                if (err) {
                    console.error("Erro ao fazer login após MFA:", err);
                    req.flash("error", "Erro ao processar login.");
                    return res.redirect("/auth/login");
                }

                // Limpar sessão temporária
                delete req.session.pendingMfaUserId;

                // Atualizar último acesso e resetar tentativas falhadas
                db.collection("usuarios").updateOne(
                    { _id: user._id },
                    { 
                        $set: { 
                            ultimoAcesso: new Date(),
                            failedLoginAttempts: 0
                        } 
                    }
                );

                // Registrar log de segurança
                db.collection("securityLogs").insertOne({
                    userId: user._id,
                    username: user.username,
                    action: "LOGIN_SUCCESS_MFA",
                    description: "Login com MFA realizado com sucesso",
                    ipAddress: req.ip,
                    userAgent: req.get("user-agent"),
                    timestamp: new Date()
                });

                req.flash("success", "Login realizado com sucesso!");
                res.redirect("/dashboard");
            });

        } catch (error) {
            console.error("Erro ao verificar MFA no login:", error);
            req.flash("error", "Erro ao verificar código. Tente novamente.");
            res.redirect("/mfa/verify");
        }
    });

    return router;
};
