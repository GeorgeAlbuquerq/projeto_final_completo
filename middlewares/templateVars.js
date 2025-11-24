/**
 * Middleware para garantir que a variável activePage esteja sempre definida
 * em todas as renderizações de templates, incluindo páginas de erro
 */

module.exports = function(req, res, next) {
    // Adiciona o método render original à uma variável
    const originalRender = res.render;
    
    // Sobrescreve o método render
    res.render = function(view, options, callback) {
        // Se options não foi definido, cria um objeto vazio
        options = options || {};
        
        // Garante que activePage esteja sempre definido
        if (!options.hasOwnProperty('activePage')) {
            // Define um valor padrão baseado na URL atual
            const path = req.path;
            
            if (path === '/') {
                options.activePage = 'dashboard';
            } else {
                // Remove a primeira barra e pega o primeiro segmento da URL
                const segments = path.substring(1).split('/');
                options.activePage = segments[0] || '';
            }
        }
        
        // Chama o método render original com as opções atualizadas
        return originalRender.call(this, view, options, callback);
    };
    
    next();
}
