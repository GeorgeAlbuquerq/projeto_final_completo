/**
 * Loading Interceptor - Mostra overlay de carregamento imediatamente ao navegar
 * 
 * Este script intercepta cliques em links e submissões de formulários para mostrar
 * o overlay de carregamento imediatamente, antes mesmo da requisição ser enviada.
 * Também monitora chamadas de API para manter o overlay visível durante o processamento.
 */

document.addEventListener('DOMContentLoaded', function() {
    // Verificar se já existe um overlay global para evitar duplicação
    if (document.getElementById('global-loading-overlay')) {
        return;
    }
    
    // Criar overlay de carregamento global
    const overlay = document.createElement('div');
    overlay.id = 'global-loading-overlay';
    overlay.className = 'loading-overlay';
    overlay.style.position = 'fixed';
    overlay.style.top = '0';
    overlay.style.left = '0';
    overlay.style.width = '100%';
    overlay.style.height = '100%';
    overlay.style.backgroundColor = 'rgba(0, 0, 0, 0.7)';
    overlay.style.display = 'none';
    overlay.style.justifyContent = 'center';
    overlay.style.alignItems = 'center';
    overlay.style.zIndex = '9999';
    overlay.style.color = 'white';
    overlay.style.textAlign = 'center';
    
    const spinnerContainer = document.createElement('div');
    spinnerContainer.className = 'spinner-container';
    spinnerContainer.style.backgroundColor = 'rgba(0, 0, 0, 0.8)';
    spinnerContainer.style.padding = '30px';
    spinnerContainer.style.borderRadius = '10px';
    
    const spinner = document.createElement('div');
    spinner.className = 'spinner-border text-primary';
    spinner.setAttribute('role', 'status');
    
    const loadingText = document.createElement('p');
    loadingText.className = 'mt-2';
    loadingText.id = 'loading-text';
    loadingText.textContent = 'Carregando...';
    
    const loadingSubText = document.createElement('p');
    loadingSubText.className = 'small text-muted mt-2';
    loadingSubText.id = 'loading-subtext';
    loadingSubText.textContent = 'Isso pode levar alguns segundos';
    
    const progressContainer = document.createElement('div');
    progressContainer.className = 'progress mt-3';
    progressContainer.style.height = '5px';
    progressContainer.style.width = '200px';
    
    const progressBar = document.createElement('div');
    progressBar.id = 'global-loading-progress-bar';
    progressBar.className = 'progress-bar progress-bar-striped progress-bar-animated';
    progressBar.setAttribute('role', 'progressbar');
    progressBar.style.width = '0%';
    
    progressContainer.appendChild(progressBar);
    spinnerContainer.appendChild(spinner);
    spinnerContainer.appendChild(loadingText);
    spinnerContainer.appendChild(loadingSubText);
    spinnerContainer.appendChild(progressContainer);
    overlay.appendChild(spinnerContainer);
    
    document.body.appendChild(overlay);
    
    // Variáveis para controle do overlay
    let loadingTimeout = null;
    let progressInterval = null;
    let apiCallsInProgress = 0;
    
    // Função para mostrar overlay
    function showLoadingOverlay(message = 'Carregando...', subMessage = 'Isso pode levar alguns segundos') {
        // Atualizar mensagens
        document.getElementById('loading-text').textContent = message;
        document.getElementById('loading-subtext').textContent = subMessage;
        
        // Mostrar overlay
        overlay.style.display = 'flex';
        
        // Limpar intervalos anteriores se existirem
        if (progressInterval) {
            clearInterval(progressInterval);
        }
        if (loadingTimeout) {
            clearTimeout(loadingTimeout);
        }
        
        // Iniciar animação da barra de progresso
        let progress = 0;
        progressInterval = setInterval(() => {
            progress += 1;
            if (progress > 95) {
                clearInterval(progressInterval);
                progress = 95;
            }
            progressBar.style.width = `${progress}%`;
        }, 200);
        
        // Timeout de segurança para garantir que o overlay sempre desaparece
        // Apenas se não houver chamadas de API em andamento
        loadingTimeout = setTimeout(() => {
            if (apiCallsInProgress <= 0) {
                hideLoadingOverlay();
            }
        }, 60000); // 60 segundos máximo
    }
    
    // Função para ocultar overlay
    function hideLoadingOverlay() {
        overlay.style.display = 'none';
        if (progressInterval) {
            clearInterval(progressInterval);
            progressInterval = null;
        }
        if (loadingTimeout) {
            clearTimeout(loadingTimeout);
            loadingTimeout = null;
        }
        progressBar.style.width = '0%';
    }
    
    // Interceptar XMLHttpRequest para monitorar chamadas de API
    const originalXHROpen = XMLHttpRequest.prototype.open;
    const originalXHRSend = XMLHttpRequest.prototype.send;
    
    XMLHttpRequest.prototype.open = function() {
        this._url = arguments[1]; // Salvar URL para uso posterior
        return originalXHROpen.apply(this, arguments);
    };
    
    XMLHttpRequest.prototype.send = function() {
        // Verificar se é uma chamada para a API do DefectDojo
        if (this._url && this._url.includes('endpoints/')) {
            apiCallsInProgress++;
            
            // Atualizar mensagem do overlay para mostrar que está processando endpoints
            document.getElementById('loading-text').textContent = 'Processando endpoints...';
            document.getElementById('loading-subtext').textContent = 'Carregando dados de vulnerabilidades';
            
            // Garantir que o overlay esteja visível
            if (overlay.style.display !== 'flex') {
                showLoadingOverlay('Processando endpoints...', 'Carregando dados de vulnerabilidades');
            }
            
            // Interceptar quando a requisição terminar
            this.addEventListener('loadend', function() {
                apiCallsInProgress--;
                
                // Se não houver mais chamadas em andamento, ocultar overlay após um pequeno delay
                if (apiCallsInProgress <= 0) {
                    setTimeout(() => {
                        if (apiCallsInProgress <= 0) {
                            hideLoadingOverlay();
                        }
                    }, 500);
                }
            });
        }
        
        return originalXHRSend.apply(this, arguments);
    };
    
    // Interceptar fetch para monitorar chamadas de API (alternativa moderna ao XMLHttpRequest)
    const originalFetch = window.fetch;
    window.fetch = function() {
        const url = arguments[0];
        
        // Verificar se é uma chamada para a API do DefectDojo
        if (typeof url === 'string' && url.includes('endpoints/')) {
            apiCallsInProgress++;
            
            // Atualizar mensagem do overlay para mostrar que está processando endpoints
            document.getElementById('loading-text').textContent = 'Processando endpoints...';
            document.getElementById('loading-subtext').textContent = 'Carregando dados de vulnerabilidades';
            
            // Garantir que o overlay esteja visível
            if (overlay.style.display !== 'flex') {
                showLoadingOverlay('Processando endpoints...', 'Carregando dados de vulnerabilidades');
            }
            
            // Interceptar quando a requisição terminar
            return originalFetch.apply(this, arguments)
                .then(response => {
                    apiCallsInProgress--;
                    
                    // Se não houver mais chamadas em andamento, ocultar overlay após um pequeno delay
                    if (apiCallsInProgress <= 0) {
                        setTimeout(() => {
                            if (apiCallsInProgress <= 0) {
                                hideLoadingOverlay();
                            }
                        }, 500);
                    }
                    
                    return response;
                })
                .catch(error => {
                    apiCallsInProgress--;
                    
                    // Se não houver mais chamadas em andamento, ocultar overlay após um pequeno delay
                    if (apiCallsInProgress <= 0) {
                        setTimeout(() => {
                            if (apiCallsInProgress <= 0) {
                                hideLoadingOverlay();
                            }
                        }, 500);
                    }
                    
                    throw error;
                });
        }
        
        return originalFetch.apply(this, arguments);
    };
    
    // Interceptar cliques em links específicos
    const vulnerabilidadesLinks = [
        '/vulnerabilidades/por-host',
        '/vulnerabilidades/por-endpoint',
        '/vulnerabilidades/por-host-direct',
        '/vulnerabilidades/por-endpoint-direct'
    ];
    
    // Função para verificar se um link corresponde a qualquer um dos padrões
    function matchesAnyPattern(href) {
        return vulnerabilidadesLinks.some(link => href.includes(link));
    }
    
    // Mostrar overlay imediatamente na página de vulnerabilidades por host
    if (window.location.pathname.includes('/vulnerabilidades/por-host-direct')) {
        console.log('Página de vulnerabilidades por host detectada, mostrando overlay imediatamente');
        showLoadingOverlay('Carregando vulnerabilidades por host...', 'Isso pode levar alguns segundos');
        
        // Adicionar um observador de mutação para detectar quando os endpoints começam a ser carregados
        const observer = new MutationObserver(function(mutations) {
            mutations.forEach(function(mutation) {
                if (mutation.type === 'childList' && mutation.addedNodes.length > 0) {
                    // Verificar se algum texto na página contém "endpoints"
                    const pageText = document.body.innerText;
                    if (pageText.includes('endpoints/')) {
                        showLoadingOverlay('Processando endpoints...', 'Carregando dados de vulnerabilidades');
                    }
                }
            });
        });
        
        // Configurar o observador para monitorar todo o documento
        observer.observe(document.body, { childList: true, subtree: true });
    }
    
    // Interceptar todos os cliques em links
    document.addEventListener('click', function(e) {
        // Verificar se o clique foi em um link
        let target = e.target;
        while (target && target.tagName !== 'A') {
            target = target.parentNode;
            if (!target || target === document) {
                return;
            }
        }
        
        // Se for um link para as páginas de vulnerabilidades, mostrar overlay
        if (target.tagName === 'A') {
            const href = target.getAttribute('href');
            if (href && matchesAnyPattern(href)) {
                console.log('Interceptando navegação para:', href);
                
                // Mostrar overlay com mensagem específica
                const isHost = href.includes('host');
                const message = isHost ? 
                    'Carregando vulnerabilidades por host...' : 
                    'Carregando vulnerabilidades por endpoint...';
                
                showLoadingOverlay(message, 'Isso pode levar alguns segundos');
                
                // Não prevenir o comportamento padrão para permitir a navegação
            }
        }
    });
    
    // Adicionar interceptor para todos os links com classe nav-link-with-loading
    document.addEventListener('click', function(e) {
        let target = e.target;
        while (target && target.tagName !== 'A') {
            target = target.parentNode;
            if (!target || target === document) {
                return;
            }
        }
        
        if (target.tagName === 'A' && target.classList.contains('nav-link-with-loading')) {
            console.log('Interceptando navegação com classe nav-link-with-loading:', target.getAttribute('href'));
            showLoadingOverlay('Carregando...', 'Isso pode levar alguns segundos');
        }
    });
    
    // Adicionar interceptor para links específicos via jQuery (se disponível)
    if (typeof $ !== 'undefined') {
        $(document).on('click', 'a.nav-link-with-loading', function() {
            showLoadingOverlay('Carregando...', 'Isso pode levar alguns segundos');
        });
        
        $(document).on('click', 'a[href*="/vulnerabilidades/por-host"], a[href*="/vulnerabilidades/por-endpoint"], a[href*="/vulnerabilidades/por-host-direct"], a[href*="/vulnerabilidades/por-endpoint-direct"]', function() {
            const isHost = $(this).attr('href').includes('host');
            const message = isHost ? 
                'Carregando vulnerabilidades por host...' : 
                'Carregando vulnerabilidades por endpoint...';
            
            showLoadingOverlay(message, 'Isso pode levar alguns segundos');
        });
    }
    
    // Verificar se estamos em uma página de vulnerabilidades e mostrar overlay imediatamente
    const currentPath = window.location.pathname;
    if (matchesAnyPattern(currentPath)) {
        const isHost = currentPath.includes('host');
        const message = isHost ? 
            'Carregando vulnerabilidades por host...' : 
            'Carregando vulnerabilidades por endpoint...';
        
        // Mostrar overlay imediatamente, pois a página está carregando
        showLoadingOverlay(message, 'Isso pode levar alguns segundos');
    }
    
    // Ocultar overlays locais para evitar duplicidade
    window.addEventListener('load', function() {
        // Ocultar qualquer overlay local após o carregamento completo da página
        const localOverlays = document.querySelectorAll('.loading-overlay:not(#global-loading-overlay)');
        localOverlays.forEach(function(localOverlay) {
            localOverlay.style.display = 'none';
        });
    });
});
