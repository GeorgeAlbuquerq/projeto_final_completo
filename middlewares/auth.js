/**
 * Middleware de autenticação e autorização
 */

/**
 * Verifica se o usuário está autenticado.
 * Se não estiver, redireciona para a página de login com uma mensagem de erro.
 */
function isAuthenticated(req, res, next) {
    if (req.isAuthenticated()) {
        return next();
    }
    req.flash("error", "Você precisa estar logado para acessar esta página.");
    res.redirect("/auth/login");
}

/**
 * Verifica se o usuário autenticado está ATIVO.
 * Se estiver inativo, redireciona para uma página de status ou dashboard com mensagem.
 * Deve ser usado APÓS isAuthenticated.
 */
function isAtivo(req, res, next) {
    // Assume que isAuthenticated já foi chamado
    if (req.user && req.user.ativo) {
        return next(); // Usuário está ativo, continua
    }
    
    // Se chegou aqui, ou não tem req.user (erro anterior) ou user.ativo é false/undefined
    // Para usuários inativos, redireciona para uma página específica ou dashboard com mensagem
    // Evita que acessem funcionalidades além do login.
    req.flash("warning", "Sua conta está inativa. Entre em contato com o administrador para reativação.");
    // Poderia redirecionar para uma página /status ou simplesmente para o login/dashboard
    // Redirecionar para o dashboard pode ser confuso se ele não puder ver nada lá.
    // Talvez redirecionar para /auth/login seja mais seguro, forçando logout ou exibindo a mensagem lá.
    // Ou criar uma view específica /conta-inativa
    // Por simplicidade, vamos redirecionar para o dashboard, mas as views lá precisarão tratar isso.
    // Ou melhor: redirecionar para uma rota que apenas exibe a mensagem e permite logout.
    // Vamos criar uma rota simples para isso.
    if (req.path !== 
"/auth/logout" && req.path !== "/conta-inativa") { // Evita loop de redirecionamento
         return res.redirect("/conta-inativa");
    }
    // Se já está na página de inativo ou logout, permite continuar (para exibir a página/processar logout)
    next(); 
}

/**
 * Verifica se o usuário autenticado tem permissão de ADMINISTRADOR.
 * A role 'admin' é verificada no objeto req.user.
 * Deve ser usado APÓS isAuthenticated.
 */
function isAdmin(req, res, next) {
    // Assume que isAuthenticated já foi chamado
    // Verifica se tem usuário e se a role é 'admin'
    // A role 'admin' geralmente virá de usuários locais (MongoDB) ou mapeamento LDAP
    if (req.user && req.user.role === "admin") {
        // Verifica também se está ativo, pois admin inativo não deve ter poderes
        if (req.user.ativo) {
             return next(); // É admin e está ativo
        }
    }
    
    // Se não for admin ou estiver inativo, redireciona para o dashboard com mensagem de erro
    req.flash("error", "Acesso negado. Você não tem permissão de administrador ou sua conta está inativa.");
    res.redirect("/dashboard"); // Redireciona para uma página segura e comum
}


module.exports = {
    isAuthenticated,
    isAtivo,
    isAdmin
};

