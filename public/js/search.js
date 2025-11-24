/**
 * Script para funcionalidade da barra de busca
 */
document.addEventListener('DOMContentLoaded', function() {
    const searchInput = document.getElementById('searchInput');
    const searchSuggestions = document.getElementById('searchSuggestions');
    
    if (!searchInput || !searchSuggestions) return;
    
    // Função para obter sugestões de busca
    function getSuggestions(query) {
        if (!query || query.length < 2) {
            searchSuggestions.style.display = 'none';
            return;
        }
        
        // Fazer requisição AJAX para obter sugestões
        fetch(`/search/sugestoes?q=${encodeURIComponent(query)}`)
            .then(response => response.json())
            .then(data => {
                if (data.length > 0) {
                    // Limpar e preencher o dropdown de sugestões
                    searchSuggestions.innerHTML = '';
                    data.forEach(suggestion => {
                        const link = document.createElement('a');
                        link.href = `/search?q=${encodeURIComponent(suggestion)}`;
                        link.textContent = suggestion;
                        link.className = 'dropdown-item';
                        searchSuggestions.appendChild(link);
                    });
                    searchSuggestions.style.display = 'block';
                } else {
                    searchSuggestions.style.display = 'none';
                }
            })
            .catch(error => {
                console.error('Erro ao obter sugestões:', error);
                searchSuggestions.style.display = 'none';
            });
    }
    
    // Evento de input para buscar sugestões
    let debounceTimer;
    searchInput.addEventListener('input', function() {
        clearTimeout(debounceTimer);
        debounceTimer = setTimeout(() => {
            getSuggestions(this.value);
        }, 300);
    });
    
    // Fechar sugestões ao clicar fora
    document.addEventListener('click', function(event) {
        if (!searchInput.contains(event.target) && !searchSuggestions.contains(event.target)) {
            searchSuggestions.style.display = 'none';
        }
    });
    
    // Fechar sugestões ao pressionar Escape
    searchInput.addEventListener('keydown', function(event) {
        if (event.key === 'Escape') {
            searchSuggestions.style.display = 'none';
        }
    });
});
