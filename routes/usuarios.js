const express = require("express");
const router = express.Router();
const { ObjectId } = require("mongodb");
const bcrypt = require("bcryptjs");
// Importar todos os middlewares necessários
const { isAuthenticated, isAdmin, isAtivo } = require("../middlewares/auth");

let db;

// Inicializar referência ao banco de dados
function initDb(database) {
    db = database;
}

// Aplicar isAdmin a TODAS as rotas de /usuarios
// isAdmin já implica isAuthenticated e verifica se o admin está ativo
router.use(isAdmin);

// Rota para listar usuários (GET /)
// Middleware isAdmin já aplicado
router.get("/", async (req, res) => {
    try {
        if (!db) {
            return res.render("usuarios", {
                title: "Usuários - Central de Segurança",
                activePage: "usuarios",
                usuarios: [],
                erro: "Banco de dados não inicializado."
            });
        }
        
        const usuarios = await db.collection("usuarios").find({}).toArray();
        
        const usuariosFormatados = usuarios.map(usuario => {
            const { password, ...usuarioSemSenha } = usuario;
            return {
                ...usuarioSemSenha,
                id: usuario._id.toString()
            };
        });
        
        res.render("usuarios", {
            title: "Usuários - Central de Segurança",
            activePage: "usuarios",
            usuarios: usuariosFormatados,
            erro: null,
            success: req.flash("success")
        });
    } catch (error) {
        console.error("Erro ao buscar usuários:", error);
        res.render("usuarios", {
            title: "Usuários - Central de Segurança",
            activePage: "usuarios",
            usuarios: [],
            erro: `Erro ao buscar usuários: ${error.message}`,
            success: null
        });
    }
});

// Rota para exibir formulário de novo usuário (GET /novo)
// Middleware isAdmin já aplicado
router.get("/novo", (req, res) => {
    res.render("usuario-form", {
        title: "Novo Usuário - Central de Segurança",
        activePage: "usuarios",
        usuario: {},
        erro: null,
        modo: "novo",
        success: null
    });
});

// Rota para criar novo usuário (POST /novo)
// Middleware isAdmin já aplicado
router.post("/novo", async (req, res) => {
    try {
        if (!db) {
            return res.render("usuario-form", {
                title: "Novo Usuário - Central de Segurança",
                activePage: "usuarios",
                usuario: req.body,
                erro: "Banco de dados não inicializado.",
                modo: "novo"
            });
        }
        
        const usuarioExistente = await db.collection("usuarios").findOne({ username: req.body.username });
        if (usuarioExistente) {
            return res.render("usuario-form", {
                title: "Novo Usuário - Central de Segurança",
                activePage: "usuarios",
                usuario: req.body,
                erro: "Nome de usuário já existe.",
                modo: "novo"
            });
        }
        
        // Criar novo usuário local (LDAP é criado no login)
        const novoUsuario = {
            username: req.body.username,
            nome: req.body.nome,
            email: req.body.email,
            cargo: req.body.cargo || "",
            departamento: req.body.departamento || "",
            password: await bcrypt.hash(req.body.password, 10),
            ativo: req.body.ativo === "true",
            // Definir role com base no checkbox admin
            role: req.body.admin === "true" ? "admin" : "user", 
            authType: "local", // Usuários criados aqui são sempre locais
            createdAt: new Date(),
            ultimoAcesso: null
        };
        
        await db.collection("usuarios").insertOne(novoUsuario);
        
        req.flash("success", "Usuário local criado com sucesso!");
        res.redirect("/usuarios");
    } catch (error) {
        console.error("Erro ao criar usuário:", error);
        res.render("usuario-form", {
            title: "Novo Usuário - Central de Segurança",
            activePage: "usuarios",
            usuario: req.body,
            erro: `Erro ao criar usuário: ${error.message}`,
            modo: "novo"
        });
    }
});

// Rota para exibir formulário de edição de usuário (GET /:id/editar)
// Middleware isAdmin já aplicado
router.get("/:id/editar", async (req, res) => {
    try {
        if (!db) {
             req.flash("error", "Banco de dados não inicializado.");
             return res.redirect("/usuarios");
        }
        
        if (!ObjectId.isValid(req.params.id)) {
             req.flash("error", "ID de usuário inválido.");
             return res.redirect("/usuarios");
        }
        
        const usuario = await db.collection("usuarios").findOne({ _id: new ObjectId(req.params.id) });
        
        if (!usuario) {
             req.flash("error", "Usuário não encontrado.");
             return res.redirect("/usuarios");
        }
        
        const { password, ...usuarioSemSenha } = usuario;
        usuarioSemSenha.id = usuario._id.toString();
        
        res.render("usuario-form", {
            title: "Editar Usuário - Central de Segurança",
            activePage: "usuarios",
            usuario: usuarioSemSenha,
            erro: null,
            modo: "editar"
        });
    } catch (error) {
        console.error("Erro ao buscar usuário para edição:", error);
        req.flash("error", `Erro ao buscar usuário: ${error.message}`);
        res.redirect("/usuarios");
    }
});

// Rota para atualizar usuário (POST /:id/editar)
// Middleware isAdmin já aplicado
router.post("/:id/editar", async (req, res) => {
    const usuarioId = req.params.id;
    const formUsuario = { ...req.body, id: usuarioId }; // Para re-renderizar em caso de erro

    try {
        if (!db) {
            req.flash("error", "Banco de dados não inicializado.");
            return res.redirect("/usuarios");
        }
        
        if (!ObjectId.isValid(usuarioId)) {
             req.flash("error", "ID de usuário inválido.");
             return res.redirect("/usuarios");
        }
        
        const usuarioExistente = await db.collection("usuarios").findOne({ _id: new ObjectId(usuarioId) });
        
        if (!usuarioExistente) {
             req.flash("error", "Usuário não encontrado.");
             return res.redirect("/usuarios");
        }

        // Impedir que admin edite a si mesmo para se tornar não-admin ou inativo
        let novoAtivoStatus = req.body.ativo === "true";
        let novoRoleStatus = req.body.admin === "true" ? "admin" : "user";

        if (usuarioExistente._id.toString() === req.user._id.toString()) {
            // Verifica tentativa de desativar a própria conta
            if (req.body.ativo !== 'true') {
                 req.flash("error", "Você não pode desativar sua própria conta.");
                 // Mantém o status ativo original ao invés de redirecionar
                 novoAtivoStatus = true; 
                 // return res.redirect(`/usuarios/${usuarioId}/editar`); // Opção anterior: redirecionar
            }
            // Verifica tentativa de remover o próprio status de admin
            if (usuarioExistente.role === 'admin' && req.body.admin !== 'true') {
                 req.flash("error", "Você não pode remover seu próprio status de administrador.");
                 // Mantém o role admin original ao invés de redirecionar
                 novoRoleStatus = 'admin'; 
                 // return res.redirect(`/usuarios/${usuarioId}/editar`); // Opção anterior: redirecionar
            }
        }
        
        // Preparar objeto de atualização - Apenas admins podem mudar 'ativo' e 'role'
        const atualizacao = {
            nome: req.body.nome,
            email: req.body.email,
            cargo: req.body.cargo || "",
            departamento: req.body.departamento || "",
            ativo: novoAtivoStatus, // Usa o status determinado pela lógica acima
            role: novoRoleStatus,   // Usa o role determinado pela lógica acima
            updatedAt: new Date()
        };
        
        // Atualizar senha SOMENTE se:
        // 1. Uma nova senha foi fornecida
        // 2. O usuário sendo editado é LOCAL (não LDAP)
        if (req.body.password && req.body.password.trim() !== "" && usuarioExistente.authType === "local") {
            atualizacao.password = await bcrypt.hash(req.body.password, 10);
        } else if (req.body.password && req.body.password.trim() !== "" && usuarioExistente.authType === "ldap") {
            // Ignorar tentativa de mudar senha LDAP e avisar
            req.flash("warning", "A senha de usuários LDAP não pode ser alterada aqui.");
        }
        
        await db.collection("usuarios").updateOne(
            { _id: new ObjectId(usuarioId) },
            { $set: atualizacao }
        );
        
        req.flash("success", "Usuário atualizado com sucesso!");
        res.redirect("/usuarios");
    } catch (error) {
        console.error("Erro ao atualizar usuário:", error);
        // Re-renderizar o formulário com erro
         res.render("usuario-form", {
            title: "Editar Usuário - Central de Segurança",
            activePage: "usuarios",
            usuario: formUsuario, // Usa os dados do form + id
            erro: `Erro ao atualizar usuário: ${error.message}`,
            modo: "editar"
        });
    }
});

// Rota para excluir usuário (POST /:id/excluir)
// Middleware isAdmin já aplicado
router.post("/:id/excluir", async (req, res) => {
    try {
        if (!db) {
            req.flash("error", "Banco de dados não inicializado.");
            return res.redirect("/usuarios");
        }
        
        if (!ObjectId.isValid(req.params.id)) {
            req.flash("error", "ID de usuário inválido.");
            return res.redirect("/usuarios");
        }

        // Impedir que admin exclua a si mesmo
        if (req.params.id === req.user._id.toString()) {
             req.flash("error", "Você não pode excluir sua própria conta.");
             return res.redirect("/usuarios");
        }
        
        const resultado = await db.collection("usuarios").deleteOne({ _id: new ObjectId(req.params.id) });
        
        if (resultado.deletedCount === 0) {
            req.flash("error", "Usuário não encontrado.");
            return res.redirect("/usuarios");
        }
        
        req.flash("success", "Usuário excluído com sucesso!");
        res.redirect("/usuarios");
    } catch (error) {
        console.error("Erro ao excluir usuário:", error);
        req.flash("error", `Erro ao excluir usuário: ${error.message}`);
        res.redirect("/usuarios");
    }
});

module.exports = router;
module.exports.initDb = initDb;

