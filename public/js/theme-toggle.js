// Lógica para alternar tema claro/escuro

document.addEventListener("DOMContentLoaded", () => {
    const themeToggle = document.getElementById("theme-toggle");
    const htmlElement = document.documentElement; // Adicionado para referenciar o elemento HTML
    const body = document.body;
    
    // Flag para controlar se o gráfico está sendo inicializado
    let isChartInitializing = false;

    // Função para aplicar o tema
    const applyTheme = (theme) => {
        if (theme === "dark") {
            htmlElement.classList.add("dark-theme"); // Aplicar ao HTML
            body.classList.add("dark-theme");
            
            // Forçar aplicação de estilos para cards de vulnerabilidade
            const cards = document.querySelectorAll('.card-summary');
            cards.forEach(card => {
                if (card.classList.contains('card-summary-total')) {
                    card.style.setProperty('background-color', '#0d6efd', 'important');
                    card.style.setProperty('color', 'white', 'important');
                } else if (card.classList.contains('card-summary-critical')) {
                    card.style.setProperty('background-color', '#dc3545', 'important');
                    card.style.setProperty('color', 'white', 'important');
                } else if (card.classList.contains('card-summary-high')) {
                    card.style.setProperty('background-color', '#fd7e14', 'important');
                    card.style.setProperty('color', 'white', 'important');
                } else if (card.classList.contains('card-summary-medium')) {
                    card.style.setProperty('background-color', '#ffc107', 'important');
                    card.style.setProperty('color', '#212529', 'important');
                } else if (card.classList.contains('card-summary-low')) {
                    card.style.setProperty('background-color', '#20c997', 'important');
                    card.style.setProperty('color', 'white', 'important');
                } else if (card.classList.contains('card-summary-info')) {
                    card.style.setProperty('background-color', '#0dcaf0', 'important');
                    card.style.setProperty('color', 'white', 'important');
                } else if (card.classList.contains('card-summary-neutral')) {
                    card.style.setProperty('background-color', '#6c757d', 'important');
                    card.style.setProperty('color', 'white', 'important');
                }
                
                // Garantir que todos os textos dentro do card tenham a cor correta
                const textElements = card.querySelectorAll('h1, h2, h3, p');
                textElements.forEach(el => {
                    el.style.setProperty('color', 'inherit', 'important');
                });
            });
            
            if (themeToggle) {
                themeToggle.innerHTML = 
                    '<i class="fas fa-sun"></i> Tema Claro';
            }
        } else {
            htmlElement.classList.remove("dark-theme"); // Remover do HTML
            body.classList.remove("dark-theme");
            
            // Remover estilos inline dos cards
            const cards = document.querySelectorAll('.card-summary');
            cards.forEach(card => {
                card.style.removeProperty('background-color');
                card.style.removeProperty('color');
                
                const textElements = card.querySelectorAll('h1, h2, h3, p');
                textElements.forEach(el => {
                    el.style.removeProperty('color');
                });
            });
            
            if (themeToggle) {
                themeToggle.innerHTML = 
                    '<i class="fas fa-moon"></i> Tema Escuro';
            }
        }
        
        // Disparar evento de mudança de tema para outros scripts
        const themeChangedEvent = new CustomEvent('themeChanged', { 
            detail: { theme: theme } 
        });
        document.dispatchEvent(themeChangedEvent);
    };

    // Verificar tema salvo no localStorage ou preferência do sistema
    let currentTheme = localStorage.getItem("theme") || "dark"; // Definir dark como padrão
    // const prefersDark = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;
    // let currentTheme = localStorage.getItem("theme") || (prefersDark ? "dark" : "light");
    
    applyTheme(currentTheme);

    // Event listener para o botão de alternância
    if (themeToggle) {
        themeToggle.addEventListener("click", () => {
            currentTheme = body.classList.contains("dark-theme") ? "light" : "dark";
            localStorage.setItem("theme", currentTheme);
            applyTheme(currentTheme);
        });
    }
});
