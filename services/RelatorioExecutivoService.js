const PDFDocument = require('pdfkit');
const fs = require('fs');
const path = require('path');
const defectDojoAPI = require('../config/defectdojo');

class RelatorioExecutivoService {
    /**
     * Gerar relatório executivo em PDF
     * @param {Object} options - Opções do relatório
     * @returns {Promise<string>} - Caminho do arquivo PDF gerado
     */
    async gerarRelatorio(options = {}) {
        console.log('[RELATORIO-EXEC] Iniciando geração de relatório executivo');
        
        try {
            // Buscar dados do DefectDojo
            console.log('[RELATORIO-EXEC] Buscando dados do DefectDojo');
            const vulnerabilidades = await this.buscarDados();
            
            // Calcular estatísticas
            console.log('[RELATORIO-EXEC] Calculando estatísticas');
            const stats = this.calcularEstatisticas(vulnerabilidades);
            
            // Gerar PDF
            console.log('[RELATORIO-EXEC] Gerando PDF');
            const pdfPath = await this.gerarPDF(stats, vulnerabilidades, options);
            
            console.log('[RELATORIO-EXEC] Relatório gerado com sucesso:', pdfPath);
            return pdfPath;
            
        } catch (error) {
            console.error('[RELATORIO-EXEC] Erro ao gerar relatório:', error);
            throw error;
        }
    }
    
    /**
     * Buscar dados do DefectDojo
     */
    async buscarDados() {
        const response = await defectDojoAPI.getVulnerabilidades({ 
            active: true, 
            limit: 5000 
        });
        
        return response.results || [];
    }
    
    /**
     * Calcular estatísticas
     */
    calcularEstatisticas(vulnerabilidades) {
        const stats = {
            total: vulnerabilidades.length,
            critica: 0,
            alta: 0,
            media: 0,
            baixa: 0,
            info: 0,
            ativas: 0,
            mitigadas: 0,
            falsoPositivo: 0,
            sla_no_prazo: 0,
            sla_proximo: 0,
            sla_vencido: 0,
            status_aberta: 0,
            status_em_correcao: 0,
            status_validada: 0,
            status_fechada: 0,
            por_sistema: {},
            top_10_criticas: [],
            tendencia_mensal: {},
            cvss_medio: 0
        };
        
        const hoje = new Date();
        let cvssTotal = 0;
        let cvssCount = 0;
        
        vulnerabilidades.forEach(vuln => {
            // Severidade
            const severity = (vuln.severity || '').toLowerCase();
            if (severity === 'critical') stats.critica++;
            else if (severity === 'high') stats.alta++;
            else if (severity === 'medium') stats.media++;
            else if (severity === 'low') stats.baixa++;
            else stats.info++;
            
            // Status
            if (vuln.active) stats.ativas++;
            if (vuln.mitigated) stats.mitigadas++;
            if (vuln.false_p) stats.falsoPositivo++;
            
            // SLA
            const dataEncontrada = new Date(vuln.date);
            const diasDecorridos = Math.floor((hoje - dataEncontrada) / (1000 * 60 * 60 * 24));
            let slaLimite = 180;
            if (severity === 'critical') slaLimite = 7;
            else if (severity === 'high') slaLimite = 30;
            else if (severity === 'medium') slaLimite = 90;
            
            const diasRestantes = slaLimite - diasDecorridos;
            if (diasRestantes > 7) stats.sla_no_prazo++;
            else if (diasRestantes >= 0) stats.sla_proximo++;
            else stats.sla_vencido++;
            
            // Status de correção
            if (vuln.mitigated) {
                stats.status_fechada++;
            } else if (vuln.under_review) {
                stats.status_validada++;
            } else if (vuln.active && !vuln.verified) {
                stats.status_aberta++;
            } else if (vuln.active) {
                stats.status_em_correcao++;
            }
            
            // Por sistema
            const sistema = vuln.test?.engagement?.product?.name || 'Não especificado';
            stats.por_sistema[sistema] = (stats.por_sistema[sistema] || 0) + 1;
            
            // CVSS médio
            const cvss = vuln.cvssv3_score || vuln.cvssv3 || 0;
            if (cvss > 0) {
                cvssTotal += parseFloat(cvss);
                cvssCount++;
            }
            
            // Tendência mensal
            const mes = dataEncontrada.toISOString().substring(0, 7); // YYYY-MM
            stats.tendencia_mensal[mes] = (stats.tendencia_mensal[mes] || 0) + 1;
        });
        
        // CVSS médio
        stats.cvss_medio = cvssCount > 0 ? (cvssTotal / cvssCount).toFixed(2) : 0;
        
        // Top 10 críticas
        stats.top_10_criticas = vulnerabilidades
            .filter(v => v.severity === 'Critical')
            .sort((a, b) => {
                const cvssA = parseFloat(a.cvssv3_score || a.cvssv3 || 0);
                const cvssB = parseFloat(b.cvssv3_score || b.cvssv3 || 0);
                return cvssB - cvssA;
            })
            .slice(0, 10)
            .map(v => ({
                titulo: v.title,
                cvss: v.cvssv3_score || v.cvssv3 || 'N/A',
                cve: v.cve || 'N/A',
                sistema: v.test?.engagement?.product?.name || 'N/A'
            }));
        
        return stats;
    }
    
    /**
     * Gerar PDF
     */
    async gerarPDF(stats, vulnerabilidades, options) {
        return new Promise((resolve, reject) => {
            try {
                // Criar diretório de relatórios se não existir
                const reportsDir = path.join(__dirname, '../reports');
                if (!fs.existsSync(reportsDir)) {
                    fs.mkdirSync(reportsDir, { recursive: true });
                }
                
                // Nome do arquivo
                const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
                const filename = `relatorio-executivo-${timestamp}.pdf`;
                const filepath = path.join(reportsDir, filename);
                
                // Criar documento PDF
                const doc = new PDFDocument({ 
                    size: 'A4', 
                    margins: { top: 50, bottom: 50, left: 50, right: 50 },
                    info: {
                        Title: 'Relatório Executivo de Vulnerabilidades',
                        Author: 'Central de Segurança Positivo S+',
                        Subject: 'Gestão de Vulnerabilidades',
                        Keywords: 'segurança, vulnerabilidades, relatório'
                    }
                });
                
                // Stream para arquivo
                const stream = fs.createWriteStream(filepath);
                doc.pipe(stream);
                
                // Gerar conteúdo
                this.gerarCapa(doc);
                this.gerarSumarioExecutivo(doc, stats);
                this.gerarEstatisticas(doc, stats);
                this.gerarGraficos(doc, stats);
                this.gerarTopCriticas(doc, stats);
                this.gerarPorSistema(doc, stats);
                this.gerarTendencias(doc, stats);
                this.gerarRecomendacoes(doc, stats);
                this.gerarRodape(doc);
                
                // Finalizar
                doc.end();
                
                stream.on('finish', () => {
                    console.log('[RELATORIO-EXEC] PDF salvo em:', filepath);
                    resolve(filepath);
                });
                
                stream.on('error', (error) => {
                    console.error('[RELATORIO-EXEC] Erro ao salvar PDF:', error);
                    reject(error);
                });
                
            } catch (error) {
                reject(error);
            }
        });
    }
    
    /**
     * Gerar capa
     */
    gerarCapa(doc) {
        doc.fontSize(28).font('Helvetica-Bold')
           .text('Relatório Executivo', 50, 200, { align: 'center' });
        
        doc.fontSize(24).font('Helvetica')
           .text('Gestão de Vulnerabilidades', 50, 250, { align: 'center' });
        
        doc.fontSize(14).font('Helvetica')
           .text('Central de Segurança Positivo S+', 50, 300, { align: 'center' });
        
        const dataAtual = new Date().toLocaleDateString('pt-BR', {
            day: '2-digit',
            month: 'long',
            year: 'numeric'
        });
        
        doc.fontSize(12).font('Helvetica')
           .text(dataAtual, 50, 350, { align: 'center' });
        
        doc.addPage();
    }
    
    /**
     * Gerar sumário executivo
     */
    gerarSumarioExecutivo(doc, stats) {
        doc.fontSize(20).font('Helvetica-Bold')
           .text('Sumário Executivo', 50, 50);
        
        doc.moveDown();
        
        doc.fontSize(12).font('Helvetica')
           .text(`Este relatório apresenta uma visão consolidada das vulnerabilidades identificadas nos sistemas da organização, com base nos dados coletados até ${new Date().toLocaleDateString('pt-BR')}.`, {
               align: 'justify'
           });
        
        doc.moveDown();
        
        doc.fontSize(14).font('Helvetica-Bold')
           .text('Destaques:', 50, doc.y);
        
        doc.moveDown(0.5);
        
        doc.fontSize(11).font('Helvetica')
           .list([
               `Total de ${stats.total.toLocaleString('pt-BR')} vulnerabilidades ativas`,
               `${stats.critica} vulnerabilidades críticas requerem atenção imediata`,
               `${stats.sla_vencido} vulnerabilidades com SLA vencido`,
               `CVSS médio: ${stats.cvss_medio}`,
               `${stats.status_fechada} vulnerabilidades já foram corrigidas`
           ], 70, doc.y);
        
        doc.addPage();
    }
    
    /**
     * Gerar estatísticas
     */
    gerarEstatisticas(doc, stats) {
        doc.fontSize(20).font('Helvetica-Bold')
           .text('Estatísticas Gerais', 50, 50);
        
        doc.moveDown();
        
        // Tabela de estatísticas
        const startY = doc.y;
        const col1X = 70;
        const col2X = 300;
        const rowHeight = 25;
        
        const dados = [
            ['Total de Vulnerabilidades', stats.total.toLocaleString('pt-BR')],
            ['Críticas', stats.critica.toLocaleString('pt-BR')],
            ['Altas', stats.alta.toLocaleString('pt-BR')],
            ['Médias', stats.media.toLocaleString('pt-BR')],
            ['Baixas', stats.baixa.toLocaleString('pt-BR')],
            ['Informativas', stats.info.toLocaleString('pt-BR')],
            ['', ''],
            ['Ativas', stats.ativas.toLocaleString('pt-BR')],
            ['Mitigadas', stats.mitigadas.toLocaleString('pt-BR')],
            ['Falso Positivo', stats.falsoPositivo.toLocaleString('pt-BR')],
            ['', ''],
            ['SLA No Prazo', `${stats.sla_no_prazo} (${Math.round(stats.sla_no_prazo/stats.total*100)}%)`],
            ['SLA Próximo Vencimento', `${stats.sla_proximo} (${Math.round(stats.sla_proximo/stats.total*100)}%)`],
            ['SLA Vencido', `${stats.sla_vencido} (${Math.round(stats.sla_vencido/stats.total*100)}%)`],
            ['', ''],
            ['CVSS Médio', stats.cvss_medio]
        ];
        
        let currentY = startY;
        
        dados.forEach((row, index) => {
            if (row[0] === '') {
                currentY += rowHeight / 2;
                return;
            }
            
            doc.fontSize(11).font('Helvetica')
               .text(row[0], col1X, currentY);
            
            doc.fontSize(11).font('Helvetica-Bold')
               .text(row[1], col2X, currentY);
            
            currentY += rowHeight;
        });
        
        doc.addPage();
    }
    
    /**
     * Gerar gráficos (texto)
     */
    gerarGraficos(doc, stats) {
        doc.fontSize(20).font('Helvetica-Bold')
           .text('Distribuição por Severidade', 50, 50);
        
        doc.moveDown();
        
        const total = stats.total || 1;
        
        // Barra de críticas
        this.desenharBarra(doc, 'Críticas', stats.critica, total, '#dc3545');
        
        // Barra de altas
        this.desenharBarra(doc, 'Altas', stats.alta, total, '#ffc107');
        
        // Barra de médias
        this.desenharBarra(doc, 'Médias', stats.media, total, '#0dcaf0');
        
        // Barra de baixas
        this.desenharBarra(doc, 'Baixas', stats.baixa, total, '#198754');
        
        doc.moveDown(2);
        
        doc.fontSize(20).font('Helvetica-Bold')
           .text('Distribuição por Status', 50, doc.y);
        
        doc.moveDown();
        
        // Barra de abertas
        this.desenharBarra(doc, 'Abertas', stats.status_aberta, total, '#dc3545');
        
        // Barra de em correção
        this.desenharBarra(doc, 'Em Correção', stats.status_em_correcao, total, '#ffc107');
        
        // Barra de validadas
        this.desenharBarra(doc, 'Validadas', stats.status_validada, total, '#0dcaf0');
        
        // Barra de fechadas
        this.desenharBarra(doc, 'Fechadas', stats.status_fechada, total, '#198754');
        
        doc.addPage();
    }
    
    /**
     * Desenhar barra
     */
    desenharBarra(doc, label, valor, total, cor) {
        const percent = Math.round((valor / total) * 100);
        const barWidth = 400;
        const barHeight = 20;
        const fillWidth = (barWidth * percent) / 100;
        
        const y = doc.y;
        
        // Label
        doc.fontSize(11).font('Helvetica')
           .text(`${label}: ${valor.toLocaleString('pt-BR')} (${percent}%)`, 70, y);
        
        doc.moveDown(0.5);
        
        // Barra de fundo
        doc.rect(70, doc.y, barWidth, barHeight)
           .fillAndStroke('#e9ecef', '#dee2e6');
        
        // Barra preenchida
        if (fillWidth > 0) {
            doc.rect(70, doc.y, fillWidth, barHeight)
               .fill(cor);
        }
        
        doc.moveDown(1.5);
    }
    
    /**
     * Gerar top 10 críticas
     */
    gerarTopCriticas(doc, stats) {
        doc.fontSize(20).font('Helvetica-Bold')
           .text('Top 10 Vulnerabilidades Críticas', 50, 50);
        
        doc.moveDown();
        
        if (stats.top_10_criticas.length === 0) {
            doc.fontSize(11).font('Helvetica')
               .text('Nenhuma vulnerabilidade crítica encontrada.', 70, doc.y);
        } else {
            stats.top_10_criticas.forEach((vuln, index) => {
                doc.fontSize(11).font('Helvetica-Bold')
                   .text(`${index + 1}. ${vuln.titulo}`, 70, doc.y, { width: 480 });
                
                doc.fontSize(10).font('Helvetica')
                   .text(`   CVSS: ${vuln.cvss} | CVE: ${vuln.cve} | Sistema: ${vuln.sistema}`, 70, doc.y, { width: 480 });
                
                doc.moveDown(0.5);
            });
        }
        
        doc.addPage();
    }
    
    /**
     * Gerar por sistema
     */
    gerarPorSistema(doc, stats) {
        doc.fontSize(20).font('Helvetica-Bold')
           .text('Vulnerabilidades por Sistema', 50, 50);
        
        doc.moveDown();
        
        const sistemas = Object.entries(stats.por_sistema)
            .sort((a, b) => b[1] - a[1])
            .slice(0, 15);
        
        sistemas.forEach(([sistema, count]) => {
            doc.fontSize(11).font('Helvetica')
               .text(`${sistema}: `, 70, doc.y, { continued: true });
            
            doc.fontSize(11).font('Helvetica-Bold')
               .text(`${count.toLocaleString('pt-BR')} vulnerabilidades`);
            
            doc.moveDown(0.3);
        });
        
        doc.addPage();
    }
    
    /**
     * Gerar tendências
     */
    gerarTendencias(doc, stats) {
        doc.fontSize(20).font('Helvetica-Bold')
           .text('Tendência Mensal', 50, 50);
        
        doc.moveDown();
        
        const meses = Object.entries(stats.tendencia_mensal)
            .sort((a, b) => a[0].localeCompare(b[0]))
            .slice(-6); // Últimos 6 meses
        
        meses.forEach(([mes, count]) => {
            const [ano, mesNum] = mes.split('-');
            const mesNome = new Date(ano, mesNum - 1).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
            
            doc.fontSize(11).font('Helvetica')
               .text(`${mesNome}: `, 70, doc.y, { continued: true });
            
            doc.fontSize(11).font('Helvetica-Bold')
               .text(`${count.toLocaleString('pt-BR')} vulnerabilidades`);
            
            doc.moveDown(0.3);
        });
        
        doc.addPage();
    }
    
    /**
     * Gerar recomendações
     */
    gerarRecomendacoes(doc, stats) {
        doc.fontSize(20).font('Helvetica-Bold')
           .text('Recomendações', 50, 50);
        
        doc.moveDown();
        
        const recomendacoes = [];
        
        if (stats.critica > 0) {
            recomendacoes.push(`Priorizar a correção das ${stats.critica} vulnerabilidades críticas identificadas, que representam risco imediato à segurança.`);
        }
        
        if (stats.sla_vencido > 0) {
            recomendacoes.push(`Atenção urgente às ${stats.sla_vencido} vulnerabilidades com SLA vencido. Estas devem ser tratadas imediatamente.`);
        }
        
        if (stats.sla_proximo > 0) {
            recomendacoes.push(`Monitorar as ${stats.sla_proximo} vulnerabilidades próximas do vencimento do SLA para evitar atrasos.`);
        }
        
        if (stats.cvss_medio > 7) {
            recomendacoes.push(`O CVSS médio de ${stats.cvss_medio} indica alta severidade geral. Recomenda-se revisar os processos de segurança.`);
        }
        
        recomendacoes.push('Implementar varreduras automatizadas regulares para identificação proativa de vulnerabilidades.');
        recomendacoes.push('Estabelecer processos de patch management para correção ágil de vulnerabilidades.');
        recomendacoes.push('Realizar treinamentos de segurança para as equipes de desenvolvimento e operações.');
        
        doc.fontSize(11).font('Helvetica')
           .list(recomendacoes, 70, doc.y, { bulletRadius: 2 });
    }
    
    /**
     * Gerar rodapé
     */
    gerarRodape(doc) {
        const pages = doc.bufferedPageRange();
        
        for (let i = 0; i < pages.count; i++) {
            doc.switchToPage(i);
            
            doc.fontSize(8).font('Helvetica')
               .text(
                   `Central de Segurança Positivo S+ | Página ${i + 1} de ${pages.count}`,
                   50,
                   doc.page.height - 50,
                   { align: 'center' }
               );
        }
    }
}

module.exports = new RelatorioExecutivoService();

