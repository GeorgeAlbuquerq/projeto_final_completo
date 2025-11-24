/**
 * Rotas para relatórios
 */
const express = require("express");
const router = express.Router();
const relatoriosController = require("../controllers/relatoriosController");
const { isAuthenticated } = require("../middlewares/auth");

// Rota para a página principal de seleção de relatórios
router.get("/", isAuthenticated, relatoriosController.getRelatoriosIndex);

// --- Relatório: Vulnerabilidades por Produto ---
// Rota GET para exibir o formulário
router.get("/vulnerabilidades-produto", isAuthenticated, relatoriosController.getVulnProdutoForm);
// Rota POST para processar o formulário e mostrar resultados
router.post("/vulnerabilidades-produto", isAuthenticated, relatoriosController.postVulnProduto);

// --- Relatório: Resumo de Engajamento ---
// Rota GET para exibir o formulário
router.get("/resumo-engajamento", isAuthenticated, relatoriosController.getResumoEngajamentoForm);
// Rota POST para processar o formulário e mostrar resultados
router.post("/resumo-engajamento", isAuthenticated, relatoriosController.postResumoEngajamento);

// --- Relatório: Vulnerabilidades Abertas por Severidade ---
// Rota GET para exibir a página/formulário
router.get("/abertas-severidade", isAuthenticated, relatoriosController.getAbertasSeveridadeForm);
// Rota POST para processar e mostrar resultados
router.post("/abertas-severidade", isAuthenticated, relatoriosController.postAbertasSeveridade);

module.exports = router;



// Rota GET para gerar PDF do relatório de vulnerabilidades por produto
router.get("/vulnerabilidades-produto/pdf", isAuthenticated, relatoriosController.getVulnProdutoPdf);


