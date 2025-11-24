const multer = require("multer");
const fs = require("fs");
const path = require("path");
const defectdojo = require("../config/defectdojo");

// Configuração do Multer para salvar o arquivo temporariamente
const upload = multer({ dest: "/tmp/" }); // Salva em /tmp

// Controlador para exibir o formulário de importação manual
exports.getImportManualForm = async (req, res) => {
    try {
        const engagements = await defectdojo.getActiveEngagements();
        res.render("import-manual", {
            user: req.user,
            engagements: engagements,
            activePage: "import-manual" // Para destacar no menu, se houver
        });
    } catch (error) {
        console.error("[Import Manual] Erro ao buscar engajamentos:", error);
        req.flash("error_msg", "Erro ao carregar a página de importação. Verifique a conexão com o DefectDojo.");
        res.redirect("/dashboard");
    }
};

// Controlador para processar o upload e a importação
exports.postImportManual = async (req, res) => {
    const { engagementId, scanType, scanDate, tags, active, verified } = req.body;
    const scanFile = req.file; // Arquivo enviado via multer

    if (!scanFile) {
        req.flash("error_msg", "Nenhum arquivo de scan foi enviado.");
        return res.redirect("/import/manual");
    }

    try {
        console.log(`[Import Manual] Iniciando importação para Engajamento ID: ${engagementId}, Tipo: ${scanType}`);
        const importResult = await defectdojo.importScan(
            scanFile.path, // Caminho do arquivo temporário
            scanType,
            engagementId,
            active === "on", // Checkbox envia 'on' se marcado
            verified === "on",
            scanDate || null, // Usa a data ou null se vazia
            tags || null // Usa as tags ou null se vazias
        );

        console.log("[Import Manual] Resultado da API DefectDojo:", importResult);
        req.flash("success_msg", `Scan importado com sucesso! Teste ID: ${importResult.test || 'N/A'}`);

    } catch (error) {
        console.error("[Import Manual] Erro ao importar scan:", error);
        let errorMsg = "Erro ao importar o scan.";
        if (error.response && error.response.data) {
            // Tenta extrair uma mensagem de erro mais específica da API do DefectDojo
            const apiError = error.response.data;
            if (typeof apiError === 'string') {
                errorMsg += ` Detalhes: ${apiError}`;
            } else if (apiError.detail) {
                errorMsg += ` Detalhes: ${apiError.detail}`;
            } else if (apiError.scan_type) {
                errorMsg += ` Detalhes: Tipo de Scan inválido ou não suportado (${apiError.scan_type})`;
            } else {
                errorMsg += ` Detalhes: ${JSON.stringify(apiError)}`;
            }
        }
        req.flash("error_msg", errorMsg);
    } finally {
        // Limpa o arquivo temporário após a tentativa de importação
        fs.unlink(scanFile.path, (err) => {
            if (err) {
                console.error("[Import Manual] Erro ao remover arquivo temporário:", scanFile.path, err);
            }
        });
    }

    res.redirect("/import/manual"); // Redireciona de volta para o formulário
};

