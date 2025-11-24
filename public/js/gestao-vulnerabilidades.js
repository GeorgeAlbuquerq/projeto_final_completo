/**
 * Gestão de Vulnerabilidades - Estilo Rapid7 InsightVM
 * Central de Segurança Positivo S+
 */

// Estado global
let vulnerabilidades = [];
let filtros = {};
let paginaAtual = 1;
const itensPorPagina = 10;

/**
 * Função auxiliar: Processar workflows para gerar estatísticas
 */
function processarEstatisticas(workflows) {
    console.log('[processarEstatisticas] Processando', workflows ? workflows.length : 0, 'workflows');
    
    // Validar entrada
    if (!Array.isArray(workflows)) {
        console.error('[processarEstatisticas] workflows não é um array:', workflows);
        workflows = [];
    }
    
    const stats = {
        total: workflows.length,
        critica: 0,
        alta: 0,
        media: 0,
        baixa: 0,
        info: 0,
        sla_no_prazo: 0,
        sla_proximo: 0,
        sla_vencido: 0
    };
    
    const agora = new Date();
    
    workflows.forEach((w, index) => {
        // Contar por severidade
        const sev = (w.severidade || w.severity || '').toLowerCase();
        if (sev === 'critical') stats.critica++;
        else if (sev === 'high') stats.alta++;
        else if (sev === 'medium') stats.media++;
        else if (sev === 'low') stats.baixa++;
        else stats.info++;
        
        // Calcular SLA
        if (w.prazoEstimado) {
            const prazo = new Date(w.prazoEstimado);
            const diasRestantes = Math.ceil((prazo - agora) / (1000 * 60 * 60 * 24));
            
            if (diasRestantes < 0) {
                stats.sla_vencido++;
            } else if (diasRestantes <= 7) {
                stats.sla_proximo++;
            } else {
                stats.sla_no_prazo++;
            }
        }
    });
    
    return stats;
}

/**
 * Função auxiliar: Mapear workflows para formato de vulnerabilidades
 */
function mapearWorkflowsParaVulnerabilidades(workflows) {
    console.log('[mapearWorkflows] Mapeando', workflows ? workflows.length : 0, 'workflows');
    
    // Validar entrada
    if (!Array.isArray(workflows)) {
        console.error('[mapearWorkflows] workflows não é um array:', workflows);
        return [];
    }
    
    return workflows.map((w, index) => {
        // Calcular dias restantes
        let diasRestantes = 0;
        if (w.prazoEstimado) {
            const agora = new Date();
            const prazo = new Date(w.prazoEstimado);
            diasRestantes = Math.ceil((prazo - agora) / (1000 * 60 * 60 * 24));
        }
        
        return {
            id: w._id || w.vulnerabilidadeId,
            titulo: w.vulnerabilidadeNome || 'Sem título',
            severidade: w.severidade || 'Info',
            cvss: w.cvss || 'N/A',
            sistema: w.hostName || w.hostId || '-',
            status: w.status || 'ativo',
            diasRestantes: diasRestantes,
            responsavel: w.grupoResponsavelAtual || 'Não atribuído',
            workflowId: w._id
        };
    });
}

// Inicialização
document.addEventListener('DOMContentLoaded', function() {
    carregarMetricas();
    carregarVulnerabilidades();
    inicializarEventos();
});

// Mostrar indicador de carregamento
function mostrarCarregando(mensagem = 'Buscando dados do DefectDojo...') {
    const indicator = document.getElementById('loading-indicator');
    const message = document.getElementById('loading-message');
    if (indicator) {
        indicator.classList.remove('d-none');
        if (message) message.textContent = mensagem;
    }
}

// Esconder indicador de carregamento
function esconderCarregando() {
    const indicator = document.getElementById('loading-indicator');
    if (indicator) {
        indicator.classList.add('d-none');
    }
}

/**
 * Atualizar cards de status (Aberta, Em Correção, Validada, Fechada)
 */
function atualizarCardsStatus(workflows) {
    console.log('[atualizarCardsStatus] Processando', workflows.length, 'workflows');
    
    // Contar por status
    const statusCount = {
        aberta: 0,
        em_correcao: 0,
        validada: 0,
        fechada: 0
    };
    
    workflows.forEach(w => {
        const status = (w.status || '').toLowerCase();
        
        console.log('[DEBUG] Status do workflow:', w.status, '-> normalizado:', status);
        
        // Mapear status do workflow para os cards
        if (status === 'aberta' || status === 'pendente' || status === 'novo' || status === 'triagem') {
            statusCount.aberta++;
        } else if (status.includes('correção') || status.includes('correcao') || status.includes('andamento') || status === 'em_correcao' || status === 'em andamento' || status === 'em_analise') {
            statusCount.em_correcao++;
        } else if (status.includes('avaliação') || status.includes('avaliacao') || status === 'validada' || status === 'aguardando_validacao' || status.includes('valida')) {
            statusCount.validada++;
        } else if (status.includes('concluída') || status.includes('concluida') || status === 'fechada' || status === 'concluida' || status === 'resolvida') {
            statusCount.fechada++;
        }
    });
    
    const total = workflows.length || 1;
    
    // Atualizar card ABERTA
    document.getElementById('status-aberta-count').textContent = statusCount.aberta;
    document.getElementById('status-aberta-percent').textContent = Math.round((statusCount.aberta / total) * 100) + '%';
    
    // Atualizar card EM CORREÇÃO
    document.getElementById('status-correcao-count').textContent = statusCount.em_correcao;
    document.getElementById('status-correcao-percent').textContent = Math.round((statusCount.em_correcao / total) * 100) + '%';
    
    // Atualizar card VALIDADA
    document.getElementById('status-validada-count').textContent = statusCount.validada;
    document.getElementById('status-validada-percent').textContent = Math.round((statusCount.validada / total) * 100) + '%';
    
    // Atualizar card FECHADA
    document.getElementById('status-fechada-count').textContent = statusCount.fechada;
    document.getElementById('status-fechada-percent').textContent = Math.round((statusCount.fechada / total) * 100) + '%';
    
    console.log('[atualizarCardsStatus] Status:', statusCount);
}

// Carregar métricas do dashboard
async function carregarMetricas() {
    console.log('[GESTAO-VULN] Iniciando carregamento de métricas');
    mostrarCarregando('Carregando estatísticas...');
    try {
        const url = '/api/workflows';
        console.log('[GESTAO-VULN] Fazendo requisição:', url);
        const response = await fetch(url);
        console.log('[GESTAO-VULN] Resposta recebida:', response.status);
        
        if (!response.ok) {
            throw new Error(`HTTP ${response.status}: ${response.statusText}`);
        }
        
        const data = await response.json();
        console.log('[GESTAO-VULN] Dados recebidos:', data);
        
        // Processar dados dos workflows para gerar estatísticas
        const workflows = data.workflows || [];
        const stats = processarEstatisticas(workflows);
        console.log('[GESTAO-VULN] Estatísticas calculadas:', stats);
        
        // Atualizar métricas-chave
        document.getElementById('metric-critica').textContent = stats.critica || 0;
        document.getElementById('metric-alta').textContent = stats.alta || 0;
        document.getElementById('metric-media').textContent = stats.media || 0;
        document.getElementById('metric-baixa').textContent = stats.baixa || 0;
        
        // Atualizar SLA
        const total = stats.total || 1;
        const slaNoPrazo = Math.round((stats.sla_no_prazo / total) * 100);
        const slaProximo = Math.round((stats.sla_proximo / total) * 100);
        const slaVencido = Math.round((stats.sla_vencido / total) * 100);
        
        document.getElementById('sla-no-prazo').textContent = slaNoPrazo + '%';
        document.getElementById('sla-proximo').textContent = slaProximo + '%';
        document.getElementById('sla-vencido').textContent = slaVencido + '%';
        
        document.getElementById('sla-no-prazo-bar').style.width = slaNoPrazo + '%';
        document.getElementById('sla-proximo-bar').style.width = slaProximo + '%';
        document.getElementById('sla-vencido-bar').style.width = slaVencido + '%';
        
        // Atualizar cards de status por workflow
        atualizarCardsStatus(workflows);
        
        // Renderizar gráfico de status
        renderizarGraficoStatus(stats);
        
        // *** REMOVIDO: renderizarKanban já é chamado em carregarVulnerabilidades() ***
        // renderizarKanban(workflows);
        
        console.log('[GESTAO-VULN] Métricas carregadas com sucesso');
        esconderCarregando();
        
    } catch (error) {
        console.error('[GESTAO-VULN] ERRO ao carregar métricas:', error);
        console.error('[GESTAO-VULN] Stack trace:', error.stack);
        esconderCarregando();
        
        // Exibir erro mais detalhado
        const mensagemErro = `Erro ao carregar métricas: ${error.message}. Verifique o console (F12) para mais detalhes.`;
        console.error('[GESTAO-VULN]', mensagemErro);
        
        // Mostrar erro na interface sem bloquear
        const alertDiv = document.createElement('div');
        alertDiv.className = 'alert alert-warning alert-dismissible fade show';
        alertDiv.innerHTML = `
            <i class="fas fa-exclamation-triangle me-2"></i>
            <strong>Aviso:</strong> ${mensagemErro}
            <button type="button" class="btn-close" data-bs-dismiss="alert"></button>
        `;
        document.querySelector('.row.mb-4').prepend(alertDiv);
    }
}

// Carregar vulnerabilidades
async function carregarVulnerabilidades(filtrosParam = {}) {
    console.log('[GESTAO-VULN] Iniciando carregamento de vulnerabilidades');
    console.log('[GESTAO-VULN] Página:', paginaAtual, 'Filtros:', filtrosParam);
    mostrarCarregando('Carregando lista de vulnerabilidades...');
    
    // Usar filtros passados como parâmetro
    const filtrosAtivos = Object.keys(filtrosParam).length > 0 ? filtrosParam : filtros;
    
    try {
        // Removendo limite de itens por página para exibir todos os workflows na listagem inicial
        const params = new URLSearchParams({
            // page: paginaAtual,
            // limit: itensPorPagina,
            ...filtrosAtivos
        });
        
        const url = '/api/workflows?' + params;
        console.log('[GESTAO-VULN] Fazendo requisição:', url);
        
        const response = await fetch(url);
        console.log('[GESTAO-VULN] Resposta recebida:', response.status);
        
        if (!response.ok) {
            throw new Error(`HTTP ${response.status}: ${response.statusText}`);
        }
        
        const data = await response.json();
        console.log('[GESTAO-VULN] Dados recebidos:', data.total, 'workflows');
        
        // Mapear workflows para o formato de vulnerabilidades
        vulnerabilidades = mapearWorkflowsParaVulnerabilidades(data.workflows || []);
        
        renderizarTabela();
        // renderizarPaginacao(data.total); // Paginação desativada para exibir todos os workflows
        
        document.getElementById('total-vulnerabilidades').textContent = data.total || 0;
        
        console.log('[GESTAO-VULN] Vulnerabilidades carregadas com sucesso');
        esconderCarregando();
        
    } catch (error) {
        console.error('[GESTAO-VULN] ERRO ao carregar vulnerabilidades:', error);
        console.error('[GESTAO-VULN] Stack trace:', error.stack);
        esconderCarregando();
        
        document.getElementById('tbody-vulnerabilidades').innerHTML = `
            <tr>
                <td colspan="10" class="text-center text-danger">
                    <i class="fas fa-exclamation-triangle me-2"></i>
                    Erro ao carregar vulnerabilidades: ${error.message}
                </td>
            </tr>
        `;
    }
}

// Renderizar tabela
function renderizarTabela() {
    const tbody = document.getElementById('tbody-vulnerabilidades');
    
    if (vulnerabilidades.length === 0) {
        tbody.innerHTML = `
            <tr>
                <td colspan="10" class="text-center text-muted">
                    <i class="fas fa-info-circle me-2"></i>
                    Nenhuma vulnerabilidade encontrada
                </td>
            </tr>
        `;
        return;
    }
    
    tbody.innerHTML = vulnerabilidades.map(vuln => {
        console.log('Renderizando vulnerabilidade:', vuln);
        return `
        <tr>
            <td>
                <input type="checkbox" class="vuln-checkbox" data-id="${vuln.id}">
            </td>
            <td>${vuln.id}</td>
            <td>
                <a href="#" onclick="mostrarDetalhes('${vuln.workflowId || vuln.id}'); return false;">
                    ${vuln.titulo}
                </a>
            </td>
            <td>${getBadgeSeveridade(vuln.severidade)}</td>
            <td>
                <span class="badge ${getClasseCVSS(vuln.cvss)}">
                    ${vuln.cvss || 'N/A'}
                </span>
            </td>
            <td>${vuln.sistema || '-'}</td>
            <td>${getBadgeStatus(vuln.status)}</td>
            <td>${getSLABadge(vuln.diasRestantes)}</td>
            <td>${vuln.responsavel || '-'}</td>
            <td>
                <button class="btn btn-info btn-sm" onclick="mostrarDetalhes('${vuln.workflowId || vuln.id}')" title="Ver detalhes">
                    <i class="fas fa-eye"></i>
                </button>
            </td>
        </tr>
    `}).join('');
}

// Badges de severidade (DefectDojo usa severity, não criticidade)
function getBadgeSeveridade(severidade) {
    const sev = (severidade || '').toLowerCase();
    const badges = {
        'critical': '<span class="badge bg-danger">Crítica</span>',
        'high': '<span class="badge bg-warning">Alta</span>',
        'medium': '<span class="badge bg-info">Média</span>',
        'low': '<span class="badge bg-success">Baixa</span>',
        'info': '<span class="badge bg-secondary">Info</span>',
        'informational': '<span class="badge bg-secondary">Info</span>'
    };
    return badges[sev] || '<span class="badge bg-secondary">' + severidade + '</span>';
}

// Badges de criticidade (alias para compatibilidade)
function getBadgeCriticidade(criticidade) {
    return getBadgeSeveridade(criticidade);
}

// Classe CVSS
function getClasseCVSS(cvss) {
    if (cvss >= 9.0) return 'bg-danger';
    if (cvss >= 7.0) return 'bg-warning';
    if (cvss >= 4.0) return 'bg-info';
    return 'bg-success';
}

// Badge de status
function getBadgeStatus(status) {
    const st = (status || '').toLowerCase().replace(/ /g, '_');
    const badges = {
        'aberta': '<span class="badge bg-danger">Aberta</span>',
        'em_correção': '<span class="badge bg-warning">Em Correção</span>',
        'em_validação': '<span class="badge bg-info">Em Validação</span>',
        'validada': '<span class="badge bg-info">Validada</span>',
        'fechada': '<span class="badge bg-success">Fechada</span>'
    };
    return badges[st] || '<span class="badge bg-secondary">' + status + '</span>';
}

// Badge de SLA
function getSLABadge(dias) {
    if (dias < 0) {
        return `<span class="badge bg-danger">${Math.abs(dias)}d atrasado</span>`;
    } else if (dias <= 7) {
        return `<span class="badge bg-warning">${dias}d restantes</span>`;
    } else {
        return `<span class="badge bg-success">${dias}d restantes</span>`;
    }
}

// Renderizar paginação
function renderizarPaginacao(total) {
    const totalPaginas = Math.ceil(total / itensPorPagina);
    const pagination = document.getElementById('pagination');
    
    if (totalPaginas <= 1) {
        pagination.innerHTML = '';
        return;
    }
    
    let html = '';
    
    // Anterior
    html += `
        <li class="page-item ${paginaAtual === 1 ? 'disabled' : ''}">
            <a class="page-link" href="#" onclick="mudarPagina(${paginaAtual - 1}); return false;">
                Anterior
            </a>
        </li>
    `;
    
    // Páginas
    for (let i = 1; i <= totalPaginas; i++) {
        if (i === 1 || i === totalPaginas || (i >= paginaAtual - 2 && i <= paginaAtual + 2)) {
            html += `
                <li class="page-item ${i === paginaAtual ? 'active' : ''}">
                    <a class="page-link" href="#" onclick="mudarPagina(${i}); return false;">
                        ${i}
                    </a>
                </li>
            `;
        } else if (i === paginaAtual - 3 || i === paginaAtual + 3) {
            html += '<li class="page-item disabled"><span class="page-link">...</span></li>';
        }
    }
    
    // Próxima
    html += `
        <li class="page-item ${paginaAtual === totalPaginas ? 'disabled' : ''}">
            <a class="page-link" href="#" onclick="mudarPagina(${paginaAtual + 1}); return false;">
                Próxima
            </a>
        </li>
    `;
    
    pagination.innerHTML = html;
}

// Mudar página
function mudarPagina(pagina) {
    paginaAtual = pagina;
    carregarVulnerabilidades();
}

// Renderizar gráfico de status (Cards Modernos)
function renderizarGraficoStatus(stats) {
    const total = stats.total || 1; // Evitar divisão por zero
    
    const aberta = stats.status_aberta || 0;
    const correcao = stats.status_em_correcao || 0;
    const validada = stats.status_validada || 0;
    const fechada = stats.status_fechada || 0;
    
    // Calcular porcentagens
    const abertaPercent = Math.round((aberta / total) * 100);
    const correcaoPercent = Math.round((correcao / total) * 100);
    const validadaPercent = Math.round((validada / total) * 100);
    const fechadaPercent = Math.round((fechada / total) * 100);
    
    // Atualizar cards
    document.getElementById('status-aberta-count').textContent = aberta.toLocaleString('pt-BR');
    document.getElementById('status-aberta-percent').textContent = abertaPercent + '%';
    
    document.getElementById('status-correcao-count').textContent = correcao.toLocaleString('pt-BR');
    document.getElementById('status-correcao-percent').textContent = correcaoPercent + '%';
    
    document.getElementById('status-validada-count').textContent = validada.toLocaleString('pt-BR');
    document.getElementById('status-validada-percent').textContent = validadaPercent + '%';
    
    document.getElementById('status-fechada-count').textContent = fechada.toLocaleString('pt-BR');
    document.getElementById('status-fechada-percent').textContent = fechadaPercent + '%';
}

// Inicializar eventos
function inicializarEventos() {
    // Aplicar filtros
    document.getElementById('btn-aplicar-filtros').addEventListener('click', aplicarFiltros);
    document.getElementById('btn-limpar-filtros').addEventListener('click', limparFiltros);
    
    // Ações rápidas
    document.getElementById('btn-criar-workflow').addEventListener('click', criarWorkflowMultiplo);
    document.getElementById('btn-gerar-relatorio').addEventListener('click', gerarRelatorio);
    document.getElementById('btn-notificar').addEventListener('click', notificarResponsaveis);
    document.getElementById('btn-exportar').addEventListener('click', exportarExcel);
    document.getElementById('btn-sincronizar').addEventListener('click', sincronizarDefectDojo);
    
    // Selecionar todos
    document.getElementById('select-all').addEventListener('change', function() {
        document.querySelectorAll('.vuln-checkbox').forEach(cb => {
            cb.checked = this.checked;
        });
    });
}

// Aplicar filtros
function aplicarFiltros() {
    console.log('[GESTAO-VULN] Aplicando filtros...');
    
    // Coletar valores dos filtros
    const filtros = {};
    
    const criticidade = document.getElementById('filtro-criticidade').value;
    const status = document.getElementById('filtro-status').value;
    const sla = document.getElementById('filtro-sla').value;
    const sistema = document.getElementById('filtro-sistema').value;
    const busca = document.getElementById('filtro-busca').value.trim();
    const responsavel = document.getElementById('filtro-responsavel').value;
    const servidor = document.getElementById('filtro-servidor').value.trim();
    const ip = document.getElementById('filtro-ip').value.trim();
    
    console.log('[GESTAO-VULN] Valores coletados:', {
        criticidade, status, sla, sistema, busca, responsavel, servidor, ip
    });
    
    // Aplicar filtros não-vazios
    if (criticidade && criticidade !== 'Todas') {
        filtros.severity = criticidade;
        console.log('[GESTAO-VULN] Filtro de criticidade:', criticidade);
    }
    
    if (status && status !== 'Todos') {
        filtros.active = (status === 'Ativa');
        filtros.mitigated = (status === 'Mitigada');
        console.log('[GESTAO-VULN] Filtro de status:', status);
    }
    
    if (sistema && sistema !== 'Todos') {
        filtros.test__engagement__product__name__icontains = sistema;
        console.log('[GESTAO-VULN] Filtro de sistema:', sistema);
    }
    
    if (busca) {
        filtros.title__icontains = busca;
        console.log('[GESTAO-VULN] Filtro de busca:', busca);
    }
    
    if (servidor) {
        filtros.endpoints__host__icontains = servidor;
        console.log('[GESTAO-VULN] Filtro de servidor:', servidor);
    }
    
    if (ip) {
        filtros.endpoints__host__icontains = ip;
        console.log('[GESTAO-VULN] Filtro de IP:', ip);
    }
    
    console.log('[GESTAO-VULN] Filtros finais a aplicar:', filtros);
    
    // Resetar para primeira página
    paginaAtual = 1;
    
    // Recarregar com filtros
    carregarVulnerabilidades(filtros);
}

// Função antiga removida, nova versão acima
function aplicarFiltros_OLD() {
    filtros = {
        criticidade: document.getElementById('filter-criticidade').value,
        status: document.getElementById('filter-status').value,
        sla: document.getElementById('filter-sla').value,
        sistema: document.getElementById('filter-sistema').value,
        busca: document.getElementById('filter-busca').value,
        servidor: document.getElementById('filter-servidor').value,
        ip: document.getElementById('filter-ip').value,
        responsavel: document.getElementById('filter-responsavel').value
    };
    
    // Remover filtros vazios
    Object.keys(filtros).forEach(key => {
        if (!filtros[key]) delete filtros[key];
    });
    
    paginaAtual = 1;
    carregarVulnerabilidades();
}

// Limpar filtros
function limparFiltros() {
    document.getElementById('filter-criticidade').value = '';
    document.getElementById('filter-status').value = '';
    document.getElementById('filter-sla').value = '';
    document.getElementById('filter-sistema').value = '';
    document.getElementById('filter-busca').value = '';
    document.getElementById('filter-servidor').value = '';
    document.getElementById('filter-ip').value = '';
    document.getElementById('filter-responsavel').value = '';
    
    filtros = {};
    paginaAtual = 1;
    carregarVulnerabilidades();
}

// Criar workflow para múltiplas vulnerabilidades
async function criarWorkflowMultiplo() {
    const selecionados = Array.from(document.querySelectorAll('.vuln-checkbox:checked'))
        .map(cb => cb.dataset.id);
    
    if (selecionados.length === 0) {
        alert('Selecione pelo menos uma vulnerabilidade');
        return;
    }
    
    if (confirm(`Criar workflow de correção para ${selecionados.length} vulnerabilidade(s)?`)) {
        try {
            const response = await fetch('/api/workflows', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ vulnerabilidades: selecionados })
            });
            
            if (response.ok) {
                alert('Workflow criado com sucesso!');
                window.location.href = '/workflows';
            } else {
                alert('Erro ao criar workflow');
            }
        } catch (error) {
            console.error('Erro:', error);
            alert('Erro ao criar workflow');
        }
    }
}

// Criar workflow para uma vulnerabilidade
async function criarWorkflowUnico(id) {
    if (confirm('Criar workflow de correção para esta vulnerabilidade?')) {
        try {
            const response = await fetch('/api/workflows', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ vulnerabilidades: [id] })
            });
            
            if (response.ok) {
                alert('Workflow criado com sucesso!');
                window.location.href = '/workflows';
            } else {
                alert('Erro ao criar workflow');
            }
        } catch (error) {
            console.error('Erro:', error);
            alert('Erro ao criar workflow');
        }
    }
}

// Gerar relatório
async function gerarRelatorio() {
    console.log('[GESTAO-VULN] Iniciando geração de relatório');
    
    // Perguntar se deseja enviar por email
    const enviarEmail = confirm('Deseja receber o relatório por email?');
    
    let email = null;
    if (enviarEmail) {
        email = prompt('Digite o email para envio do relatório:');
        
        if (!email || !email.includes('@')) {
            alert('Email inválido');
            return;
        }
    }
    
    try {
        // Mostrar loading
        const loadingIndicator = document.getElementById('loading-indicator');
        if (loadingIndicator) {
            loadingIndicator.classList.remove('d-none');
            loadingIndicator.querySelector('.alert-message').textContent = 'Gerando relatório executivo...';
        }
        
        console.log('[GESTAO-VULN] Fazendo requisição para gerar relatório');
        console.log('[GESTAO-VULN] Email:', email);
        console.log('[GESTAO-VULN] Enviar email:', enviarEmail);
        
        const response = await fetch('/gestao-vulnerabilidades/api/relatorio', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                email: email,
                enviarEmail: enviarEmail
            })
        });
        
        console.log('[GESTAO-VULN] Resposta recebida:', response.status);
        
        const data = await response.json();
        
        console.log('[GESTAO-VULN] Dados:', data);
        
        // Esconder loading
        if (loadingIndicator) {
            loadingIndicator.classList.add('d-none');
        }
        
        if (data.sucesso) {
            alert(data.mensagem);
            
            // Se não enviou por email, oferecer download
            if (!enviarEmail) {
                const filename = data.pdfPath.split('/').pop();
                const downloadUrl = `/gestao-vulnerabilidades/api/relatorio/download/${filename}`;
                
                // Criar link temporário para download
                const link = document.createElement('a');
                link.href = downloadUrl;
                link.download = filename;
                document.body.appendChild(link);
                link.click();
                document.body.removeChild(link);
            }
        } else {
            alert('Erro ao gerar relatório: ' + data.mensagem);
        }
        
    } catch (error) {
        console.error('[GESTAO-VULN] Erro ao gerar relatório:', error);
        
        // Esconder loading
        const loadingIndicator = document.getElementById('loading-indicator');
        if (loadingIndicator) {
            loadingIndicator.classList.add('d-none');
        }
        
        alert('Erro ao gerar relatório: ' + error.message);
    }
}

// Notificar responsáveis
async function notificarResponsaveis() {
    const selecionados = Array.from(document.querySelectorAll('.vuln-checkbox:checked'))
        .map(cb => cb.dataset.id);
    
    if (selecionados.length === 0) {
        alert('Selecione pelo menos uma vulnerabilidade');
        return;
    }
    
    if (confirm(`Notificar responsáveis de ${selecionados.length} vulnerabilidade(s)?`)) {
        alert('Notificações enviadas! (em desenvolvimento)');
    }
}

// Exportar para Excel
async function exportarExcel() {
    window.location.href = '/api/vulnerabilidades/exportar?' + new URLSearchParams(filtros);
}

// Sincronizar com DefectDojo
async function sincronizarDefectDojo() {
    if (confirm('Sincronizar vulnerabilidades com DefectDojo?')) {
        alert('Sincronizando... (em desenvolvimento)');
    }
}

// Mostrar detalhes da vulnerabilidade (redireciona para página de workflow)
function mostrarDetalhes(workflowId) {
    if (workflowId) {
        // Redirecionar para a página de detalhes do workflow
        window.location.href = `/workflows/${workflowId}`;
    } else {
        alert('ID do workflow não encontrado');
    }
}


/**
 * Renderizar Kanban Board
 */
function renderizarKanban(workflows) {
    console.log('[renderizarKanban] Renderizando', workflows.length, 'workflows');
    
    // Limpar colunas
    const kanbanTriagem = document.getElementById('kanban-triagem');
    const kanbanAtribuido = document.getElementById('kanban-atribuido');
    const kanbanEmCorrecao = document.getElementById('kanban-correcao');
    const kanbanEmValidacao = document.getElementById('kanban-validacao');
    const kanbanConcluido = document.getElementById('kanban-concluido');

    if (!kanbanTriagem && !kanbanAtribuido && !kanbanEmCorrecao && !kanbanEmValidacao && !kanbanConcluido) {
        // Não estamos em uma página com o Kanban, sair silenciosamente
        return;
    }

    if (kanbanTriagem) kanbanTriagem.innerHTML = '';
    if (kanbanAtribuido) kanbanAtribuido.innerHTML = '';
    if (kanbanEmCorrecao) kanbanEmCorrecao.innerHTML = '';
    if (kanbanEmValidacao) kanbanEmValidacao.innerHTML = '';
    if (kanbanConcluido) kanbanConcluido.innerHTML = '';
    
    // Contadores
    const counts = {
        triagem: 0,
        atribuido: 0,
        'em-correcao': 0,
        'em-validacao': 0,
        concluido: 0
    };
    
    // Agrupar workflows por status
    workflows.forEach(w => {
        try {
            const card = criarCardKanban(w);
            const status = mapearStatusParaKanban(w.status);
            
            const coluna = document.getElementById(`kanban-${status}`);
            if (coluna) {
                coluna.appendChild(card);
                counts[status] = (counts[status] || 0) + 1;
            }
        } catch (error) {
            console.error('Erro ao renderizar card Kanban para o workflow:', w, error);
        }
    });
    
    // Atualizar contadores
    if (document.getElementById('count-triagem')) document.getElementById('count-triagem').textContent = counts.triagem;
    if (document.getElementById('count-atribuido')) document.getElementById('count-atribuido').textContent = counts.atribuido;
    if (document.getElementById('count-correcao')) document.getElementById('count-correcao').textContent = counts['em-correcao'];
    if (document.getElementById('count-validacao')) document.getElementById('count-validacao').textContent = counts['em-validacao'];
    if (document.getElementById('count-concluido')) document.getElementById('count-concluido').textContent = counts.concluido;
    
    console.log('[renderizarKanban] Contadores:', counts);
}

/**
 * Mapear status do workflow para coluna do Kanban
 */
function mapearStatusParaKanban(status) {
    const statusLower = (status || '').toLowerCase();
    
    if (statusLower.includes('triagem') || statusLower === 'pendente' || statusLower === 'novo' || statusLower === 'aberta') {
        return 'triagem';
    } else if (statusLower.includes('atribuido')) {
        return 'atribuido';
    } else if (statusLower.includes('correcao') || statusLower.includes('andamento') || statusLower === 'em_correcao' || statusLower === 'em correção' || statusLower === 'em andamento') {
        return 'em-correcao';
    } else if (statusLower.includes('validacao') || statusLower.includes('analise') || statusLower === 'validada' || statusLower === 'em validação' || statusLower === 'aguardando validacao') {
        return 'em-validacao';
    } else if (statusLower.includes('concluido') || statusLower.includes('fechada') || statusLower === 'resolvida') {
        return 'concluido';
    }
    
    // Se o status não for mapeado, retorna 'triagem'
    return 'triagem';
}

/**
 * Criar card do Kanban
 */
function criarCardKanban(workflow) {
    const card = document.createElement('div');
    card.className = 'kanban-card mb-3';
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
    const severidadeBadge = getBadgeSeveridade(workflow.severidade || workflow.severity || 'N/A');
    
    // Calcular dias restantes
    let diasRestantes = 0;
    let slaBadge = '';
    if (workflow.prazoEstimado) {
        const agora = new Date();
        const prazo = new Date(workflow.prazoEstimado);
        diasRestantes = Math.ceil((prazo - agora) / (1000 * 60 * 60 * 24));
        slaBadge = getSLABadge(diasRestantes);
    }
    
    card.innerHTML = `
        <div class="d-flex justify-content-between align-items-start mb-2">
            ${severidadeBadge}
            ${slaBadge}
        </div>
        <h6 class="mb-2" style="font-size: 0.9rem; font-weight: 600;">
            ${workflow.vulnerabilidadeNome || workflow.titulo || workflow.vulnerabilidade?.titulo || 'Sem título'}
        </h6>
        <div class="small text-muted mb-2">
            <i class="fas fa-server me-1"></i>
            ${workflow.hostName || workflow.hostId || workflow.sistema || workflow.vulnerabilidade?.host || '-'}
        </div>
        <div class="small text-muted">
            <i class="fas fa-user me-1"></i>
            ${workflow.grupoResponsavelAtual || workflow.responsavel || workflow.vulnerabilidade?.responsavel || 'Não atribuído'}
        </div>
    `;
    
    // Click para ver detalhes
    card.addEventListener('click', () => {
        mostrarDetalhes(workflow.workflowId || workflow._id || workflow.id);
    });
    
    return card;
}

/**
 * Atualizar carregamento de vulnerabilidades para incluir Kanban
 */
const carregarVulnerabilidadesOriginal = carregarVulnerabilidades;
carregarVulnerabilidades = async function(filtrosParam = {}) {
    await carregarVulnerabilidadesOriginal(filtrosParam);
    
    // Renderizar Kanban também
    if (vulnerabilidades && vulnerabilidades.length > 0) {
        renderizarKanban(vulnerabilidades);
    }
};
