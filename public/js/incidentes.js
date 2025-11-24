/**
 * JavaScript para funcionalidades do módulo de Incidentes de Segurança Cibernética
 */

// Função para carregar estatísticas
async function carregarEstatisticas() {
    try {
        const response = await fetch('/api/incidentes/estatisticas');
        const stats = await response.json();
        
        // Atualizar elementos da página com estatísticas
        if (document.getElementById('total-incidentes')) {
            document.getElementById('total-incidentes').textContent = stats.total;
        }
        if (document.getElementById('incidentes-abertos')) {
            document.getElementById('incidentes-abertos').textContent = stats.abertos;
        }
        if (document.getElementById('incidentes-resolvidos')) {
            document.getElementById('incidentes-resolvidos').textContent = stats.resolvidos;
        }
        
        return stats;
    } catch (error) {
        console.error('Erro ao carregar estatísticas:', error);
    }
}

// Função para filtrar incidentes
function filtrarIncidentes() {
    const form = document.getElementById('filtrosForm');
    if (form) {
        form.submit();
    }
}

// Função para limpar filtros
function limparFiltros() {
    const form = document.getElementById('filtrosForm');
    if (form) {
        form.reset();
        form.submit();
    }
}

// Função para confirmar exclusão
function confirmarExclusao(numeroIncidente) {
    return confirm(`Tem certeza que deseja excluir o incidente ${numeroIncidente}? Esta ação não pode ser desfeita.`);
}

// Função para adicionar item dinamicamente (IOCs, evidências, etc.)
function adicionarItem(tipo) {
    const container = document.getElementById(`${tipo}-container`);
    if (!container) return;
    
    const template = document.getElementById(`${tipo}-template`);
    if (!template) return;
    
    const clone = template.content.cloneNode(true);
    container.appendChild(clone);
}

// Função para remover item
function removerItem(button) {
    const item = button.closest('.item-dinamico');
    if (item) {
        item.remove();
    }
}

// Função para validar formulário de novo incidente
function validarFormularioIncidente(form) {
    const titulo = form.querySelector('#titulo');
    const descricao = form.querySelector('#descricao');
    const dataIncidente = form.querySelector('#dataIncidente');
    const sistemaNome = form.querySelector('#sistemaAfetado_nome');
    const tipoAtaque = form.querySelector('#tipoAtaque_categoria');
    
    let erros = [];
    
    if (!titulo || titulo.value.trim() === '') {
        erros.push('O título do incidente é obrigatório.');
    }
    
    if (!descricao || descricao.value.trim() === '') {
        erros.push('A descrição do incidente é obrigatória.');
    }
    
    if (!dataIncidente || dataIncidente.value === '') {
        erros.push('A data/hora do incidente é obrigatória.');
    }
    
    if (!sistemaNome || sistemaNome.value.trim() === '') {
        erros.push('O nome do sistema/serviço afetado é obrigatório.');
    }
    
    if (!tipoAtaque || tipoAtaque.value === '') {
        erros.push('A categoria do ataque é obrigatória.');
    }
    
    // Verificar se pelo menos um pilar foi selecionado
    const pilares = form.querySelectorAll('input[name="tipoAtaque[pilarAfetado][]"]:checked');
    if (pilares.length === 0) {
        erros.push('Selecione pelo menos um pilar de SI afetado.');
    }
    
    if (erros.length > 0) {
        alert('Por favor, corrija os seguintes erros:\n\n' + erros.join('\n'));
        return false;
    }
    
    return true;
}

// Função para formatar data
function formatarData(dataString) {
    const data = new Date(dataString);
    return data.toLocaleString('pt-BR');
}

// Função para calcular tempo decorrido
function calcularTempoDecorrido(dataInicio) {
    const inicio = new Date(dataInicio);
    const agora = new Date();
    const diff = agora - inicio;
    
    const minutos = Math.floor(diff / 60000);
    const horas = Math.floor(minutos / 60);
    const dias = Math.floor(horas / 24);
    
    if (dias > 0) {
        return `${dias} dia(s) ${horas % 24} hora(s)`;
    } else if (horas > 0) {
        return `${horas} hora(s) ${minutos % 60} minuto(s)`;
    } else {
        return `${minutos} minuto(s)`;
    }
}

// Função para atualizar tempo em tempo real
function atualizarTemposDecorridos() {
    const elementos = document.querySelectorAll('.tempo-decorrido');
    elementos.forEach(elemento => {
        const dataInicio = elemento.dataset.dataInicio;
        if (dataInicio) {
            elemento.textContent = calcularTempoDecorrido(dataInicio);
        }
    });
}

// Função para exportar incidente para PDF (placeholder)
async function exportarPDF(incidenteId) {
    try {
        const response = await fetch(`/api/incidentes/${incidenteId}/exportar-pdf`, {
            method: 'POST'
        });
        
        if (response.ok) {
            const blob = await response.blob();
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `incidente-${incidenteId}.pdf`;
            document.body.appendChild(a);
            a.click();
            window.URL.revokeObjectURL(url);
            document.body.removeChild(a);
        } else {
            alert('Erro ao exportar PDF');
        }
    } catch (error) {
        console.error('Erro ao exportar PDF:', error);
        alert('Erro ao exportar PDF');
    }
}

// Função para buscar incidentes via API
async function buscarIncidentes(filtros = {}) {
    try {
        const params = new URLSearchParams(filtros);
        const response = await fetch(`/api/incidentes?${params}`);
        const incidentes = await response.json();
        return incidentes;
    } catch (error) {
        console.error('Erro ao buscar incidentes:', error);
        return [];
    }
}

// Função para atualizar badge de status
function atualizarBadgeStatus(status) {
    const badges = {
        'aberto': 'primary',
        'em_analise': 'info',
        'contido': 'warning',
        'resolvido': 'success',
        'fechado': 'dark'
    };
    
    return badges[status] || 'secondary';
}

// Função para atualizar badge de prioridade
function atualizarBadgePrioridade(prioridade) {
    const badges = {
        'critica': 'danger',
        'alta': 'warning',
        'media': 'info',
        'baixa': 'secondary'
    };
    
    return badges[prioridade] || 'secondary';
}

// Inicialização quando o DOM estiver pronto
document.addEventListener('DOMContentLoaded', function() {
    // Validar formulário de novo incidente
    const formNovoIncidente = document.getElementById('formNovoIncidente');
    if (formNovoIncidente) {
        formNovoIncidente.addEventListener('submit', function(e) {
            if (!validarFormularioIncidente(this)) {
                e.preventDefault();
            }
        });
    }
    
    // Atualizar tempos decorridos a cada minuto
    if (document.querySelectorAll('.tempo-decorrido').length > 0) {
        setInterval(atualizarTemposDecorridos, 60000);
        atualizarTemposDecorridos(); // Executar imediatamente
    }
    
    // Carregar estatísticas se houver elementos na página
    if (document.getElementById('total-incidentes')) {
        carregarEstatisticas();
    }
    
    // Adicionar event listeners para botões de filtro
    const btnFiltrar = document.getElementById('btnFiltrar');
    if (btnFiltrar) {
        btnFiltrar.addEventListener('click', filtrarIncidentes);
    }
    
    const btnLimparFiltros = document.getElementById('btnLimparFiltros');
    if (btnLimparFiltros) {
        btnLimparFiltros.addEventListener('click', limparFiltros);
    }
    
    // Tooltips do Bootstrap
    const tooltipTriggerList = [].slice.call(document.querySelectorAll('[data-bs-toggle="tooltip"]'));
    tooltipTriggerList.map(function (tooltipTriggerEl) {
        return new bootstrap.Tooltip(tooltipTriggerEl);
    });
});

// Exportar funções para uso global
window.incidentes = {
    carregarEstatisticas,
    filtrarIncidentes,
    limparFiltros,
    confirmarExclusao,
    adicionarItem,
    removerItem,
    validarFormularioIncidente,
    formatarData,
    calcularTempoDecorrido,
    exportarPDF,
    buscarIncidentes,
    atualizarBadgeStatus,
    atualizarBadgePrioridade
};

