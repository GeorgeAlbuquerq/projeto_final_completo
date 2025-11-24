/**
 * Rotas para Trivy
 */
const express = require("express");
const router = express.Router();
const { isAuthenticated } = require("../middlewares/auth");
const trivyService = require("../services/trivyService");
const defectDojoAPI = require("../config/defectdojo"); // Para importar o resultado
const path = require("path");
const fs = require("fs").promises;

// Rota para exibir a página de scan do Trivy
router.get("/", isAuthenticated, async (req, res) => {
    try {
        // Buscar engagements para o formulário de importação
        const engagementsData = await defectDojoAPI.getEngagements({ limit: 1000, active: true });
        
        res.render("trivy", {
            title: "Trivy Scan - Central de Segurança",
            activePage: "integracoes", // Ou criar uma página específica?
            user: req.user,
            engagements: engagementsData.results || [],
            erro: req.flash("trivyError"),
            success: req.flash("trivySuccess")
        });
    } catch (error) {
        console.error("Erro ao carregar página do Trivy:", error);
        req.flash("error", "Erro ao carregar dados para a página Trivy.");
        res.redirect("/integracoes"); // Voltar para a página principal de integrações
    }
});

// Rota para iniciar o scan de imagem e importar para DefectDojo
router.post("/scan-image", isAuthenticated, async (req, res) => {
    const { imageName, engagementId, severity, ignoreUnfixed } = req.body;

    if (!imageName || !engagementId) {
        req.flash("trivyError", "Nome da imagem e Engagement são obrigatórios.");
        return res.redirect("/trivy");
    }

    let reportPath = null;
    try {
        console.log(`Iniciando scan Trivy para imagem: ${imageName}`);
        const scanResult = await trivyService.scanImage(imageName, {
            severity: severity || null,
            ignoreUnfixed: ignoreUnfixed === "on"
        });
        
        reportPath = scanResult.reportPath;
        console.log(`Scan Trivy concluído. Relatório: ${reportPath}`);
        req.flash("trivySuccess", `Scan da imagem '${imageName}' concluído com sucesso.`);

        // Após o scan, importar para o DefectDojo
        try {
            console.log(`Iniciando importação do relatório Trivy (${reportPath}) para DefectDojo (Engagement: ${engagementId})`);
            const importResult = await defectDojoAPI.importScan(
                reportPath,
                engagementId,
                "Trivy Scan", // Tipo de scan específico para Trivy
                true, // active
                true // verified
            );
            console.log("Resultado da importação para DefectDojo:", importResult);
            req.flash("trivySuccess", `Relatório Trivy importado com sucesso para DefectDojo! Test ID: ${importResult.test || 'N/A'}`);

        } catch (importError) {
            console.error("Erro ao importar relatório Trivy para DefectDojo:", importError);
            req.flash("trivyError", `Scan concluído, mas falha ao importar para DefectDojo: ${importError.message}`);
        } finally {
            // Limpar o arquivo de relatório temporário após a tentativa de importação
            if (reportPath) {
                try {
                    await fs.unlink(reportPath);
                    console.log(`Arquivo de relatório Trivy temporário ${reportPath} removido.`);
                } catch (unlinkError) {
                    console.error(`Erro ao remover arquivo de relatório Trivy ${reportPath}:`, unlinkError);
                }
            }
        }

        res.redirect("/trivy");

    } catch (scanError) {
        console.error(`Erro durante o scan Trivy da imagem ${imageName}:`, scanError);
        req.flash("trivyError", `Erro no scan Trivy: ${scanError.message}`);
        
        // Tentar limpar o arquivo de relatório se ele foi criado antes do erro
        if (scanError.reportPath) { // Se o erro foi lançado após a criação do path
             reportPath = scanError.reportPath;
        } else {
            // Tentar construir o path padrão se o erro ocorreu antes
            const defaultReportFileName = `trivy-report-${imageName.replace(/[:\/]/g, "_")}-*.json`; // Nome pode variar com timestamp
            // Não é seguro excluir sem o nome exato, melhor deixar para limpeza manual/agendada
            console.warn(`Não foi possível determinar o nome exato do arquivo de relatório para ${imageName} após erro.`);
        }
        // Não tentar excluir se reportPath for null ou incerto
        
        res.redirect("/trivy");
    }
});

module.exports = router;

