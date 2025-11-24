/**
 * Rotas para integrações, agora orquestrando scripts Python.
 */
const express = require("express");
const router = express.Router();
const { ensureAuthenticated } = require("../config/auth");
const integracoesController = require("../controllers/integracoesController");

// Rota principal para listar integrações
router.get("/", ensureAuthenticated, integracoesController.getIntegracoesIndex);

// Rota para habilitar/desabilitar integração
router.post("/:toolId/toggle", ensureAuthenticated, integracoesController.toggleIntegracao);

// Rota para exibir página de configuração
router.get("/:toolId/config", ensureAuthenticated, integracoesController.getConfigPage);

// Rota para salvar configuração
router.post("/:toolId/config", ensureAuthenticated, integracoesController.postConfig);

// --- Rotas para Execução de Scans/Coletas --- 

// Trivy
router.get("/trivy/run", ensureAuthenticated, integracoesController.getTrivyRunForm);
router.post("/trivy/run", ensureAuthenticated, integracoesController.postTrivyRun);

// OpenVAS
router.get("/openvas/run", ensureAuthenticated, integracoesController.getOpenvasRunForm);
router.post("/openvas/run", ensureAuthenticated, integracoesController.postOpenvasRun);

// ZAP
router.get("/zap/run", ensureAuthenticated, integracoesController.getZapRunForm);
router.post("/zap/run", ensureAuthenticated, integracoesController.postZapRun);

// Metasploit
router.get("/metasploit/run", ensureAuthenticated, integracoesController.getMetasploitRunForm);
router.post("/metasploit/run", ensureAuthenticated, integracoesController.postMetasploitRun);

// Wazuh
router.get("/wazuh/run", ensureAuthenticated, integracoesController.getWazuhRunForm);
router.post("/wazuh/run", ensureAuthenticated, integracoesController.postWazuhRun);

module.exports = router;

