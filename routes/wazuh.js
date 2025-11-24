/**
 * Rotas para Wazuh
 */
const express = require("express");
const router = express.Router();
const { isAuthenticated } = require("../middlewares/auth");
const wazuhService = require("../services/wazuhService");

// Rota principal para exibir o dashboard do Wazuh
router.get("/", isAuthenticated, async (req, res) => {
    try {
        // Buscar dados iniciais para o dashboard
        const [managerStatus, agentsSummary, recentAlerts] = await Promise.all([
            wazuhService.getStatus().catch(err => ({ error: true, message: err.message })), // Captura erro individual
            wazuhService.getAgentsSummaryStatus().catch(err => ({ error: true, message: err.message })),
            wazuhService.getAlerts({ limit: 20, sort: "-timestamp" }).catch(err => ({ error: true, message: err.message })) // Últimos 20 alertas
        ]);

        // Verificar erros individuais
        if (managerStatus.error) req.flash("wazuhError", `Erro ao buscar status do manager: ${managerStatus.message}`);
        if (agentsSummary.error) req.flash("wazuhError", `Erro ao buscar resumo dos agentes: ${agentsSummary.message}`);
        if (recentAlerts.error) req.flash("wazuhError", `Erro ao buscar alertas recentes: ${recentAlerts.message}`);

        res.render("wazuh", {
            title: "Wazuh Monitor - Central de Segurança",
            activePage: "integracoes", // Ou criar item de menu específico?
            user: req.user,
            managerStatus: managerStatus.error ? null : managerStatus.data,
            agentsSummary: agentsSummary.error ? null : agentsSummary.data,
            alerts: recentAlerts.error ? [] : recentAlerts.data?.items || [],
            erro: req.flash("wazuhError"),
            success: req.flash("wazuhSuccess")
        });

    } catch (error) {
        // Erro geral (ex: falha na autenticação inicial)
        console.error("Erro geral ao carregar página Wazuh:", error);
        req.flash("error", `Erro fatal ao carregar página Wazuh: ${error.message}`);
        res.redirect("/integracoes");
    }
});

// Rota (API) para listar agentes (poderia ser usada com DataTables)
router.get("/api/agents", isAuthenticated, async (req, res) => {
    try {
        // Passar parâmetros de query da requisição para o serviço
        const agentsData = await wazuhService.listAgents(req.query);
        res.json(agentsData); // Retorna a resposta completa da API Wazuh
    } catch (error) {
        res.status(500).json({ error: true, message: error.message });
    }
});

// Rota (API) para obter detalhes de um agente
router.get("/api/agents/:agentId", isAuthenticated, async (req, res) => {
    try {
        const agentId = req.params.agentId;
        const agentDetails = await wazuhService.getAgentDetails(agentId);
        res.json(agentDetails);
    } catch (error) {
        res.status(500).json({ error: true, message: error.message });
    }
});

// Rota (API) para obter alertas (com mais filtros)
router.get("/api/alerts", isAuthenticated, async (req, res) => {
    try {
        const alertsData = await wazuhService.getAlerts(req.query);
        res.json(alertsData);
    } catch (error) {
        res.status(500).json({ error: true, message: error.message });
    }
});

module.exports = router;

