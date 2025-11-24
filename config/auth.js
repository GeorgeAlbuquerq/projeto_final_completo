module.exports = {
    ensureAuthenticated: function(req, res, next) {
        // Check if user is authenticated (Passport.js typically adds req.isAuthenticated)
        // If not using Passport, adjust this check based on your session/auth mechanism
        if (req.isAuthenticated()) { 
            return next();
        }
        // If not authenticated, set a flash message and redirect to login
        req.flash('error_msg', 'Por favor, faça login para visualizar este recurso.');
        res.redirect('/users/login'); 
    },
    forwardAuthenticated: function(req, res, next) {
        // If user is already authenticated, redirect to dashboard
        if (req.isAuthenticated()) {
            res.redirect('/dashboard');
        } else {
            return next();
        }
    }
};

