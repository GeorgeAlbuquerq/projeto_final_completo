/**
 * Script para funcionalidades do Dashboard
 */
document.addEventListener('DOMContentLoaded', function() {
    // Inicializar gráficos se os elementos existirem
    if (document.getElementById('vulnerabilidadesChart') && document.getElementById('statusChart')) {
        // Dados para os gráficos (podem ser substituídos por dados dinâmicos)
        const vulnerabilidadesData = {
            labels: ['Críticas', 'Altas', 'Médias', 'Baixas'],
            datasets: [{
                data: [4, 8, 15, 7],
                backgroundColor: ['#e74a3b', '#f6c23e', '#36b9cc', '#1cc88a'],
                hoverBackgroundColor: ['#be3c30', '#daa520', '#2c9fad', '#169b6b'],
                hoverBorderColor: "rgba(234, 236, 244, 1)",
            }]
        };
        
        const statusData = {
            labels: ['Abertas', 'Fechadas'],
            datasets: [{
                data: [25, 9],
                backgroundColor: ['#e74a3b', '#1cc88a'],
                hoverBackgroundColor: ['#be3c30', '#169b6b'],
                hoverBorderColor: "rgba(234, 236, 244, 1)",
            }]
        };
        
        // Configuração dos gráficos
        const vulnerabilidadesChart = new Chart(document.getElementById("vulnerabilidadesChart"), {
            type: 'doughnut',
            data: vulnerabilidadesData,
            options: {
                maintainAspectRatio: false,
                animation: {
                    duration: 0  // Desabilitar animações para melhor performance
                },
                tooltips: {
                    backgroundColor: "rgb(255,255,255)",
                    bodyFontColor: "#858796",
                    borderColor: '#dddfeb',
                    borderWidth: 1,
                    xPadding: 15,
                    yPadding: 15,
                    displayColors: false,
                    caretPadding: 10,
                },
                legend: {
                    display: false
                },
                cutoutPercentage: 80,
            },
        });
        
        const statusChart = new Chart(document.getElementById("statusChart"), {
            type: 'doughnut',
            data: statusData,
            options: {
                maintainAspectRatio: false,
                animation: {
                    duration: 0  // Desabilitar animações para melhor performance
                },
                tooltips: {
                    backgroundColor: "rgb(255,255,255)",
                    bodyFontColor: "#858796",
                    borderColor: '#dddfeb',
                    borderWidth: 1,
                    xPadding: 15,
                    yPadding: 15,
                    displayColors: false,
                    caretPadding: 10,
                },
                legend: {
                    display: false
                },
                cutoutPercentage: 80,
            },
        });
    }
    
    // Inicializar gráfico temporal se o elemento existir
    if (document.getElementById('vulnerabilidadesTempoChart')) {
        const ctx = document.getElementById('vulnerabilidadesTempoChart').getContext('2d');
        
        // Obter dados do gráfico temporal do elemento data
        let graficoTemporalData;
        try {
            const graficoTemporalElement = document.getElementById('graficoTemporalData');
            if (graficoTemporalElement) {
                graficoTemporalData = JSON.parse(graficoTemporalElement.textContent);
                console.log("Dados do gráfico temporal carregados:", graficoTemporalData);
            }
        } catch (e) {
            console.error("Erro ao parsear dados do gráfico temporal:", e);
            graficoTemporalData = null;
        }
        
        // Usar dados do elemento ou dados padrão
        const labels = graficoTemporalData?.labels || ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
        
        // Configurar datasets
        const datasets = [];
        
        // Dataset para vulnerabilidades críticas
        datasets.push({
            label: 'Críticas',
            data: graficoTemporalData?.dados?.criticas || [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
            backgroundColor: 'rgba(231, 74, 59, 0.05)',
            borderColor: 'rgba(231, 74, 59, 1)',
            pointBackgroundColor: 'rgba(231, 74, 59, 1)',
            pointBorderColor: '#fff',
            pointHoverBackgroundColor: '#fff',
            pointHoverBorderColor: 'rgba(231, 74, 59, 1)',
            borderWidth: 2,
            fill: false
        });
        
        // Dataset para vulnerabilidades altas
        datasets.push({
            label: 'Altas',
            data: graficoTemporalData?.dados?.altas || [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
            backgroundColor: 'rgba(246, 194, 62, 0.05)',
            borderColor: 'rgba(246, 194, 62, 1)',
            pointBackgroundColor: 'rgba(246, 194, 62, 1)',
            pointBorderColor: '#fff',
            pointHoverBackgroundColor: '#fff',
            pointHoverBorderColor: 'rgba(246, 194, 62, 1)',
            borderWidth: 2,
            fill: false
        });
        
        // Dataset para vulnerabilidades médias
        datasets.push({
            label: 'Médias',
            data: graficoTemporalData?.dados?.medias || [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
            backgroundColor: 'rgba(54, 185, 204, 0.05)',
            borderColor: 'rgba(54, 185, 204, 1)',
            pointBackgroundColor: 'rgba(54, 185, 204, 1)',
            pointBorderColor: '#fff',
            pointHoverBackgroundColor: '#fff',
            pointHoverBorderColor: 'rgba(54, 185, 204, 1)',
            borderWidth: 2,
            fill: false
        });
        
        // Dataset para vulnerabilidades baixas
        datasets.push({
            label: 'Baixas',
            data: graficoTemporalData?.dados?.baixas || [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
            backgroundColor: 'rgba(28, 200, 138, 0.05)',
            borderColor: 'rgba(28, 200, 138, 1)',
            pointBackgroundColor: 'rgba(28, 200, 138, 1)',
            pointBorderColor: '#fff',
            pointHoverBackgroundColor: '#fff',
            pointHoverBorderColor: 'rgba(28, 200, 138, 1)',
            borderWidth: 2,
            fill: false
        });
        
        // Dataset para vulnerabilidades informativas
        datasets.push({
            label: 'Informativas',
            data: graficoTemporalData?.dados?.info || [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
            backgroundColor: 'rgba(78, 115, 223, 0.05)',
            borderColor: 'rgba(78, 115, 223, 1)',
            pointBackgroundColor: 'rgba(78, 115, 223, 1)',
            pointBorderColor: '#fff',
            pointHoverBackgroundColor: '#fff',
            pointHoverBorderColor: 'rgba(78, 115, 223, 1)',
            borderWidth: 2,
            fill: false
        });
        
        // Configuração do gráfico temporal
        window.vulnerabilidadesTempoChart = new Chart(ctx, {
            type: 'line',
            data: {
                labels: labels,
                datasets: datasets
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                animation: {
                    duration: 0  // Desabilitar animações para melhor performance
                },
                scales: {
                    xAxes: [{
                        gridLines: {
                            display: false,
                            drawBorder: false
                        },
                        ticks: {
                            maxTicksLimit: 12
                        }
                    }],
                    yAxes: [{
                        ticks: {
                            beginAtZero: true,
                            padding: 10
                        },
                        gridLines: {
                            color: "rgb(234, 236, 244)",
                            zeroLineColor: "rgb(234, 236, 244)",
                            drawBorder: false,
                            borderDash: [2],
                            zeroLineBorderDash: [2]
                        }
                    }]
                },
                legend: {
                    display: true,
                    position: 'top'
                },
                tooltips: {
                    backgroundColor: "rgb(255,255,255)",
                    bodyFontColor: "#858796",
                    titleMarginBottom: 10,
                    titleFontColor: '#6e707e',
                    titleFontSize: 14,
                    borderColor: '#dddfeb',
                    borderWidth: 1,
                    xPadding: 15,
                    yPadding: 15,
                    displayColors: false,
                    intersect: false,
                    mode: 'index',
                    caretPadding: 10
                }
            }
        });
        
        // Esconder o indicador de carregamento quando o gráfico estiver pronto
        const loadingElement = document.getElementById('chart-loading');
        if (loadingElement) {
            loadingElement.style.display = 'none';
        }
    }
    
    // Esconder overlay de carregamento quando a página estiver pronta
    const loadingOverlay = document.getElementById('loading-overlay');
    if (loadingOverlay) {
        loadingOverlay.style.display = 'none';
    }
});
