/**
 * JavaScript para o módulo Central de APIs
 */

// Inicialização
document.addEventListener('DOMContentLoaded', function() {
    carregarEstatisticas();
    configurarBusca();
});

/**
 * Carregar estatísticas da API
 */
async function carregarEstatisticas() {
    try {
        // TODO: Implementar carregamento real de estatísticas
        // Por enquanto, usa valores mock
        const stats = {
            endpoints: 24,
            tokens: 0,
            requests: 0
        };

        document.getElementById('total-endpoints').textContent = stats.endpoints;
        document.getElementById('total-tokens').textContent = stats.tokens;
        document.getElementById('total-requests').textContent = stats.requests;
    } catch (error) {
        console.error('Erro ao carregar estatísticas:', error);
    }
}

/**
 * Configurar busca de endpoints
 */
function configurarBusca() {
    const buscaInput = document.getElementById('busca-endpoint');
    if (buscaInput) {
        buscaInput.addEventListener('input', function() {
            const termo = this.value.toLowerCase();
            const items = document.querySelectorAll('.list-group-item');
            
            items.forEach(item => {
                const texto = item.textContent.toLowerCase();
                if (texto.includes(termo)) {
                    item.style.display = '';
                } else {
                    item.style.display = 'none';
                }
            });
        });
    }
}

/**
 * Gerar novo token de acesso
 */
async function gerarToken() {
    const nome = document.getElementById('token-nome').value;
    const expiracao = document.getElementById('token-expiracao').value;
    const permRead = document.getElementById('perm-read').checked;
    const permWrite = document.getElementById('perm-write').checked;
    const permDelete = document.getElementById('perm-delete').checked;

    if (!nome) {
        alert('Por favor, informe um nome para o token');
        return;
    }

    const permissoes = [];
    if (permRead) permissoes.push('read');
    if (permWrite) permissoes.push('write');
    if (permDelete) permissoes.push('delete');

    if (permissoes.length === 0) {
        alert('Por favor, selecione pelo menos uma permissão');
        return;
    }

    try {
        // TODO: Implementar geração real de token via API
        // Por enquanto, gera um token mock
        const tokenMock = gerarTokenMock();

        // Fechar modal de criação
        const modalGerar = bootstrap.Modal.getInstance(document.getElementById('modalGerarToken'));
        modalGerar.hide();

        // Exibir token gerado
        document.getElementById('token-gerado').value = tokenMock;
        const modalTokenGerado = new bootstrap.Modal(document.getElementById('modalTokenGerado'));
        modalTokenGerado.show();

        // Limpar formulário
        document.getElementById('form-gerar-token').reset();

        // Recarregar lista de tokens
        setTimeout(() => {
            if (typeof carregarTokens === 'function') {
                carregarTokens();
            }
        }, 1000);

    } catch (error) {
        console.error('Erro ao gerar token:', error);
        alert('Erro ao gerar token. Tente novamente.');
    }
}

/**
 * Gerar token mock para demonstração
 */
function gerarTokenMock() {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
    let token = 'cs_';
    for (let i = 0; i < 40; i++) {
        token += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return token;
}

/**
 * Copiar token gerado
 */
function copiarToken() {
    const input = document.getElementById('token-gerado');
    input.select();
    input.setSelectionRange(0, 99999); // Para mobile

    try {
        document.execCommand('copy');
        
        // Feedback visual
        const btn = event.target.closest('button');
        const originalHTML = btn.innerHTML;
        btn.innerHTML = '<i class="fas fa-check"></i> Copiado!';
        btn.classList.remove('btn-outline-secondary');
        btn.classList.add('btn-success');

        setTimeout(() => {
            btn.innerHTML = originalHTML;
            btn.classList.remove('btn-success');
            btn.classList.add('btn-outline-secondary');
        }, 2000);
    } catch (err) {
        alert('Erro ao copiar. Por favor, copie manualmente.');
    }
}

/**
 * Copiar Base URL
 */
function copiarBaseURL() {
    const input = document.getElementById('base-url');
    input.select();
    input.setSelectionRange(0, 99999);

    try {
        document.execCommand('copy');
        
        const btn = event.target.closest('button');
        const originalHTML = btn.innerHTML;
        btn.innerHTML = '<i class="fas fa-check"></i>';
        btn.classList.remove('btn-outline-secondary');
        btn.classList.add('btn-success');

        setTimeout(() => {
            btn.innerHTML = originalHTML;
            btn.classList.remove('btn-success');
            btn.classList.add('btn-outline-secondary');
        }, 2000);
    } catch (err) {
        alert('Erro ao copiar. Por favor, copie manualmente.');
    }
}

/**
 * Exportar funções para uso global
 */
window.gerarToken = gerarToken;
window.copiarToken = copiarToken;
window.copiarBaseURL = copiarBaseURL;

