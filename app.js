const express = require("express");
const path = require("path");
const session = require("express-session");
const MongoStore = require("connect-mongo");
const flash = require("connect-flash");
const passport = require("passport");
const LocalStrategy = require("passport-local").Strategy;
const LdapStrategy = require("passport-ldapauth"); // Importar estratégia LDAP
const bcrypt = require("bcryptjs");
const { MongoClient, ObjectId } = require("mongodb");
const { exec } = require("child_process");
const config = require("./config/config"); // Carrega config já processado
const fs = require("fs");
const fileUpload = require("express-fileupload");

// Importar middlewares de auth
const { isAuthenticated, isAdmin, isAtivo } = require("./middlewares/auth");

// Importar rotas
const indexRouter = require("./routes/index");
const authRouterFactory = require("./routes/auth"); // Factory para injetar DB
const dashboardRouter = require("./routes/dashboard");
const geralRouter = require("./routes/geral");
const vulnerabilidadesRouter = require("./routes/vulnerabilidades");
const relatoriosRouter = require("./routes/relatorios");
const integracoesRouter = require("./routes/integracoes");
const configuracoesRouterFactory = require("./routes/configuracoes"); // Factory para injetar DB
const usuariosRouter = require("./routes/usuarios");
const ansibleRouter = require("./routes/ansible");
const mongodbRouter = require("./routes/mongodb-test");
const criarRotasWorkflow = require("./routes/workflows"); // Nova rota para workflows
const criarRotasGrupos = require("./routes/grupos"); // Nova rota para grupos
const criarRotasIncidentes = require("./routes/incidentes"); // Nova rota para incidentes
const criarRotasAPIIncidentes = require("./routes/api/incidentes"); // API de incidentes
const criarRotasWorkflowsNovo = require("./routes/workflows-novo"); // Nova rota reformulada de workflows
const apiCentralRouter = require("./routes/api-central"); // Rota para Central de APIs
const gestaoVulnerabilidadesRouter = require("./routes/gestao-vulnerabilidades"); // Rota para Gestão de Vulnerabilidades
const criarRotasGestaoVulnerabilidadesNovo = require("./routes/gestao-vulnerabilidades-novo"); // Nova rota simplificada de Gestão de Vulnerabilidades
const mfaRouterFactory = require("./routes/mfa"); // Rota para MFA

// Inicializar Express
const app = express();

// *** LIMPEZA DE CACHE DO REQUIRE() - v3.14.17_FINAL_v3 ***
// Forçar reload de módulos para evitar cache persistente
Object.keys(require.cache).forEach(function(key) {
    if (key.includes('WorkflowController') || key.includes('WorkflowModel')) {
        console.log('[CACHE CLEANUP v3] Removendo cache de:', path.basename(key));
        delete require.cache[key];
    }
});
console.log('[CACHE CLEANUP v6] *** Cache limpo - VERSÃO v3.14.17_FINAL_v6 carregada ***');

// Configurar view engine
app.set("views", path.join(__dirname, "views"));
app.set("view engine", "ejs");

// Middleware para servir arquivos estáticos (ANTES DAS ROTAS)
app.use(express.static(path.join(__dirname, "public")));

// Função para executar o script de inicialização do MongoDB
function runMongoInitScript(dbInstance) {
    // ... (código existente)
     return new Promise((resolve, reject) => {
        console.log("Executando script de inicialização do MongoDB...");
        const initScriptPath = path.join(__dirname, "scripts", "init-mongodb.js");
        const command = `node ${initScriptPath} \"${config.mongodb.uri}\"`; 
        const child = exec(command, (error, stdout, stderr) => {
            if (error) {
                console.error(`Erro ao executar init-mongodb.js: ${error.message}`);
                console.error(`Stderr: ${stderr}`);
                return reject(error);
            }
            console.log(`Resultado init-mongodb.js: ${stdout}`);
            resolve();
        });
        child.stdout.on("data", (data) => { process.stdout.write(data); });
        child.stderr.on("data", (data) => { process.stderr.write(data); });
    });
}

// Função assíncrona para inicializar a aplicação
async function initializeApp() {
    let db;
    let mongoConnected = false;
    try {
        // Tentar conectar ao MongoDB
        try {
            console.log("Tentando conectar ao MongoDB...");
            const client = await MongoClient.connect(config.mongodb.uri, {
                serverSelectionTimeoutMS: 5000, // Timeout reduzido
                 ...config.mongodb.options // Adiciona outras opções do config
            });
            console.log("Conectado ao MongoDB com sucesso.");
            db = client.db();
            mongoConnected = true;

            // Inicializar a referência ao banco de dados no router de usuários
            usuariosRouter.initDb(db);

            // Verificar e executar script de inicialização do DB
            const usersCollection = db.collection("usuarios");
            const userCount = await usersCollection.countDocuments();
            if (userCount === 0) {
                console.log("Coleção 'usuarios' vazia. Executando script de inicialização...");
                try {
                    await runMongoInitScript(db);
                    console.log("Script de inicialização do MongoDB concluído.");
                } catch (initError) {
                    console.error("Falha ao executar o script de inicialização do MongoDB.", initError);
                }
            } else {
                console.log("Banco de dados já inicializado.");
            }
        } catch (mongoError) {
            console.error("Erro ao conectar ao MongoDB:", mongoError.message);
            console.warn("Não foi possível conectar ao MongoDB. Funcionalidades que dependem do DB estarão indisponíveis.");
        }

        // Middleware para parsear JSON e formulários
        app.use(express.json());
        app.use(express.urlencoded({ extended: true }));

        // Middleware para upload de arquivos
        app.use(fileUpload({
            useTempFiles : true,
            tempFileDir : '/tmp/'
        }));

        // Configurar sessão
        const sessionConfig = {
            secret: config.sessionSecret,
            resave: false,
            saveUninitialized: false,
            cookie: { maxAge: 1000 * 60 * 60 * 24 } // 24 horas
        };

        if (mongoConnected) {
            sessionConfig.store = MongoStore.create({
                mongoUrl: config.mongodb.uri,
                ttl: 60 * 60 * 24,
                autoRemove: "native"
            });
        } else {
            console.warn("Sessões serão armazenadas em memória pois o MongoDB não está conectado.");
        }

        app.use(session(sessionConfig));
        app.use(flash());
        app.use(passport.initialize());
        app.use(passport.session());

        // --- Estratégias Passport (Local, LDAP, Combinada) ---
        // ... (código das estratégias como estava antes) ...
        // --- Estratégia Local (MongoDB) --- 
        if (mongoConnected) {
            passport.use("local-mongo", new LocalStrategy(
                { passReqToCallback: true },
                async (req, username, password, done) => {
                    try {
                        const user = await db.collection("usuarios").findOne({ username });
                        if (!user) {
                            return done(null, false, { message: "Usuário não encontrado no banco de dados local." }); 
                        }
                        // Verificar se é usuário local antes de comparar senha
                        if (user.authType !== 'local' && user.authType) { // Se tem authType e não é local
                             return done(null, false, { message: `Usuário '${username}' existe, mas é gerenciado externamente (${user.authType}).` });
                        }
                        // Se não tem authType, assume local (legado) ou é local explicitamente
                        if (!user.password) {
                             console.warn(`Usuário local '${username}' sem hash de senha no banco.`);
                             return done(null, false, { message: "Conta local inválida." });
                        }
                        
                        // === VALIDAÇÕES DE SEGURANÇA ===
                        const { 
                            isPasswordExpired, 
                            isAccountLocked, 
                            daysUntilExpiry,
                            shouldWarnPasswordExpiry,
                            calculateAccountUnlockTime,
                            SECURITY_CONFIG
                        } = require("./utils/password-security");

                        // Verificar se conta está bloqueada
                        if (user.accountLockedUntil && isAccountLocked(user.accountLockedUntil)) {
                            const unlockTime = new Date(user.accountLockedUntil).toLocaleString('pt-BR');
                            
                            // Registrar tentativa de login em conta bloqueada
                            await db.collection("securityLogs").insertOne({
                                userId: user._id,
                                username: user.username,
                                action: "LOGIN_BLOCKED",
                                description: `Tentativa de login em conta bloqueada até ${unlockTime}`,
                                ipAddress: req.ip || req.connection.remoteAddress,
                                userAgent: req.get("user-agent"),
                                timestamp: new Date()
                            });
                            
                            return done(null, false, { 
                                message: `Conta bloqueada devido a múltiplas tentativas de login falhadas. Tente novamente após ${unlockTime}.` 
                            });
                        }

                        // Verificar se senha expirou
                        if (user.passwordExpiresAt && isPasswordExpired(user.passwordExpiresAt)) {
                            req.session.passwordExpiredUserId = user._id;
                            
                            // Registrar tentativa de login com senha expirada
                            await db.collection("securityLogs").insertOne({
                                userId: user._id,
                                username: user.username,
                                action: "PASSWORD_EXPIRED",
                                description: "Tentativa de login com senha expirada",
                                ipAddress: req.ip || req.connection.remoteAddress,
                                userAgent: req.get("user-agent"),
                                timestamp: new Date()
                            });
                            
                            return done(null, false, { 
                                message: "Sua senha expirou. Use 'Esqueci minha senha' para redefini-la." 
                            });
                        }
                        const isMatch = await bcrypt.compare(password, user.password);
                        if (!isMatch) {
                            // === TRATAMENTO DE FALHA DE LOGIN ===
                            const failedAttempts = (user.failedLoginAttempts || 0) + 1;
                            const updateData = { failedLoginAttempts: failedAttempts };

                            // Bloquear conta se atingir o limite
                            if (failedAttempts >= SECURITY_CONFIG.MAX_FAILED_ATTEMPTS) {
                                updateData.accountLockedUntil = calculateAccountUnlockTime();
                                
                                // Registrar log de bloqueio
                                await db.collection("securityLogs").insertOne({
                                    userId: user._id,
                                    username: user.username,
                                    action: "ACCOUNT_LOCKED",
                                    description: `Conta bloqueada após ${failedAttempts} tentativas falhadas`,
                                    ipAddress: req.ip || req.connection.remoteAddress,
                                    userAgent: req.get("user-agent"),
                                    timestamp: new Date()
                                });
                            }

                            await db.collection("usuarios").updateOne(
                                { _id: user._id },
                                { $set: updateData }
                            );

                            // Registrar tentativa falhada
                            await db.collection("securityLogs").insertOne({
                                userId: user._id,
                                username: user.username,
                                action: "LOGIN_FAILED",
                                description: "Senha incorreta",
                                ipAddress: req.ip || req.connection.remoteAddress,
                                userAgent: req.get("user-agent"),
                                timestamp: new Date()
                            });
                            
                            return done(null, false, { message: "Senha incorreta para usuário local." });
                        }
                        
                        // === VERIFICAÇÃO MFA ===
                        // Verificar se MFA está habilitado
                        if (user.mfaEnabled && user.mfaSecret) {
                            // Armazenar ID do usuário na sessão para verificação MFA
                            req.session.pendingMfaUserId = user._id;
                            return done(null, false, { 
                                message: "MFA_REQUIRED",
                                requiresMFA: true 
                            });
                        }

                        // Adicionar aviso de expiração próxima
                        if (user.passwordExpiresAt && shouldWarnPasswordExpiry(user.passwordExpiresAt)) {
                            const days = daysUntilExpiry(user.passwordExpiresAt);
                            req.flash('warning', `Sua senha expirará em ${days} dia(s). Altere sua senha em breve.`);
                        }
                        // Resetar tentativas falhadas e registrar login bem-sucedido
                        await db.collection("usuarios").updateOne(
                            { _id: user._id },
                            { 
                                $set: { 
                                    ultimoAcesso: new Date(),
                                    failedLoginAttempts: 0,
                                    accountLockedUntil: null
                                } 
                            }
                        );

                        // Registrar log de sucesso
                        await db.collection("securityLogs").insertOne({
                            userId: user._id,
                            username: user.username,
                            action: "LOGIN_SUCCESS",
                            description: "Login realizado com sucesso",
                            ipAddress: req.ip || req.connection.remoteAddress,
                            userAgent: req.get("user-agent"),
                            timestamp: new Date()
                        });
                        // Busca novamente para garantir que 'ativo' e 'role' estão atualizados na sessão
                        const updatedUser = await db.collection("usuarios").findOne({ _id: user._id });
                        return done(null, updatedUser); // Retorna usuário atualizado
                    } catch (error) {
                        console.error("Erro na estratégia local-mongo:", error);
                        return done(error);
                    }
                }
            ));
        } else {
             console.warn("Estratégia local-mongo desabilitada pois o MongoDB não está conectado.");
        }

        // --- Estratégia LDAP --- 
        if (config.ldap && config.ldap.enabled && config.ldap.url) {
            const ldapOptions = {
                server: {
                    url: config.ldap.url,
                    bindDN: config.ldap.bindDN,
                    bindCredentials: config.ldap.bindPassword,
                    searchBase: config.ldap.baseDN,
                    searchFilter: config.ldap.searchFilter,
                    searchAttributes: config.ldap.searchAttributes
                },
            };
            
            if (config.ldap.tlsEnabled) {
                ldapOptions.server.tlsOptions = { rejectUnauthorized: config.ldap.tlsRejectUnauthorized };
                if (config.ldap.tlsCaCertPath && fs.existsSync(config.ldap.tlsCaCertPath)) {
                    try {
                        ldapOptions.server.tlsOptions.ca = [fs.readFileSync(config.ldap.tlsCaCertPath)];
                        console.log(`[INFO] Certificado CA LDAP carregado de: ${config.ldap.tlsCaCertPath}`);
                    } catch (caError) {
                        console.error(`[ERRO] Falha ao ler certificado CA LDAP de ${config.ldap.tlsCaCertPath}:`, caError);
                    }
                } else if (config.ldap.tlsCaCertPath) {
                     console.warn(`[AVISO] Caminho do certificado CA LDAP especificado (${config.ldap.tlsCaCertPath}) mas não encontrado.`);
                }
                console.log(`[INFO] LDAP TLS Habilitado (rejectUnauthorized: ${ldapOptions.server.tlsOptions.rejectUnauthorized}).`);
            }

            passport.use("ldap", new LdapStrategy(ldapOptions, async (ldapProfile, done) => {
                const username = ldapProfile.sAMAccountName || ldapProfile.uid || ldapProfile.cn || ldapProfile.dn;
                console.log(`Usuário '${username}' autenticado via LDAP.`);
                
                // Objeto base do usuário vindo do LDAP
                let appUser = {
                    username: username,
                    nome: ldapProfile.displayName || ldapProfile.cn || username,
                    email: ldapProfile.mail,
                    authType: 'ldap',
                    role: 'user', // Role padrão para LDAP
                    ativo: true // Assume ativo por padrão no LDAP, pode ser ajustado por admin depois
                };

                // Tentar criar/atualizar usuário no MongoDB se conectado
                if (mongoConnected && db) {
                    try {
                        const updateResult = await db.collection("usuarios").updateOne(
                            { username: appUser.username }, // Filtro pelo username
                            { 
                                $set: { 
                                    nome: appUser.nome, 
                                    email: appUser.email, 
                                    authType: 'ldap', 
                                    ultimoAcesso: new Date() 
                                    // NÃO atualiza 'role' ou 'ativo' aqui, deixa o admin controlar isso no Mongo
                                }, 
                                $setOnInsert: { // Campos a serem definidos apenas na criação
                                    username: appUser.username,
                                    role: appUser.role, // Define role padrão na criação
                                    ativo: appUser.ativo, // Define ativo padrão na criação
                                    createdAt: new Date() 
                                },
                                $unset: { password: "" } // Garante que não haja senha local
                            },
                            { upsert: true } // Cria se não existir
                        );
                        
                        // Buscar o usuário do MongoDB para obter _id, role e status ATUALIZADOS
                        const mongoUser = await db.collection("usuarios").findOne({ username: appUser.username });
                        if (mongoUser) {
                            // Usa os dados do MongoDB (role, ativo, _id) como fonte da verdade para a sessão
                            appUser = { ...appUser, ...mongoUser }; 
                        } else {
                             console.warn(`Não foi possível encontrar o usuário ${username} no MongoDB após upsert.`);
                        }

                    } catch (dbError) {
                        console.error(`Erro ao fazer upsert do usuário LDAP '${username}' no MongoDB:`, dbError);
                    }
                }

                return done(null, appUser); // Passa o objeto appUser (com dados do Mongo se possível) para a sessão
            }));
            console.log(`[INFO] Estratégia LDAP configurada para ${config.ldap.url} com filtro '${config.ldap.searchFilter}'.`);
        } else {
            console.log("[INFO] Estratégia LDAP não configurada ou desabilitada.");
        }

        // --- Estratégia Combinada (Fallback) --- 
        passport.use('local', new LocalStrategy(
            { passReqToCallback: true },
            async (req, username, password, done) => {
                // 1. Tentar autenticação local (MongoDB) primeiro, se conectado
                if (mongoConnected) {
                    passport.authenticate('local-mongo', { failureFlash: false, session: false }, (err, user, info) => {
                        if (err) { return done(err); }
                        if (user) { 
                            return done(null, user); // Sucesso local
                        }
                        // Falha local -> Tentar LDAP se habilitado
                        if (config.ldap && config.ldap.enabled) {
                            console.log(`Usuário '${username}' não autenticado localmente, tentando LDAP...`);
                            passport.authenticate('ldap', { failureFlash: false, session: false }, (ldapErr, ldapUser, ldapInfo) => {
                                if (ldapErr) { 
                                    console.error("Erro na autenticação LDAP:", ldapErr);
                                    let errMsg = "Erro durante a autenticação LDAP.";
                                    if (ldapErr.message && ldapErr.message.includes("connect ECONNREFUSED")) {
                                        errMsg = "Não foi possível conectar ao servidor LDAP.";
                                    } else if (ldapErr.message && (ldapErr.message.includes("Invalid Credentials") || ldapErr.message.includes("invalid password"))) {
                                        errMsg = "Credenciais LDAP inválidas.";
                                    } else if (ldapErr.message) {
                                        errMsg = `Erro LDAP: ${ldapErr.message}`;
                                    }
                                    req.flash('error', errMsg);
                                    return done(null, false);
                                }
                                if (!ldapUser) {
                                    const mongoMsg = info ? info.message : "";
                                    const ldapMsg = ldapInfo ? ldapInfo.message : "";
                                    let finalMessage = "Usuário ou senha inválidos.";
                                    if (mongoMsg.includes("não encontrado") && (ldapMsg.includes("Invalid Credentials") || ldapMsg.includes("No such object"))) {
                                        finalMessage = "Usuário não encontrado ou senha inválida.";
                                    } else if (mongoMsg.includes("Senha incorreta") && ldapMsg.includes("Invalid Credentials")) {
                                         finalMessage = "Senha incorreta.";
                                    }
                                    req.flash('error', finalMessage);
                                    return done(null, false);
                                }
                                return done(null, ldapUser); // Sucesso no LDAP
                            })(req, username, password, done);
                        } else {
                            // Falha local e LDAP desabilitado
                            req.flash('error', info ? info.message : 'Usuário ou senha inválidos.');
                            return done(null, false);
                        }
                    })(req, username, password, done);
                } else if (config.ldap && config.ldap.enabled) {
                    // MongoDB não conectado, tentar apenas LDAP
                    console.log("MongoDB não conectado, tentando apenas LDAP...");
                     passport.authenticate('ldap', { failureFlash: false, session: false }, (ldapErr, ldapUser, ldapInfo) => {
                        if (ldapErr) { 
                             console.error("Erro na autenticação LDAP (Mongo offline):", ldapErr);
                             let errMsg = "Erro durante a autenticação LDAP.";
                             if (ldapErr.message && ldapErr.message.includes("connect ECONNREFUSED")) {
                                 errMsg = "Não foi possível conectar ao servidor LDAP.";
                             } else if (ldapErr.message && (ldapErr.message.includes("Invalid Credentials") || ldapErr.message.includes("invalid password"))) {
                                 errMsg = "Credenciais LDAP inválidas.";
                             } else if (ldapErr.message) {
                                 errMsg = `Erro LDAP: ${ldapErr.message}`;
                             }
                             req.flash('error', errMsg);
                             return done(null, false);
                        }
                        if (!ldapUser) {
                            req.flash('error', ldapInfo ? ldapInfo.message : 'Usuário ou senha LDAP inválidos.');
                            return done(null, false);
                        }
                        return done(null, ldapUser); // Sucesso LDAP
                    })(req, username, password, done);
                } else {
                    // MongoDB não conectado e LDAP desabilitado
                    console.error("Autenticação impossível: MongoDB não conectado e LDAP desabilitado.");
                    req.flash('error', 'Serviço de autenticação indisponível.');
                    return done(null, false);
                }
            }
        ));

        // Serialização e Desserialização do Usuário
        passport.serializeUser((user, done) => {
            // Usar _id do MongoDB se disponível, senão username (para LDAP sem upsert bem-sucedido)
            const id = user._id ? user._id.toString() : user.username;
            done(null, id);
        });

        passport.deserializeUser(async (id, done) => {
            try {
                let user = null;
                // Tentar buscar por ObjectId primeiro (usuários do MongoDB)
                if (mongoConnected && ObjectId.isValid(id)) {
                    user = await db.collection("usuarios").findOne({ _id: new ObjectId(id) });
                }
                // Se não encontrou por ID ou não é um ObjectId válido (pode ser username LDAP)
                // Ou se Mongo não está conectado mas LDAP está
                if (!user && mongoConnected) { 
                    // Tentar buscar por username (caso de LDAP onde _id não foi pego)
                    user = await db.collection("usuarios").findOne({ username: id });
                }
                
                // Se ainda não achou e LDAP está habilitado, talvez seja um usuário LDAP não persistido?
                // Esta situação é menos ideal, pois não teremos status 'ativo' ou 'role' do DB.
                // Por segurança, vamos retornar erro se não acharmos no DB.
                if (!user) {
                    console.warn(`Usuário não encontrado para desserialização (ID/Username: ${id}).`);
                    return done(null, false, { message: "Sessão inválida ou usuário removido." });
                }
                done(null, user); // Retorna o usuário encontrado no DB
            } catch (error) {
                console.error("Erro na desserialização:", error);
                done(error);
            }
        });

        // Middleware para expor usuário e mensagens flash para todas as views
        app.use((req, res, next) => {
            res.locals.user = req.user || null;
            res.locals.success = req.flash("success");
            res.locals.error = req.flash("error");
            res.locals.warning = req.flash("warning");
            res.locals.info = req.flash("info");
            next();
        });

        // --- Definição das Rotas --- 
        
        // Rotas públicas (não requerem login)
        app.use("/", indexRouter);
        app.use("/auth", authRouterFactory(db)); // Passa a instância do DB

        // Rota para conta inativa (requer login, mas não isAtivo)
        app.get("/conta-inativa", isAuthenticated, (req, res) => {
            // Se o usuário estiver ativo, redireciona para o dashboard
            if (req.user && req.user.ativo) {
                return res.redirect("/dashboard");
            }
            res.render("conta-inativa", { title: "Conta Inativa" });
        });

        // Rotas que requerem login E que o usuário esteja ATIVO
        app.use("/dashboard", isAuthenticated, isAtivo, dashboardRouter);
        app.use("/geral", isAuthenticated, isAtivo, geralRouter); // Assumindo que requer usuário ativo
        app.use("/vulnerabilidades", isAuthenticated, isAtivo, vulnerabilidadesRouter); // isAtivo para ver, isAdmin para editar notas (verificar dentro da rota)
        
        // Rota principal do workflow
        app.use("/workflow", isAuthenticated, isAtivo, require("./routes/workflow-main"));
        
        // Rotas da API para workflows e grupos
        app.use("/api/workflows", criarRotasWorkflow(db));
        app.use("/api/workflow", criarRotasWorkflow(db)); // Alias para compatibilidade
        app.use("/api/grupos", criarRotasGrupos(db));
        app.use("/api/usuarios", require("./routes/api/usuarios")(db));
        
        // Rotas de incidentes de segurança
        app.use("/incidentes", isAuthenticated, isAtivo, criarRotasIncidentes(db));
        app.use("/api/incidentes", isAuthenticated, isAtivo, criarRotasAPIIncidentes(db));
        
        // Rotas de workflows reformuladas
        app.use("/workflows", criarRotasWorkflowsNovo(db));
        
        // Rota para Central de APIs
        app.use("/api-central", apiCentralRouter);
        
        // Injetar DB no app.locals para rotas que precisam
        app.locals.db = db;
        
        // Rota para Gestão de Vulnerabilidades
        app.use("/gestao-vulnerabilidades", isAuthenticated, isAtivo, gestaoVulnerabilidadesRouter);
        
        // Nova rota simplificada de Gestão de Vulnerabilidades
        app.use("/gestao-vulnerabilidades-novo", isAuthenticated, isAtivo, criarRotasGestaoVulnerabilidadesNovo(db));
        
        // Rotas da API para customização
        const customizacaoRoutes = require("./routes/api/customizacao");
        customizacaoRoutes.initController(db);
        app.use("/api/customizacao", customizacaoRoutes.router);
        
        // Rotas que requerem login, status ATIVO e permissão de ADMIN
        app.use("/relatorios", isAuthenticated, isAdmin, relatoriosRouter); // isAdmin já checa isAtivo
        app.use("/integracoes", isAuthenticated, isAdmin, integracoesRouter);
        app.use("/configuracoes", isAuthenticated, isAdmin, configuracoesRouterFactory(db)); // Passa DB
        app.use("/usuarios", isAuthenticated, isAdmin, usuariosRouter); // usuariosRouter já tem use(isAdmin) internamente
        app.use("/mfa", mfaRouterFactory(db)); // Rota para MFA
        app.use("/ansible", isAuthenticated, isAdmin, ansibleRouter);
        app.use("/mongodb-test", isAuthenticated, isAdmin, mongodbRouter);

        // Tratamento de erro 404
        app.use((req, res, next) => {
            res.status(404).render("404", { title: "Página Não Encontrada" });
        });

        // Tratamento de erro genérico
        app.use((err, req, res, next) => {
            console.error("Erro não tratado:", err);
            res.status(err.status || 500);
            res.render("error", {
                title: "Erro", // Adiciona um título padrão
                activePage: "", // Adiciona activePage padrão para evitar erro no sidebar
                message: err.message,
                error: process.env.NODE_ENV === "development" ? err : {}
            });
        });

        // Iniciar servidor
        const PORT = config.port || 3000;
        app.listen(PORT, () => {
            console.log(`Servidor iniciado na porta ${PORT}`);
            console.log(`Acesse em http://localhost:${PORT}`);
            if (config.ldap.enabled) {
                console.log(`[INFO] Autenticação LDAP habilitada para ${config.ldap.url}`);
            }
        });

    } catch (error) {
        console.error("Erro fatal durante a inicialização:", error);
        process.exit(1);
    }
}

// Executar inicialização
initializeApp();

