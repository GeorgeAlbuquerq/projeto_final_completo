/**
 * Rotas para OpenVAS/GVM
 */
const express = require("express");
const router = express.Router();
const { isAuthenticated } = require("../middlewares/auth");
const openvasService = require("../services/openvasService");
const defectDojoAPI = require("../config/defectdojo"); // Para importar o resultado
const xml2js = require("xml2js"); // Para parsear a saída XML do gvm-cli
const fs = require("fs").promises;

// Helper para parsear XML
const parseXml = (xmlString) => {
    return new Promise((resolve, reject) => {
        // Remover caracteres inválidos antes do XML, se houver
        const cleanXml = xmlString.substring(xmlString.indexOf("<?xml"));
        xml2js.parseString(cleanXml, { explicitArray: false, mergeAttrs: true }, (err, result) => {
            if (err) {
                console.error("Erro ao parsear XML:", err);
                console.error("XML Original:", xmlString); // Logar XML problemático
                reject(new Error(`Erro ao parsear XML da resposta GVM: ${err.message}`));
            } else {
                resolve(result);
            }
        });
    });
};

// Rota principal para a página OpenVAS
router.get("/", isAuthenticated, async (req, res) => {
    try {
        // Buscar targets, configs, scanners e engagements para preencher formulários
        const [targetsXml, configsXml, scannersXml, engagementsData] = await Promise.all([
            openvasService.listResources("targets"),
            openvasService.listResources("configs"),
            openvasService.listResources("scanners"),
            defectDojoAPI.getEngagements({ limit: 1000, active: true })
        ]).catch(err => {
            // Capturar erro aqui para não quebrar a página inteira se uma chamada falhar
            console.error("Erro ao buscar recursos iniciais do OpenVAS/DefectDojo:", err);
            req.flash("openvasError", `Erro ao conectar ou buscar dados iniciais: ${err.message}`);
            return [null, null, null, { results: [] }]; // Retornar nulos/vazios em caso de erro
        });

        let targets = [];
        let configs = [];
        let scanners = [];

        try {
            if (targetsXml) targets = (await parseXml(targetsXml)).get_targets_response?.target || [];
            if (configsXml) configs = (await parseXml(configsXml)).get_configs_response?.scan_config || []; // Ajustar nome conforme XML real
            if (scannersXml) scanners = (await parseXml(scannersXml)).get_scanners_response?.scanner || [];
            // Garantir que sejam arrays mesmo com um único resultado
            if (targets && !Array.isArray(targets)) targets = [targets];
            if (configs && !Array.isArray(configs)) configs = [configs];
            if (scanners && !Array.isArray(scanners)) scanners = [scanners];
        } catch (parseError) {
            console.error("Erro ao parsear XML inicial do OpenVAS:", parseError);
            req.flash("openvasError", `Erro ao processar resposta do OpenVAS: ${parseError.message}`);
        }

        res.render("openvas", {
            title: "OpenVAS/GVM Scan - Central de Segurança",
            activePage: "integracoes",
            user: req.user,
            targets: targets,
            scanConfigs: configs,
            scanners: scanners,
            engagements: engagementsData.results || [],
            erro: req.flash("openvasError"),
            success: req.flash("openvasSuccess")
        });

    } catch (error) {
        // Erro geral ao carregar a página
        console.error("Erro geral ao carregar página OpenVAS:", error);
        req.flash("error", `Erro fatal ao carregar página OpenVAS: ${error.message}`);
        res.redirect("/integracoes");
    }
});

// Rota para iniciar um novo scan
router.post("/start-scan", isAuthenticated, async (req, res) => {
    const { targetId, configId, scannerId, taskName, engagementId } = req.body;

    if (!targetId || !configId || !scannerId || !taskName || !engagementId) {
        req.flash("openvasError", "Todos os campos (Target, Config, Scanner, Nome da Tarefa, Engagement) são obrigatórios para iniciar o scan.");
        return res.redirect("/openvas");
    }

    let taskId = null;
    try {
        console.log(`Iniciando scan OpenVAS: Target=${targetId}, Config=${configId}, Scanner=${scannerId}, Task=${taskName}`);
        const startResultXml = await openvasService.startScan(targetId, configId, scannerId, taskName);
        const startResult = await parseXml(startResultXml);
        
        taskId = startResult.create_task_response?.id;
        if (!taskId) {
            throw new Error("Não foi possível obter o ID da tarefa após a criação.");
        }

        console.log(`Scan OpenVAS iniciado com sucesso. Task ID: ${taskId}`);
        req.flash("openvasSuccess", `Scan OpenVAS iniciado com sucesso! Task ID: ${taskId}. Acompanhe o status e importe o relatório quando concluído.`);
        
        // Associar taskId com engagementId para importação futura (poderia ser salvo no DB ou sessão)
        // Por simplicidade, vamos apenas redirecionar.
        // TODO: Implementar mecanismo para monitorar o scan e importar automaticamente.

        res.redirect("/openvas"); // Redireciona de volta para a página OpenVAS

    } catch (error) {
        console.error("Erro ao iniciar scan OpenVAS:", error);
        req.flash("openvasError", `Erro ao iniciar scan OpenVAS: ${error.message}`);
        res.redirect("/openvas");
    }
});

// Rota (API) para verificar status do scan (exemplo, poderia ser usado com AJAX)
router.get("/scan-status/:taskId", isAuthenticated, async (req, res) => {
    const taskId = req.params.taskId;
    try {
        const statusXml = await openvasService.getScanStatus(taskId);
        const statusResult = await parseXml(statusXml);
        const taskInfo = statusResult.get_tasks_response?.task;
        res.json({ success: true, status: taskInfo?.status, progress: taskInfo?.progress });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

// Rota para listar relatórios de um scan concluído
router.get("/list-reports/:taskId", isAuthenticated, async (req, res) => {
    const taskId = req.params.taskId;
    try {
        const reportsXml = await openvasService.listScanReports(taskId);
        const reportsResult = await parseXml(reportsXml);
        let reports = reportsResult.get_reports_response?.report || [];
        if (reports && !Array.isArray(reports)) reports = [reports]; // Garantir array
        
        // Buscar formatos de relatório para o dropdown de download/importação
        const formatsXml = await openvasService.listResources("report_formats");
        let formats = (await parseXml(formatsXml)).get_report_formats_response?.report_format || [];
        if (formats && !Array.isArray(formats)) formats = [formats]; // Garantir array
        
        // Filtrar formatos relevantes (ex: CSV, XML)
        const relevantFormatIds = {
            "CSV Results": "c1645568-627a-11e3-a660-406186ea4fc5", // ID pode variar
            "XML": "a994b278-1f62-11e1-96ac-406186ea4fc5" // ID pode variar
            // Adicionar outros formatos se necessário
        };
        const filteredFormats = formats.filter(f => Object.values(relevantFormatIds).includes(f.id));

        // TODO: Renderizar uma view ou retornar JSON para exibir os relatórios
        res.json({ success: true, reports: reports, formats: filteredFormats }); // Exemplo JSON

    } catch (error) {
        console.error(`Erro ao listar relatórios para Task ${taskId}:`, error);
        res.status(500).json({ success: false, message: `Erro ao listar relatórios: ${error.message}` });
    }
});

// Rota para baixar relatório e importar para DefectDojo
router.post("/import-report", isAuthenticated, async (req, res) => {
    const { reportId, formatId, engagementId, formatName } = req.body; // formatName é útil para DefectDojo

    if (!reportId || !formatId || !engagementId || !formatName) {
        req.flash("openvasError", "ID do Relatório, Formato, Nome do Formato e Engagement são obrigatórios para importação.");
        return res.redirect("/openvas"); // Ou para a página de detalhes do scan
    }

    let reportPath = null;
    try {
        console.log(`Baixando relatório OpenVAS: Report=${reportId}, Format=${formatId}`);
        const fileExtension = formatName.toLowerCase().includes("csv") ? "csv" : "xml";
        reportPath = await openvasService.downloadReport(reportId, formatId, `openvas-report-${reportId}.${fileExtension}`);
        console.log(`Relatório OpenVAS baixado: ${reportPath}`);

        // Importar para DefectDojo
        console.log(`Importando relatório ${reportPath} para DefectDojo (Engagement: ${engagementId}, Tipo: ${formatName})`);
        const importResult = await defectDojoAPI.importScan(
            reportPath,
            engagementId,
            formatName, // Usar o nome do formato (ex: "OpenVAS CSV")
            true, // active
            true // verified
        );
        console.log("Resultado da importação para DefectDojo:", importResult);
        req.flash("openvasSuccess", `Relatório OpenVAS (ID: ${reportId}) importado com sucesso para DefectDojo! Test ID: ${importResult.test || 'N/A'}`);

    } catch (error) {
        console.error("Erro ao baixar ou importar relatório OpenVAS:", error);
        req.flash("openvasError", `Erro no processo de importação do relatório OpenVAS: ${error.message}`);
    } finally {
        // Limpar o arquivo de relatório temporário
        if (reportPath) {
            try {
                await fs.unlink(reportPath);
                console.log(`Arquivo de relatório OpenVAS temporário ${reportPath} removido.`);
            } catch (unlinkError) {
                console.error(`Erro ao remover arquivo de relatório OpenVAS ${reportPath}:`, unlinkError);
            }
        }
    }
    res.redirect("/openvas"); // Redireciona de volta para a página OpenVAS
});

module.exports = router;

