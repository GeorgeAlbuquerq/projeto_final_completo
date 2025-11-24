/**
 * JavaScript para funcionalidade da Lista de Workflows
 */

// Estado global da lista
let workflowsLista = [];
let filtrosLista = {
    status: '',
    prioridade: '',
    grupo: '',
    prazo: '',
    busca: ''
};
let paginaAtual = 1;
const itensPorPagina = 10;

// Inicialização quando a tab de lista é ativada
document.addEventListener('DOMContentLoaded', function() {
    const listaTab = document.getElementById('lista-tab');
    if (listaTab) {
        listaTab.addEventListener('shown.bs.tab', function() {
            if (workflowsLista.length === 0) {
                carregarWorkflowsLista();
            }
        });
    }

    configurarFiltrosLista();
});

/**
 * Carregar workflows para a lista
 */
async function carregarWorkflowsLista() {
    try {
        const response = await fetch('/api/workflows');
        const data = await response.json();
        
        if (data.sucesso) {
            workflowsLista = data.workflows || [];
            renderizarLista();
        } else {
            console.error('Erro ao carregar workflows:', data.erro);
        }
    } catch (error) {
        console.error('Erro na requisição:', error);
    }
}

/**
 * Renderizar tabela de workflows
 */
function renderizarLista() {
    const tbody = document.getElementById('workflows-tbody');
    if (!tbody) return;

    // Filtrar workflows
    const workflowsFiltrados = filtrarWorkflowsLista(workflowsLista);

    // Paginar
    const inicio = (paginaAtual - 1) * itensPorPagina;
    const fim = inicio + itensPorPagina;
    const workflowsPaginados = workflowsFiltrados.slice(inicio, fim);

    // Limpar tbody
    tbody.innerHTML = '';

    if (workflowsPaginados.length === 0) {
        tbody.innerHTML = `
            <tr>
                <td colspan="7" class="text-center text-muted py-4">
                    Nenhum workflow encontrado
                </td>
            </tr>
        `;
        return;
    }

    // Renderizar linhas
    workflowsPaginados.forEach(workflow => {
        tbody.appendChild(criarLinhaTabela(workflow));
    });

    // Renderizar paginação
    renderizarPaginacao(workflowsFiltrados.length);
}

/**
 * Criar linha da tabela
 */
function criarLinhaTabela(workflow) {
    const tr = document.createElement('tr');

    // Número do workflow
    const numeroWorkflow = workflow.numeroWorkflow || `WF-${workflow._id.substring(0, 6).toUpperCase()}`;

    // Mapear estado para status legível
    const statusMap = {
        '1': { texto: 'Triagem', classe: 'primary' },
        '2': { texto: 'Em Correção', classe: 'warning' },
        '3': { texto: 'Em Validação', classe: 'info' },
        '4': { texto: 'Concluído', classe: 'success' }
    };
    const statusInfo = statusMap[workflow.estadoAtual] || { texto: 'Desconhecido', classe: 'secondary' };

    // Cor da prioridade
    const prioridadeMap = {
        'critica': { texto: 'Crítica', classe: 'danger' },
        'alta': { texto: 'Alta', classe: 'warning' },
        'media': { texto: 'Média', classe: 'info' },
        'baixa': { texto: 'Baixa', classe: 'success' }
    };
    const prioridadeInfo = prioridadeMap[workflow.prioridade || 'media'];

    // Calcular prazo
    const prazoInfo = calcularPrazoLista(workflow.prazoEstimado);

    tr.innerHTML = `
        <td>
            <strong>${numeroWorkflow}</strong>
        </td>
        <td>
            <div class="fw-semibold">${workflow.vulnerabilidadeNome || 'Vulnerabilidade'}</div>
            <small class="text-muted">
                <i class="fas fa-server me-1"></i>
                ${workflow.hostNome || workflow.hostId || 'N/A'}
            </small>
        </td>
        <td>
            <span class="badge bg-${statusInfo.classe}">${statusInfo.texto}</span>
        </td>
        <td>
            <span class="badge bg-${prioridadeInfo.classe}">${prioridadeInfo.texto}</span>
        </td>
        <td>
            <i class="fas fa-users me-1"></i>
            ${workflow.grupoResponsavelAtual || 'Não atribuído'}
        </td>
        <td>
            <span class="badge ${prazoInfo.classe}">
                <i class="fas fa-clock me-1"></i>
                ${prazoInfo.texto}
            </span>
        </td>
        <td>
            <div class="btn-group btn-group-sm" role="group">
                <a href="/workflows/${workflow._id}" class="btn btn-outline-primary" title="Ver detalhes">
                    <i class="fas fa-eye"></i>
                </a>
                <button class="btn btn-outline-success" onclick="avancarWorkflow('${workflow._id}')" title="Avançar">
                    <i class="fas fa-arrow-right"></i>
                </button>
            </div>
        </td>
    `;

    return tr;
}

/**
 * Calcular informações do prazo para a lista
 */
function calcularPrazoLista(prazoEstimado) {
    if (!prazoEstimado) {
        return {
            texto: 'Sem prazo',
            classe: 'bg-secondary'
        };
    }

    const agora = new Date();
    const prazo = new Date(prazoEstimado);
    const diff = prazo - agora;
    const dias = Math.ceil(diff / (1000 * 60 * 60 * 24));

    if (dias < 0) {
        return {
            texto: `${Math.abs(dias)}d atrasado`,
            classe: 'bg-danger'
        };
    } else if (dias === 0) {
        return {
            texto: 'Vence hoje',
            classe: 'bg-warning text-dark'
        };
    } else if (dias <= 3) {
        return {
            texto: `${dias} dia(s)`,
            classe: 'bg-warning text-dark'
        };
    } else {
        return {
            texto: `${dias} dia(s)`,
            classe: 'bg-secondary'
        };
    }
}

/**
 * Filtrar workflows da lista
 */
function filtrarWorkflowsLista(workflows) {
    return workflows.filter(workflow => {
        // Filtro de status
        if (filtrosLista.status) {
            const statusMap = {
                'triagem': '1',
                'correcao': '2',
                'validacao': '3',
                'concluido': '4'
            };
            if (workflow.estadoAtual !== statusMap[filtrosLista.status]) {
                return false;
            }
        }

        // Filtro de prioridade
        if (filtrosLista.prioridade && workflow.prioridade !== filtrosLista.prioridade) {
            return false;
        }

        // Filtro de grupo
        if (filtrosLista.grupo && workflow.grupoResponsavelAtual !== filtrosLista.grupo) {
            return false;
        }

        // Filtro de prazo
        if (filtrosLista.prazo && workflow.prazoEstimado) {
            const prazoInfo = calcularPrazoLista(workflow.prazoEstimado);
            if (filtrosLista.prazo === 'atrasado' && !prazoInfo.classe.includes('danger')) {
                return false;
            }
            if (filtrosLista.prazo === 'hoje' && !prazoInfo.texto.includes('hoje')) {
                return false;
            }
            if (filtrosLista.prazo === 'semana') {
                const diff = new Date(workflow.prazoEstimado) - new Date();
                const dias = Math.ceil(diff / (1000 * 60 * 60 * 24));
                if (dias < 0 || dias > 7) {
                    return false;
                }
            }
            if (filtrosLista.prazo === 'mes') {
                const diff = new Date(workflow.prazoEstimado) - new Date();
                const dias = Math.ceil(diff / (1000 * 60 * 60 * 24));
                if (dias < 0 || dias > 30) {
                    return false;
                }
            }
        }

        // Filtro de busca
        if (filtrosLista.busca) {
            const busca = filtrosLista.busca.toLowerCase();
            const numeroWorkflow = (workflow.numeroWorkflow || `WF-${workflow._id.substring(0, 6)}`).toLowerCase();
            const vulnerabilidade = (workflow.vulnerabilidadeNome || '').toLowerCase();
            const host = (workflow.hostNome || workflow.hostId || '').toLowerCase();
            
            if (!numeroWorkflow.includes(busca) && 
                !vulnerabilidade.includes(busca) && 
                !host.includes(busca)) {
                return false;
            }
        }

        return true;
    });
}

/**
 * Configurar filtros da lista
 */
function configurarFiltrosLista() {
    // Filtro de status
    const filtroStatus = document.getElementById('filtro-status-lista');
    if (filtroStatus) {
        filtroStatus.addEventListener('change', function() {
            filtrosLista.status = this.value;
            paginaAtual = 1;
            renderizarLista();
        });
    }

    // Filtro de prioridade
    const filtroPrioridade = document.getElementById('filtro-prioridade-lista');
    if (filtroPrioridade) {
        filtroPrioridade.addEventListener('change', function() {
            filtrosLista.prioridade = this.value;
            paginaAtual = 1;
            renderizarLista();
        });
    }

    // Filtro de grupo
    const filtroGrupo = document.getElementById('filtro-grupo-lista');
    if (filtroGrupo) {
        filtroGrupo.addEventListener('change', function() {
            filtrosLista.grupo = this.value;
            paginaAtual = 1;
            renderizarLista();
        });
    }

    // Filtro de prazo
    const filtroPrazo = document.getElementById('filtro-prazo-lista');
    if (filtroPrazo) {
        filtroPrazo.addEventListener('change', function() {
            filtrosLista.prazo = this.value;
            paginaAtual = 1;
            renderizarLista();
        });
    }

    // Busca
    const busca = document.getElementById('busca-lista');
    if (busca) {
        busca.addEventListener('input', function() {
            filtrosLista.busca = this.value;
            paginaAtual = 1;
            renderizarLista();
        });
    }
}

/**
 * Renderizar paginação
 */
function renderizarPaginacao(totalItens) {
    const pagination = document.getElementById('pagination');
    if (!pagination) return;

    const totalPaginas = Math.ceil(totalItens / itensPorPagina);

    if (totalPaginas <= 1) {
        pagination.innerHTML = '';
        return;
    }

    let html = '';

    // Botão anterior
    html += `
        <li class="page-item ${paginaAtual === 1 ? 'disabled' : ''}">
            <a class="page-link" href="#" onclick="mudarPagina(${paginaAtual - 1}); return false;">
                <i class="fas fa-chevron-left"></i>
            </a>
        </li>
    `;

    // Páginas
    for (let i = 1; i <= totalPaginas; i++) {
        if (i === 1 || i === totalPaginas || (i >= paginaAtual - 2 && i <= paginaAtual + 2)) {
            html += `
                <li class="page-item ${i === paginaAtual ? 'active' : ''}">
                    <a class="page-link" href="#" onclick="mudarPagina(${i}); return false;">${i}</a>
                </li>
            `;
        } else if (i === paginaAtual - 3 || i === paginaAtual + 3) {
            html += `
                <li class="page-item disabled">
                    <span class="page-link">...</span>
                </li>
            `;
        }
    }

    // Botão próximo
    html += `
        <li class="page-item ${paginaAtual === totalPaginas ? 'disabled' : ''}">
            <a class="page-link" href="#" onclick="mudarPagina(${paginaAtual + 1}); return false;">
                <i class="fas fa-chevron-right"></i>
            </a>
        </li>
    `;

    pagination.innerHTML = html;
}

/**
 * Mudar página
 */
function mudarPagina(novaPagina) {
    paginaAtual = novaPagina;
    renderizarLista();
    // Scroll para o topo da tabela
    document.getElementById('workflows-table').scrollIntoView({ behavior: 'smooth' });
}

/**
 * Avançar workflow
 */
async function avancarWorkflow(workflowId) {
    if (!confirm('Deseja avançar este workflow para a próxima etapa?')) {
        return;
    }

    try {
        const response = await fetch(`/api/workflows/${workflowId}/avancar`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            }
        });

        const data = await response.json();

        if (data.sucesso) {
            alert('Workflow avançado com sucesso!');
            carregarWorkflowsLista();
            // Atualizar também o Kanban se estiver carregado
            if (typeof window.workflowsKanban !== 'undefined') {
                window.workflowsKanban.carregarWorkflows();
            }
        } else {
            alert(data.erro || 'Erro ao avançar workflow');
        }
    } catch (error) {
        console.error('Erro ao avançar workflow:', error);
        alert('Erro ao conectar com o servidor');
    }
}

// Exportar funções para uso global
window.workflowsLista = {
    carregarWorkflowsLista,
    renderizarLista,
    mudarPagina,
    avancarWorkflow
};

// Tornar mudarPagina e avancarWorkflow globais para uso no HTML
window.mudarPagina = mudarPagina;
window.avancarWorkflow = avancarWorkflow;

