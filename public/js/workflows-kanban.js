/**
 * JavaScript para funcionalidade do Kanban de Workflows
 */

// Estado global
let workflows = [];
let filtros = {
    prioridade: '',
    grupo: '',
    prazo: '',
    busca: ''
};

// Inicialização
document.addEventListener('DOMContentLoaded', function() {
    inicializarKanban();
    carregarWorkflows();
    configurarFiltros();
});

/**
 * Inicializar Sortable.js para drag & drop
 */
function inicializarKanban() {
    const colunas = ['triagem', 'correcao', 'validacao', 'concluido'];
    
    colunas.forEach(status => {
        const elemento = document.getElementById(`kanban-${status}`);
        if (elemento) {
            new Sortable(elemento, {
                group: 'workflows',
                animation: 150,
                ghostClass: 'sortable-ghost',
                dragClass: 'sortable-drag',
                onEnd: function(evt) {
                    const workflowId = evt.item.dataset.workflowId;
                    const novoStatus = evt.to.dataset.status;
                    moverWorkflow(workflowId, novoStatus);
                }
            });
        }
    });
}

/**
 * Carregar workflows da API
 */
async function carregarWorkflows() {
    try {
        const response = await fetch('/api/workflows?status=ativo,pausado,concluido');
        const data = await response.json();
        
        if (data.sucesso) {
            workflows = data.workflows || [];
            renderizarKanban();
            atualizarEstatisticas();
        } else {
            console.error('Erro ao carregar workflows:', data.erro);
            mostrarErro('Erro ao carregar workflows');
        }
    } catch (error) {
        console.error('Erro na requisição:', error);
        mostrarErro('Erro ao conectar com o servidor');
    }
}

/**
 * Renderizar cards no Kanban
 */
function renderizarKanban() {
    // Limpar colunas
    ['triagem', 'correcao', 'validacao', 'concluido'].forEach(status => {
        const coluna = document.getElementById(`kanban-${status}`);
        if (coluna) {
            coluna.innerHTML = '';
        }
    });

    // Filtrar workflows
    const workflowsFiltrados = filtrarWorkflows(workflows);

    // Mapear estado para status da coluna
    const mapeamentoEstado = {
        '1': 'triagem',      // ETIR
        '2': 'correcao',     // Correção
        '3': 'validacao',    // Validação
        '4': 'concluido'     // Concluído
    };

    // Agrupar por status
    const workflowsPorStatus = {
        triagem: [],
        correcao: [],
        validacao: [],
        concluido: []
    };

    workflowsFiltrados.forEach(workflow => {
        const status = mapeamentoEstado[workflow.estadoAtual] || 'triagem';
        workflowsPorStatus[status].push(workflow);
    });

    // Renderizar cards em cada coluna
    Object.keys(workflowsPorStatus).forEach(status => {
        const coluna = document.getElementById(`kanban-${status}`);
        const workflows = workflowsPorStatus[status];
        
        if (coluna) {
            if (workflows.length === 0) {
                coluna.innerHTML = '<div class="text-center text-muted py-4"><small>Nenhum workflow</small></div>';
            } else {
                workflows.forEach(workflow => {
                    coluna.appendChild(criarCardKanban(workflow));
                });
            }
        }

        // Atualizar contador
        const contador = document.getElementById(`count-${status}`);
        if (contador) {
            contador.textContent = workflows.length;
        }
    });
}

/**
 * Criar card do Kanban
 */
function criarCardKanban(workflow) {
    const card = document.createElement('div');
    card.className = 'kanban-card';
    card.dataset.workflowId = workflow._id;
    card.dataset.prioridade = workflow.prioridade || 'media';
    card.dataset.grupo = workflow.grupoResponsavelAtual || '';

    // Determinar cor da prioridade
    const corPrioridade = {
        'critica': 'danger',
        'alta': 'warning',
        'media': 'info',
        'baixa': 'success'
    }[workflow.prioridade || 'media'];

    // Calcular status do prazo
    const prazoInfo = calcularPrazo(workflow.prazoEstimado);

    // Número do workflow (baseado no ID ou criar um)
    const numeroWorkflow = workflow.numeroWorkflow || `WF-${workflow._id.substring(0, 6).toUpperCase()}`;

    card.innerHTML = `
        <div class="kanban-card-header">
            <span class="kanban-card-title">${numeroWorkflow}</span>
            <span class="badge bg-${corPrioridade} priority-badge">
                ${(workflow.prioridade || 'média').toUpperCase()}
            </span>
        </div>
        <div class="kanban-card-body">
            <div class="mb-2">
                <strong>${workflow.vulnerabilidadeNome || 'Vulnerabilidade'}</strong>
            </div>
            <div class="small">
                <i class="fas fa-server me-1"></i>
                ${workflow.hostNome || workflow.hostId || 'N/A'}
            </div>
            <div class="small">
                <i class="fas fa-users me-1"></i>
                ${workflow.grupoResponsavelAtual || 'Não atribuído'}
            </div>
        </div>
        <div class="kanban-card-footer">
            <span class="badge ${prazoInfo.classe} prazo-badge">
                <i class="fas fa-clock me-1"></i>
                ${prazoInfo.texto}
            </span>
            <div>
                <a href="/workflows/${workflow._id}" class="btn btn-sm btn-outline-primary" title="Ver detalhes">
                    <i class="fas fa-eye"></i>
                </a>
            </div>
        </div>
    `;

    return card;
}

/**
 * Calcular informações do prazo
 */
function calcularPrazo(prazoEstimado) {
    if (!prazoEstimado) {
        return {
            texto: 'Sem prazo',
            classe: 'prazo-normal'
        };
    }

    const agora = new Date();
    const prazo = new Date(prazoEstimado);
    const diff = prazo - agora;
    const dias = Math.ceil(diff / (1000 * 60 * 60 * 24));

    if (dias < 0) {
        return {
            texto: `${Math.abs(dias)} dia(s) atrasado`,
            classe: 'prazo-atrasado'
        };
    } else if (dias === 0) {
        return {
            texto: 'Vence hoje',
            classe: 'prazo-hoje'
        };
    } else if (dias <= 3) {
        return {
            texto: `${dias} dia(s)`,
            classe: 'prazo-proximo'
        };
    } else {
        return {
            texto: `${dias} dia(s)`,
            classe: 'prazo-normal'
        };
    }
}

/**
 * Filtrar workflows
 */
function filtrarWorkflows(workflows) {
    return workflows.filter(workflow => {
        // Filtro de prioridade
        if (filtros.prioridade && workflow.prioridade !== filtros.prioridade) {
            return false;
        }

        // Filtro de grupo
        if (filtros.grupo && workflow.grupoResponsavelAtual !== filtros.grupo) {
            return false;
        }

        // Filtro de prazo
        if (filtros.prazo) {
            const prazoInfo = calcularPrazo(workflow.prazoEstimado);
            if (filtros.prazo === 'atrasado' && !prazoInfo.classe.includes('atrasado')) {
                return false;
            }
            if (filtros.prazo === 'hoje' && !prazoInfo.classe.includes('hoje')) {
                return false;
            }
            if (filtros.prazo === 'semana') {
                const diff = new Date(workflow.prazoEstimado) - new Date();
                const dias = Math.ceil(diff / (1000 * 60 * 60 * 24));
                if (dias < 0 || dias > 7) {
                    return false;
                }
            }
            if (filtros.prazo === 'mes') {
                const diff = new Date(workflow.prazoEstimado) - new Date();
                const dias = Math.ceil(diff / (1000 * 60 * 60 * 24));
                if (dias < 0 || dias > 30) {
                    return false;
                }
            }
        }

        // Filtro de busca
        if (filtros.busca) {
            const busca = filtros.busca.toLowerCase();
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
 * Configurar event listeners dos filtros
 */
function configurarFiltros() {
    // Filtro de prioridade
    const filtroPrioridade = document.getElementById('filtro-prioridade-kanban');
    if (filtroPrioridade) {
        filtroPrioridade.addEventListener('change', function() {
            filtros.prioridade = this.value;
            renderizarKanban();
        });
    }

    // Filtro de grupo
    const filtroGrupo = document.getElementById('filtro-grupo-kanban');
    if (filtroGrupo) {
        filtroGrupo.addEventListener('change', function() {
            filtros.grupo = this.value;
            renderizarKanban();
        });
    }

    // Filtro de prazo
    const filtroPrazo = document.getElementById('filtro-prazo-kanban');
    if (filtroPrazo) {
        filtroPrazo.addEventListener('change', function() {
            filtros.prazo = this.value;
            renderizarKanban();
        });
    }

    // Busca
    const busca = document.getElementById('busca-kanban');
    if (busca) {
        busca.addEventListener('input', function() {
            filtros.busca = this.value;
            renderizarKanban();
        });
    }
}

/**
 * Mover workflow para novo status
 */
async function moverWorkflow(workflowId, novoStatus) {
    try {
        // Mapear status da coluna para estado
        const mapeamentoStatus = {
            'triagem': '1',
            'correcao': '2',
            'validacao': '3',
            'concluido': '4'
        };

        const novoEstado = mapeamentoStatus[novoStatus];

        const response = await fetch(`/api/workflows/${workflowId}/avancar`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                novoEstado: novoEstado
            })
        });

        const data = await response.json();

        if (data.sucesso) {
            mostrarSucesso('Workflow movido com sucesso!');
            carregarWorkflows(); // Recarregar para atualizar
        } else {
            mostrarErro(data.erro || 'Erro ao mover workflow');
            carregarWorkflows(); // Recarregar para reverter
        }
    } catch (error) {
        console.error('Erro ao mover workflow:', error);
        mostrarErro('Erro ao conectar com o servidor');
        carregarWorkflows(); // Recarregar para reverter
    }
}

/**
 * Atualizar estatísticas
 */
function atualizarEstatisticas() {
    const total = workflows.filter(w => w.status === 'ativo' || w.status === 'pausado').length;
    const criticos = workflows.filter(w => (w.status === 'ativo' || w.status === 'pausado') && w.prioridade === 'critica').length;
    
    let atrasados = 0;
    workflows.forEach(w => {
        if ((w.status === 'ativo' || w.status === 'pausado') && w.prazoEstimado) {
            const prazoInfo = calcularPrazo(w.prazoEstimado);
            if (prazoInfo.classe.includes('atrasado')) {
                atrasados++;
            }
        }
    });

    // Concluídos no mês atual
    const inicioMes = new Date();
    inicioMes.setDate(1);
    inicioMes.setHours(0, 0, 0, 0);
    
    const concluidos = workflows.filter(w => {
        if (w.status === 'concluido' && w.dataFinalizacao) {
            const dataFim = new Date(w.dataFinalizacao);
            return dataFim >= inicioMes;
        }
        return false;
    }).length;

    // Atualizar DOM
    const statTotal = document.getElementById('stat-total');
    const statCriticos = document.getElementById('stat-criticos');
    const statAtrasados = document.getElementById('stat-atrasados');
    const statConcluidos = document.getElementById('stat-concluidos');

    if (statTotal) statTotal.textContent = total;
    if (statCriticos) statCriticos.textContent = criticos;
    if (statAtrasados) statAtrasados.textContent = atrasados;
    if (statConcluidos) statConcluidos.textContent = concluidos;
}

/**
 * Mostrar mensagem de sucesso
 */
function mostrarSucesso(mensagem) {
    // Implementar toast ou alert
    alert(mensagem);
}

/**
 * Mostrar mensagem de erro
 */
function mostrarErro(mensagem) {
    // Implementar toast ou alert
    alert(mensagem);
}

// Exportar funções para uso global
window.workflowsKanban = {
    carregarWorkflows,
    renderizarKanban,
    atualizarEstatisticas
};

