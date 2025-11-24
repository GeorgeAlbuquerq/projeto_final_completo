const express = require("express");
const router = express.Router();
const { isAuthenticated } = require("../middlewares/auth");
const fs = require("fs");
const path = require("path");
const marked = require("marked");

// Função para ler e converter arquivos Markdown para HTML
function readMarkdownFile(filePath) {
    try {
        const fileContent = fs.readFileSync(filePath, 'utf8');
        return marked.parse(fileContent);
    } catch (error) {
        console.error(`Erro ao ler arquivo ${filePath}:`, error);
        return `<p class="text-danger">Erro ao carregar documentação: ${error.message}</p>`;
    }
}

// Rota para a página Geral
router.get("/", isAuthenticated, (req, res) => {
    // Caminho base do projeto
    const basePath = path.join(__dirname, '..');
    
    // Ler documentação da API
    const apiDocPath = path.join(basePath, 'DOCUMENTACAO_INTEGRACOES.md');
    const apiDocContent = readMarkdownFile(apiDocPath);
    
    // Ler documentação de suporte e ajuda
    const supportDocPath = path.join(basePath, 'README.md');
    const supportDocContent = readMarkdownFile(supportDocPath);
    
    res.render("geral", { 
        title: "Página Geral",
        user: req.user,
        activePage: "geral",
        currentPath: req.path,
        apiDocContent: apiDocContent,
        supportDocContent: supportDocContent
    });
});

// Rota específica para documentação da API
router.get("/api-docs", isAuthenticated, (req, res) => {
    const apiDocPath = path.join(__dirname, '..', 'DOCUMENTACAO_INTEGRACOES.md');
    const apiDocContent = readMarkdownFile(apiDocPath);
    
    res.render("api-docs", {
        title: "Documentação da API - Central de Segurança",
        user: req.user,
        activePage: "geral",
        apiDocContent: apiDocContent
    });
});

// Rota específica para suporte e ajuda
router.get("/suporte", isAuthenticated, (req, res) => {
    const supportDocPath = path.join(__dirname, '..', 'README.md');
    const supportDocContent = readMarkdownFile(supportDocPath);
    
    res.render("suporte", {
        title: "Suporte e Ajuda - Central de Segurança",
        user: req.user,
        activePage: "geral",
        supportDocContent: supportDocContent
    });
});

module.exports = router;
