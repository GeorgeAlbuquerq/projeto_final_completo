// Adicionar rota de usuários no modo de demonstração
app.get("/configuracoes/usuarios", (req, res) => {
    if (!req.isAuthenticated()) return res.redirect("/auth/login");
    
    // Dados simulados de usuários
    const usuarios = [
        {
            id: 1,
            username: 'admin',
            nome: 'Administrador',
            email: 'admin@example.com',
            cargo: 'Administrador',
            departamento: 'TI',
            ativo: true,
            admin: true,
            ultimoAcesso: '2025-04-28T10:30:00'
        },
        {
            id: 2,
            username: 'analista',
            nome: 'Analista de Segurança',
            email: 'analista@example.com',
            cargo: 'Analista',
            departamento: 'Segurança',
            ativo: true,
            admin: false,
            ultimoAcesso: '2025-04-27T14:45:00'
        },
        {
            id: 3,
            username: 'gestor',
            nome: 'Gestor de Projetos',
            email: 'gestor@example.com',
            cargo: 'Gestor',
            departamento: 'Projetos',
            ativo: true,
            admin: false,
            ultimoAcesso: '2025-04-26T09:15:00'
        }
    ];
    
    res.render("usuarios", {
        title: "Gerenciamento de Usuários - Central de Segurança",
        activePage: "usuarios",
        user: req.user,
        usuarios: usuarios,
        erro: null
    });
});
