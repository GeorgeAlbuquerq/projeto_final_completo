/**
 * Rotas para Ansible
 */
const express = require("express");
const router = express.Router();
const { isAuthenticated, isAdmin } = require("../middlewares/auth");
const ansibleService = require("../services/ansibleService"); // Importar o serviço Ansible

// Rota para a página principal do Ansible (listar playbooks e histórico)
router.get("/", isAuthenticated, async (req, res) => {
    try {
        // Buscar playbooks e histórico usando o serviço
        const [playbooks, historico] = await Promise.all([
            ansibleService.listPlaybooks(),
            ansibleService.getExecutionHistory()
        ]);

        res.render("ansible", {
            title: "Ansible - Central de Segurança",
            activePage: "ansible",
            user: req.user,
            playbooks: playbooks, // Dados reais do serviço
            historico: historico, // Dados reais do serviço
            erro: req.flash("ansibleError"),
            success: req.flash("ansibleSuccess")
        });
    } catch (error) {
        console.error("Erro ao carregar página do Ansible:", error);
        req.flash("ansibleError", `Erro ao carregar dados do Ansible: ${error.message}`);
        res.render("ansible", {
            title: "Ansible - Central de Segurança",
            activePage: "ansible",
            user: req.user,
            playbooks: [],
            historico: [],
            erro: req.flash("ansibleError"),
            success: null
        });
    }
});

// Rota para executar playbook
// O ID aqui será o nome do arquivo do playbook (ex: "corrigir_sql_injection.yml")
router.post("/executar/:playbookName", isAuthenticated, isAdmin, async (req, res) => {
    const playbookName = req.params.playbookName;
    const { targetHosts, extraVarsJson } = req.body; // Obter alvos e variáveis extras do corpo
    let extraVars = {};

    try {
        if (extraVarsJson) {
            extraVars = JSON.parse(extraVarsJson);
        }
    } catch (parseError) {
        console.error(`Erro ao fazer parse das variáveis extras para ${playbookName}:`, parseError);
        req.flash("ansibleError", `Formato inválido para variáveis extras (JSON esperado): ${parseError.message}`);
        return res.redirect("/ansible");
    }

    try {
        console.log(`Recebida requisição para executar playbook: ${playbookName} em ${targetHosts || 'todos os hosts'}`);
        const result = await ansibleService.executePlaybook(playbookName, undefined, extraVars, targetHosts);
        
        req.flash("ansibleSuccess", `${result.message}`);
        // Redirecionar de volta para a página Ansible para ver o histórico atualizado
        res.redirect("/ansible"); 

    } catch (error) {
        console.error(`Erro ao executar playbook ${playbookName}:`, error);
        req.flash("ansibleError", `Erro ao iniciar execução do playbook ${playbookName}: ${error.message}`);
        res.redirect("/ansible");
    }
});

// Rota para obter detalhes de uma execução (via API para JS no frontend)
router.get("/execucao/:id", isAuthenticated, async (req, res) => {
    try {
        const executionId = req.params.id;
        const execucao = await ansibleService.getExecutionDetails(executionId);

        if (!execucao) {
            return res.status(404).json({
                success: false,
                message: `Execução com ID ${executionId} não encontrada.`
            });
        }

        res.json({
            success: true,
            execucao: execucao
        });
    } catch (error) {
        console.error(`Erro ao obter detalhes da execução ${req.params.id}:`, error);
        res.status(500).json({
            success: false,
            message: `Erro ao obter detalhes da execução: ${error.message}`
        });
    }
});

// --- Rotas de Correção Automatizada (Manter simulado por enquanto) ---
// TODO: Integrar com DefectDojo e lógica de mapeamento vulnerabilidade -> playbook

// Rota para a página de correção automatizada de vulnerabilidades
router.get("/correcao-automatizada", isAuthenticated, (req, res) => {
    try {
        // Dados simulados de vulnerabilidades
        const vulnerabilidades = [
            {
                id: 1,
                titulo: "SQL Injection em formulário de login",
                severidade: "Alta",
                sistema: "Sistema de Autenticação",
                status: "Aberto",
                dataDescoberta: "2025-04-10",
                correcaoAutomatizada: true,
                playbook: "corrigir_sql_injection.yml" // Nome do arquivo
            },
            {
                id: 2,
                titulo: "Cross-Site Scripting em página de perfil",
                severidade: "Média",
                sistema: "Portal do Usuário",
                status: "Aberto",
                dataDescoberta: "2025-04-12",
                correcaoAutomatizada: true,
                playbook: "corrigir_xss.yml"
            },
            {
                id: 3,
                titulo: "Versão desatualizada do OpenSSL",
                severidade: "Alta",
                sistema: "Servidores Web",
                status: "Aberto",
                dataDescoberta: "2025-04-15",
                correcaoAutomatizada: true,
                playbook: "atualizar_openssl.yml"
            }
        ];
        
        res.render("ansible-correcao", {
            title: "Correção Automatizada - Central de Segurança",
            activePage: "ansible",
            user: req.user,
            vulnerabilidades: vulnerabilidades,
            erro: null
        });
    } catch (error) {
        console.error("Erro ao carregar página de correção automatizada:", error);
        res.render("ansible-correcao", {
            title: "Correção Automatizada - Central de Segurança",
            activePage: "ansible",
            user: req.user,
            vulnerabilidades: [],
            erro: "Erro ao carregar dados de correção automatizada. Por favor, tente novamente mais tarde."
        });
    }
});

// Rota para corrigir vulnerabilidade automaticamente (simulado)
router.post("/corrigir-vulnerabilidade/:vulnId", isAuthenticated, isAdmin, async (req, res) => {
    const vulnId = req.params.vulnId;
    const { playbookName } = req.body; // Espera receber o nome do playbook

    if (!playbookName) {
        req.flash("ansibleError", `Nome do playbook não fornecido para corrigir vulnerabilidade ${vulnId}.`);
        return res.redirect("/ansible/correcao-automatizada");
    }

    try {
        console.log(`Recebida requisição simulada para corrigir vuln ${vulnId} com playbook ${playbookName}`);
        // Simular chamada ao serviço Ansible
        // Na integração real, buscaríamos os hosts afetados pela vulnId no DefectDojo
        // e passaríamos como targetHosts para executePlaybook.
        const result = await ansibleService.executePlaybook(playbookName, undefined, {}, "hosts_afetados_pela_vuln_" + vulnId); // Placeholder
        
        req.flash("ansibleSuccess", `Correção para vulnerabilidade ${vulnId} iniciada com playbook ${playbookName}. ${result.message}`);
        res.redirect("/ansible/correcao-automatizada");

    } catch (error) {
        console.error(`Erro ao iniciar correção para vulnerabilidade ${vulnId} com playbook ${playbookName}:`, error);
        req.flash("ansibleError", `Erro ao iniciar correção para vulnerabilidade ${vulnId}: ${error.message}`);
        res.redirect("/ansible/correcao-automatizada");
    }
});

module.exports = router;

