/**
 * Rotas para Automação
 */
const express = require("express");
const router = express.Router();
const automationService = require("../services/automationService");

// Rota para acionar manualmente a criação de tickets GLPI a partir de findings
router.get("/criar-tickets-glpi", async (req, res) => {
    console.log("[Rota Automação] Recebida requisição para /criar-tickets-glpi");
    try {
        // Usar dryRun=true para testar sem criar tickets reais no GLPI
        // Ou configurar demoMode=true no config.js
        const result = await automationService.createGlpiTicketsForFindings({ dryRun: false }); 
        console.log("[Rota Automação] Resultado da automação:", result);
        res.json({ message: "Automação de criação de tickets GLPI acionada.", details: result });
    } catch (error) {
        console.error("[Rota Automação] Erro ao acionar automação:", error);
        res.status(500).json({ message: "Erro ao acionar automação.", error: error.message });
    }
});

// Adicionar outras rotas de automação aqui (ex: acionar scans, etc.)

module.exports = router;
