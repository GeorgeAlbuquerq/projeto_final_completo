const express = require('express');
const router = express.Router();

// Rota principal do workflow - Redireciona para /workflows que funciona corretamente
router.get('/', (req, res) => {
    res.redirect('/workflows');
});

// Rota para detalhes de um workflow específico - Redireciona para /workflows/:id
router.get('/:id', (req, res) => {
    const workflowId = req.params.id;
    res.redirect(`/workflows/${workflowId}`);
});

module.exports = router;
