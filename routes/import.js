const express = require("express");
const router = express.Router();
const { ensureAuthenticated } = require("../config/auth");
const importController = require("../controllers/importController");
const multer = require("multer");

// Configuração do Multer para salvar o arquivo temporariamente em /tmp/
const upload = multer({ dest: "/tmp/" });

// Rota para exibir o formulário de importação manual
router.get("/manual", ensureAuthenticated, importController.getImportManualForm);

// Rota para processar o upload e a importação manual
// Usa o middleware do multer para pegar o arquivo do campo 'scanFile'
router.post("/manual", ensureAuthenticated, upload.single("scanFile"), importController.postImportManual);

module.exports = router;

