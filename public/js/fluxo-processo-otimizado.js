/**
 * Fluxo de Processo Otimizado - JavaScript
 * Gerenciamento de triagem e atribuição de workflows
 */

let workflows = [];
let grupos = [];
let workflowSelecionado = null;

// Inicialização
document.addEventListener('DOMContentLoaded', function() {
    carregarGrupos();
    carregarWorkflows();
    inicializarEventos();
});

/**
 * Carregar grupos do sistema
 */
async function carregarGrupos() {
    try {
        const response = await fetch('/api/grupos');
        const data = await response.json();
        
        if (data.sucesso) {
            grupos = data.grupos || [];
            preencherSelectGrupos();
            preencherFiltroGrupos();
        }
    } catch (error) {
        console.error('Erro ao carregar grupos:', error);
    }
}

/**
 * Preencher select de grupos no modal
 */
function preencherSelectGrupos() {
    const select = document.getElementById('select-grupo');
    select.innerHTML = '<option value="">Selecione um grupo...</option>';
    
    grupos.forEach(grupo => {
        const option = document.createElement('option');
        option.value = grupo._id || grupo.id;
        option.textContent = grupo.nome;
        select.appendChild(option);
    });
}

/**
 * Preencher filtro de grupos
 */
function preencherFiltroGrupos() {
    const select = document.getElementById('filtro-grupo');
    
    grupos.forEach(grupo => {
        const option = document.createElement('option');
        option.value = grupo._id || grupo.id; // Usar ID do grupo
        option.textContent = grupo.nome;
        select.appendChild(option);
    });
}

/**
 * Carregar membros de um grupo
 */
async function carregarMembrosGrupo() {
    const grupoId = document.getElementById('select-grupo').value;
    const selectPessoa = document.getElementById('select-pessoa');
    
    console.log('[carregarMembrosGrupo] Grupo ID selecionado:', grupoId);
    
    if (!grupoId) {
        console.log('[carregarMembrosGrupo] Nenhum grupo selecionado');
        selectPessoa.disabled = true;
        selectPessoa.innerHTML = '<option value="">Selecione o grupo primeiro...</option>';
        return;
    }
    
    try {
        const url = `/api/grupos/${grupoId}/membros`;
        console.log('[carregarMembrosGrupo] Fazendo requisição:', url);
        
        const response = await fetch(url);
        console.log('[carregarMembrosGrupo] Status da resposta:', response.status);
        
        const data = await response.json();
        console.log('[carregarMembrosGrupo] Dados recebidos:', data);
        
        if (data.sucesso) {
            const membros = data.membros || [];
            console.log(`[carregarMembrosGrupo] Processando ${membros.length} membros`);
            
            selectPessoa.disabled = false;
            selectPessoa.innerHTML = '<option value="">Selecione uma pessoa...</option>';
            
            membros.forEach((membro, index) => {
                console.log(`[carregarMembrosGrupo] Membro ${index + 1}:`, membro);
                const option = document.createElement('option');
                option.value = membro.usuarioId || membro._id || membro.id;
                option.textContent = membro.nome || membro.username || membro.usuarioId;
                selectPessoa.appendChild(option);
            });
            
            console.log('[carregarMembrosGrupo] Select de pessoa preenchido com sucesso!');
        } else {
            console.error('[carregarMembrosGrupo] Erro na resposta:', data.erro);
            selectPessoa.disabled = true;
        }
    } catch (error) {
        console.error('[carregarMembrosGrupo] Erro ao carregar membros:', error);
        selectPessoa.disabled = true;
    }
}

/**
 * Carregar workflows
 */
async function carregarWorkflows() {
    try {
        const response = await fetch('/api/workflows');
        const data = await response.json();
        
        if (data.sucesso || data.workflows) {
            workflows = data.workflows || [];
            renderizarKanban();
        }
    } catch (error) {
        console.error('Erro ao carregar workflows:', error);
    }
}

/**
 * Renderizar Kanban
 */
function renderizarKanban() {
    // Limpar colunas
    document.getElementById('kanban-triagem').innerHTML = '';
    document.getElementById('kanban-atribuido').innerHTML = '';
    document.getElementById('kanban-concluido').innerHTML = '';
    
    // Contadores
    const counts = {
        triagem: 0,
        atribuido: 0,
        concluido: 0
    };
    
    // Filtros
    const filtroSeveridade = document.getElementById('filtro-severidade').value;
    const filtroGrupo = document.getElementById('filtro-grupo').value;
    const filtroPrazo = document.getElementById('filtro-prazo').value;
    const busca = document.getElementById('busca-workflow').value.toLowerCase();
    
    // Processar workflows
    workflows.forEach(w => {
        // Aplicar filtros
        if (filtroSeveridade && w.severidade !== filtroSeveridade) return;
        if (filtroGrupo && w.grupoResponsavel !== filtroGrupo) return;
        if (busca && !w.vulnerabilidadeNome?.toLowerCase().includes(busca)) return;
        
        // Filtro de prazo
        if (filtroPrazo) {
            const hoje = new Date();
            const prazo = new Date(w.prazoEstimado);
            const diff = Math.ceil((prazo - hoje) / (1000 * 60 * 60 * 24));
            
            if (filtroPrazo === 'vencido' && diff >= 0) return;
            if (filtroPrazo === 'hoje' && diff !== 0) return;
            if (filtroPrazo === 'semana' && (diff < 0 || diff > 7)) return;
        }
        
        const card = criarCard(w);
        const status = mapearStatus(w.status);
        
        const coluna = document.getElementById(`kanban-${status}`);
        if (coluna) {
            coluna.appendChild(card);
            counts[status]++;
        }
    });
    
    // Atualizar contadores
    document.getElementById('count-triagem').textContent = counts.triagem;
    document.getElementById('count-atribuido').textContent = counts.atribuido;
    document.getElementById('count-concluido').textContent = counts.concluido;
    
    // Mensagem se vazio
    ['triagem', 'atribuido', 'concluido'].forEach(status => {
        const coluna = document.getElementById(`kanban-${status}`);
        if (coluna.children.length === 0) {
            coluna.innerHTML = '<p class="text-muted text-center mt-4"><i class="fas fa-inbox me-2"></i>Nenhum workflow</p>';
        }
    });
}

/**
 * Mapear status para coluna
 */
function mapearStatus(status) {
    const statusLower = (status || '').toLowerCase();
    
    console.log('[DEBUG mapearStatus] Status original:', status, '-> normalizado:', statusLower);
    
    // Concluído/Fechado
    if (statusLower.includes('conclu') || statusLower.includes('fechado') || statusLower === 'resolvida') {
        console.log('[DEBUG mapearStatus] -> concluido');
        return 'concluido';
    }
    
    // Atribuído (Em Andamento, Em Correção, Em Avaliação)
    if (statusLower.includes('atribuido') || statusLower.includes('andamento') || 
        statusLower.includes('correção') || statusLower.includes('correcao') ||
        statusLower.includes('avaliação') || statusLower.includes('avaliacao')) {
        console.log('[DEBUG mapearStatus] -> atribuido');
        return 'atribuido';
    }
    
    // Triagem (padrão)
    if (statusLower.includes('triagem') || statusLower === 'pendente' || statusLower === 'novo') {
        console.log('[DEBUG mapearStatus] -> triagem');
        return 'triagem';
    }
    
    console.log('[DEBUG mapearStatus] -> triagem (padrão)');
    return 'triagem'; // Padrão
}

/**
 * Criar card do workflow
 */
function criarCard(workflow) {
    const card = document.createElement('div');
    card.className = 'workflow-card mb-3';
    card.style.cssText = 'background: white; border-radius: 8px; padding: 12px; box-shadow: 0 2px 4px rgba(0,0,0,0.1); cursor: pointer; transition: all 0.2s;';
    
    // Hover effect
    card.addEventListener('mouseenter', () => {
        card.style.boxShadow = '0 4px 8px rgba(0,0,0,0.15)';
        card.style.transform = 'translateY(-2px)';
    });
    card.addEventListener('mouseleave', () => {
        card.style.boxShadow = '0 2px 4px rgba(0,0,0,0.1)';
        card.style.transform = 'translateY(0)';
    });
    
    // Badge de severidade
    const severidadeBadge = getBadgeSeveridade(workflow.severidade || workflow.severity);
    
    // SLA
    let slaBadge = '';
    if (workflow.prazoEstimado) {
        const hoje = new Date();
        const prazo = new Date(workflow.prazoEstimado);
        const diasRestantes = Math.ceil((prazo - hoje) / (1000 * 60 * 60 * 24));
        slaBadge = getSLABadge(diasRestantes);
    }
    
    // Responsável
    let responsavelInfo = '';
    if (workflow.responsavel || workflow.grupoResponsavel) {
        responsavelInfo = `
            <div class="small text-muted mt-2">
                <i class="fas fa-user me-1"></i>
                ${workflow.responsavel || workflow.grupoResponsavel || 'Não atribuído'}
            </div>
        `;
    }
    
    // Botões de ação
    let acoes = '';
    const status = mapearStatus(workflow.status);
    
    if (status === 'triagem') {
        acoes = `
            <button class="btn btn-sm btn-warning w-100 mt-2" onclick="abrirModalAtribuir('${workflow._id || workflow.id}')">
                <i class="fas fa-user-plus me-1"></i> Atribuir
            </button>
        `;
    } else {
        acoes = `
            <button class="btn btn-sm btn-outline-primary w-100 mt-2" onclick="verDetalhes('${workflow._id || workflow.id}')">
                <i class="fas fa-eye me-1"></i> Ver Detalhes
            </button>
        `;
    }
    
    card.innerHTML = `
        <div class="d-flex justify-content-between align-items-start mb-2">
            ${severidadeBadge}
            ${slaBadge}
        </div>
        <h6 class="mb-2" style="font-size: 0.9rem; font-weight: 600;">
            ${workflow.vulnerabilidadeNome || workflow.titulo || 'Sem título'}
        </h6>
        <div class="small text-muted">
            <i class="fas fa-server me-1"></i>
            ${workflow.hostName || workflow.hostId || workflow.sistema || '-'}
        </div>
        ${responsavelInfo}
        ${acoes}
    `;
    
    return card;
}

/**
 * Badge de severidade
 */
function getBadgeSeveridade(severidade) {
    const sev = (severidade || '').toLowerCase();
    let cor = 'secondary';
    let texto = severidade || 'N/A';
    
    if (sev === 'critical' || sev === 'crítica') {
        cor = 'danger';
        texto = 'Crítica';
    } else if (sev === 'high' || sev === 'alta') {
        cor = 'warning';
        texto = 'Alta';
    } else if (sev === 'medium' || sev === 'média') {
        cor = 'info';
        texto = 'Média';
    } else if (sev === 'low' || sev === 'baixa') {
        cor = 'success';
        texto = 'Baixa';
    }
    
    return `<span class="badge bg-${cor}">${texto}</span>`;
}

/**
 * Badge de SLA
 */
function getSLABadge(dias) {
    let cor = 'success';
    let icone = 'check-circle';
    let texto = `${dias}d`;
    
    if (dias < 0) {
        cor = 'danger';
        icone = 'exclamation-triangle';
        texto = `Vencido (${Math.abs(dias)}d)`;
    } else if (dias <= 3) {
        cor = 'warning';
        icone = 'clock';
        texto = `${dias}d restantes`;
    }
    
    return `<span class="badge bg-${cor}"><i class="fas fa-${icone} me-1"></i>${texto}</span>`;
}

/**
 * Abrir modal de atribuição
 */
function abrirModalAtribuir(workflowId) {
    workflowSelecionado = workflows.find(w => (w._id || w.id) === workflowId);
    
    if (!workflowSelecionado) {
        alert('Workflow não encontrado');
        return;
    }
    
    // Preencher modal
    document.getElementById('modal-workflow-id').textContent = workflowId;
    document.getElementById('modal-workflow-titulo').textContent = workflowSelecionado.vulnerabilidadeNome || workflowSelecionado.titulo;
    
    // Preencher select de grupos
    const selectGrupo = document.getElementById('select-grupo');
    selectGrupo.innerHTML = '<option value="">Selecione um grupo...</option>';
    grupos.forEach(grupo => {
        const option = document.createElement('option');
        option.value = grupo._id || grupo.id;
        option.textContent = grupo.nome;
        selectGrupo.appendChild(option);
    });
    
    // Resetar select de pessoa
    const selectPessoa = document.getElementById('select-pessoa');
    selectPessoa.innerHTML = '<option value="">Selecione o grupo primeiro...</option>';
    selectPessoa.disabled = true;
    
    // Definir prazo padrão (7 dias a partir de hoje)
    const hoje = new Date();
    const prazo = new Date(hoje.getTime() + 7 * 24 * 60 * 60 * 1000);
    document.getElementById('input-prazo').value = prazo.toISOString().split('T')[0];
    
    // Abrir modal
    const modal = new bootstrap.Modal(document.getElementById('modalAtribuir'));
    modal.show();
}

/**
 * Confirmar atribuição
 */
async function confirmarAtribuicao() {
    const grupoId = document.getElementById('select-grupo').value;
    const pessoaId = document.getElementById('select-pessoa').value;
    const prioridade = document.getElementById('select-prioridade').value;
    const prazo = document.getElementById('input-prazo').value;
    const observacoes = document.getElementById('textarea-observacoes').value;
    const notificar = document.getElementById('check-notificar-responsavel').checked;
    const gerarRelatorio = document.getElementById('check-gerar-relatorio').checked;
    
    if (!grupoId || !pessoaId) {
        alert('⚠️ Selecione o grupo e a pessoa responsável');
        return;
    }
    
    if (!prazo) {
        alert('⚠️ Defina o prazo estimado');
        return;
    }
    
    try {
        const response = await fetch(`/api/workflows/${workflowSelecionado._id || workflowSelecionado.id}/atribuir`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                grupoId: grupoId,
                pessoaId: pessoaId,
                prioridade: prioridade,
                prazoEstimado: prazo,
                observacoes: observacoes,
                notificar: notificar,
                gerarRelatorio: gerarRelatorio
            })
        });
        
        const data = await response.json();
        
        if (data.sucesso) {
            alert('✅ Workflow atribuído com sucesso!');
            
            // Fechar modal
            bootstrap.Modal.getInstance(document.getElementById('modalAtribuir')).hide();
            
            // Recarregar workflows
            await carregarWorkflows();
            
            // Mostrar mensagem de notificação
            if (notificar) {
                alert('📧 Notificação enviada para o responsável');
            }
            
            // Mostrar mensagem de relatório
            if (gerarRelatorio && data.relatorioUrl) {
                if (confirm('📄 Relatório gerado! Deseja fazer o download?')) {
                    window.open(data.relatorioUrl, '_blank');
                }
            }
        } else {
            alert('❌ Erro ao atribuir workflow: ' + data.mensagem);
        }
    } catch (error) {
        console.error('Erro:', error);
        alert('❌ Erro ao atribuir workflow: ' + error.message);
    }
}

/**
 * Ver detalhes do workflow
 */
function verDetalhes(workflowId) {
    window.location.href = `/workflows/${workflowId}`;
}

/**
 * Inicializar eventos
 */
function inicializarEventos() {
    // Filtros
    document.getElementById('filtro-severidade').addEventListener('change', renderizarKanban);
    document.getElementById('filtro-grupo').addEventListener('change', renderizarKanban);
    document.getElementById('filtro-prazo').addEventListener('change', renderizarKanban);
    document.getElementById('busca-workflow').addEventListener('input', renderizarKanban);
}
