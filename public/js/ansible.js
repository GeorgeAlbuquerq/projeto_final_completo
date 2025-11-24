/**
 * Script para funcionalidades do Ansible
 */
document.addEventListener('DOMContentLoaded', function() {
    // Botões para executar playbook
    const executarBtns = document.querySelectorAll('.executar-playbook');
    executarBtns.forEach(btn => {
        btn.addEventListener('click', function() {
            const playbookId = this.getAttribute('data-id');
            executarPlaybook(playbookId);
        });
    });
    
    // Botões para ver detalhes de execução
    const detalhesBtns = document.querySelectorAll('.ver-detalhes');
    detalhesBtns.forEach(btn => {
        btn.addEventListener('click', function() {
            const execucaoId = this.getAttribute('data-id');
            verDetalhesExecucao(execucaoId);
        });
    });
    
    // Botões para corrigir vulnerabilidade
    const corrigirBtns = document.querySelectorAll('.corrigir-vuln');
    corrigirBtns.forEach(btn => {
        btn.addEventListener('click', function() {
            const vulnId = this.getAttribute('data-id');
            corrigirVulnerabilidade(vulnId);
        });
    });
    
    // Checkbox para selecionar todas as vulnerabilidades
    const selecionarTodasCheck = document.getElementById('selecionarTodas');
    if (selecionarTodasCheck) {
        selecionarTodasCheck.addEventListener('change', function() {
            const vulnChecks = document.querySelectorAll('.vuln-checkbox');
            vulnChecks.forEach(check => {
                check.checked = this.checked;
            });
        });
    }
    
    // Botão para corrigir todas as vulnerabilidades selecionadas
    const corrigirTodasBtn = document.getElementById('corrigirTodasBtn');
    if (corrigirTodasBtn) {
        corrigirTodasBtn.addEventListener('click', function() {
            const vulnChecks = document.querySelectorAll('.vuln-checkbox:checked');
            const vulnIds = Array.from(vulnChecks).map(check => check.value);
            
            if (vulnIds.length === 0) {
                alert('Selecione pelo menos uma vulnerabilidade para corrigir.');
                return;
            }
            
            corrigirMultiplasVulnerabilidades(vulnIds);
        });
    }
    
    // Botão para salvar novo playbook
    const salvarPlaybookBtn = document.getElementById('salvarPlaybookBtn');
    if (salvarPlaybookBtn) {
        salvarPlaybookBtn.addEventListener('click', function() {
            const form = document.getElementById('novoPlaybookForm');
            if (form.checkValidity()) {
                const formData = new FormData(form);
                const playbookData = Object.fromEntries(formData.entries());
                
                // Converter sistemas para array
                if (playbookData.sistemas) {
                    const sistemasSelect = document.getElementById('playbookSistemas');
                    playbookData.sistemas = Array.from(sistemasSelect.selectedOptions).map(option => option.value);
                }
                
                salvarPlaybook(playbookData);
                
                // Fechar modal
                const modal = bootstrap.Modal.getInstance(document.getElementById('novoPlaybookModal'));
                modal.hide();
            } else {
                form.reportValidity();
            }
        });
    }
    
    // Formulário de configurações do Ansible
    const ansibleConfigForm = document.getElementById('ansibleConfigForm');
    if (ansibleConfigForm) {
        ansibleConfigForm.addEventListener('submit', function(event) {
            event.preventDefault();
            const formData = new FormData(this);
            const configData = Object.fromEntries(formData.entries());
            
            // Converter checkboxes para boolean
            configData.enableLogging = !!formData.get('enableLogging');
            configData.enableNotifications = !!formData.get('enableNotifications');
            configData.autoCorrection = !!formData.get('autoCorrection');
            configData.useVault = !!formData.get('useVault');
            
            salvarConfiguracoes(configData);
        });
    }
    
    // Função para executar playbook
    function executarPlaybook(playbookId) {
        // Mostrar indicador de carregamento
        const btn = document.querySelector(`.executar-playbook[data-id="${playbookId}"]`);
        const originalHtml = btn.innerHTML;
        btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Executando...';
        btn.disabled = true;
        
        // Fazer requisição para executar playbook
        fetch(`/ansible/executar/${playbookId}`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            }
        })
        .then(response => response.json())
        .then(data => {
            if (data.success) {
                // Mostrar mensagem de sucesso
                alert(`Playbook executado com sucesso! ID da execução: ${data.execucaoId}`);
                
                // Atualizar status do playbook
                const statusElement = btn.closest('.card').querySelector('.badge');
                statusElement.className = 'badge bg-success';
                statusElement.textContent = 'Sucesso';
                
                // Atualizar última execução
                const ultimaExecucaoElement = btn.closest('.card').querySelector('p:nth-of-type(3)');
                const hoje = new Date().toLocaleDateString('pt-BR');
                ultimaExecucaoElement.innerHTML = `<strong>Última Execução:</strong> ${hoje}`;
                
                // Redirecionar para detalhes da execução
                setTimeout(() => {
                    verDetalhesExecucao(data.execucaoId);
                }, 1000);
            } else {
                // Mostrar mensagem de erro
                alert(`Erro ao executar playbook: ${data.message}`);
            }
        })
        .catch(error => {
            console.error('Erro ao executar playbook:', error);
            alert('Erro ao executar playbook. Verifique o console para mais detalhes.');
        })
        .finally(() => {
            // Restaurar botão
            btn.innerHTML = originalHtml;
            btn.disabled = false;
        });
    }
    
    // Função para ver detalhes de execução
    function verDetalhesExecucao(execucaoId) {
        // Mostrar modal
        const modal = new bootstrap.Modal(document.getElementById('detalhesExecucaoModal'));
        modal.show();
        
        // Mostrar indicador de carregamento
        const contentElement = document.getElementById('detalhesExecucaoContent');
        contentElement.innerHTML = `
            <div class="text-center">
                <div class="spinner-border text-primary" role="status">
                    <span class="visually-hidden">Carregando...</span>
                </div>
                <p>Carregando detalhes...</p>
            </div>
        `;
        
        // Fazer requisição para obter detalhes
        fetch(`/ansible/execucao/${execucaoId}`)
        .then(response => response.json())
        .then(data => {
            if (data.success) {
                // Atualizar título do modal
                document.getElementById('detalhesExecucaoModalLabel').textContent = `Detalhes da Execução: ${data.execucao.playbook}`;
                
                // Preencher conteúdo do modal
                contentElement.innerHTML = `
                    <div class="row mb-3">
                        <div class="col-md-6">
                            <p><strong>ID:</strong> ${data.execucao.id}</p>
                            <p><strong>Playbook:</strong> ${data.execucao.playbook}</p>
                            <p><strong>Data Início:</strong> ${new Date(data.execucao.dataInicio).toLocaleString()}</p>
                            <p><strong>Data Fim:</strong> ${new Date(data.execucao.dataFim).toLocaleString()}</p>
                        </div>
                        <div class="col-md-6">
                            <p><strong>Status:</strong> <span class="badge bg-${data.execucao.status === 'Sucesso' ? 'success' : 'danger'}">${data.execucao.status}</span></p>
                            <p><strong>Duração:</strong> ${calcularDuracao(data.execucao.dataInicio, data.execucao.dataFim)}</p>
                        </div>
                    </div>
                    
                    <h5>Servidores</h5>
                    <div class="table-responsive mb-3">
                        <table class="table table-bordered table-hover">
                            <thead class="table-light">
                                <tr>
                                    <th>Nome</th>
                                    <th>IP</th>
                                    <th>Status</th>
                                    <th>Detalhes</th>
                                    <th>Tempo</th>
                                </tr>
                            </thead>
                            <tbody>
                                ${data.execucao.servidores.map(servidor => `
                                    <tr>
                                        <td>${servidor.nome}</td>
                                        <td>${servidor.ip}</td>
                                        <td><span class="badge bg-${servidor.status === 'Sucesso' ? 'success' : 'danger'}">${servidor.status}</span></td>
                                        <td>${servidor.detalhes}</td>
                                        <td>${servidor.tempo}</td>
                                    </tr>
                                `).join('')}
                            </tbody>
                        </table>
                    </div>
                    
                    <h5>Tarefas</h5>
                    <div class="table-responsive">
                        <table class="table table-bordered table-hover">
                            <thead class="table-light">
                                <tr>
                                    <th>Nome</th>
                                    <th>Status</th>
                                    <th>Tempo</th>
                                </tr>
                            </thead>
                            <tbody>
                                ${data.execucao.tarefas.map(tarefa => `
                                    <tr>
                                        <td>${tarefa.nome}</td>
                                        <td><span class="badge bg-${tarefa.status === 'Sucesso' ? 'success' : 'danger'}">${tarefa.status}</span></td>
                                        <td>${tarefa.tempo}</td>
                                    </tr>
                                `).join('')}
                            </tbody>
                        </table>
                    </div>
                `;
            } else {
                // Mostrar mensagem de erro
                contentElement.innerHTML = `
                    <div class="alert alert-danger">
                        Erro ao carregar detalhes da execução: ${data.message}
                    </div>
                `;
            }
        })
        .catch(error => {
            console.error('Erro ao obter detalhes da execução:', error);
            contentElement.innerHTML = `
                <div class="alert alert-danger">
                    Erro ao carregar detalhes da execução. Verifique o console para mais detalhes.
                </div>
            `;
        });
    }
    
    // Função para corrigir vulnerabilidade
    function corrigirVulnerabilidade(vulnId) {
        // Confirmar ação
        if (!confirm('Deseja realmente iniciar a correção automatizada desta vulnerabilidade?')) {
            return;
        }
        
        // Mostrar indicador de carregamento
        const btn = document.querySelector(`.corrigir-vuln[data-id="${vulnId}"]`);
        const originalHtml = btn.innerHTML;
        btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Corrigindo...';
        btn.disabled = true;
        
        // Fazer requisição para corrigir vulnerabilidade
        fetch(`/ansible/corrigir-vulnerabilidade/${vulnId}`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            }
        })
        .then(response => response.json())
        .then(data => {
            if (data.success) {
                // Mostrar mensagem de sucesso
                alert(`Correção iniciada com sucesso! ID da execução: ${data.execucaoId}`);
                
                // Atualizar status da vulnerabilidade
                const row = btn.closest('tr');
                const statusCell = row.querySelector('td:nth-of-type(6)');
                statusCell.textContent = 'Em correção';
                
                // Redirecionar para detalhes da execução
                setTimeout(() => {
                    verDetalhesExecucao(data.execucaoId);
                }, 1000);
            } else {
                // Mostrar mensagem de erro
                alert(`Erro ao iniciar correção: ${data.message}`);
            }
        })
        .catch(error => {
            console.error('Erro ao corrigir vulnerabilidade:', error);
            alert('Erro ao iniciar correção. Verifique o console para mais detalhes.');
        })
        .finally(() => {
            // Restaurar botão
            btn.innerHTML = originalHtml;
            btn.disabled = false;
        });
    }
    
    // Função para corrigir múltiplas vulnerabilidades
    function corrigirMultiplasVulnerabilidades(vulnIds) {
        // Confirmar ação
        if (!confirm(`Deseja realmente iniciar a correção automatizada de ${vulnIds.length} vulnerabilidades?`)) {
            return;
        }
        
        // Mostrar indicador de carregamento
        const btn = document.getElementById('corrigirTodasBtn');
        const originalHtml = btn.innerHTML;
        btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Corrigindo...';
        btn.disabled = true;
        
        // Fazer requisição para corrigir vulnerabilidades
        fetch('/ansible/corrigir-vulnerabilidades', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ ids: vulnIds })
        })
        .then(response => response.json())
        .then(data => {
            if (data.success) {
                // Mostrar mensagem de sucesso
                alert(`Correção iniciada com sucesso! ${data.execucoes.length} execuções iniciadas.`);
                
                // Atualizar status das vulnerabilidades
                vulnIds.forEach(id => {
                    const row = document.querySelector(`.vuln-checkbox[value="${id}"]`).closest('tr');
                    const statusCell = row.querySelector('td:nth-of-type(6)');
                    statusCell.textContent = 'Em correção';
                });
                
                // Desmarcar checkboxes
                document.getElementById('selecionarTodas').checked = false;
                document.querySelectorAll('.vuln-checkbox').forEach(check => {
                    check.checked = false;
                });
                
                // Redirecionar para histórico de execuções
                setTimeout(() => {
                    document.getElementById('historico-tab').click();
                }, 1000);
            } else {
                // Mostrar mensagem de erro
                alert(`Erro ao iniciar correção: ${data.message}`);
            }
        })
        .catch(error => {
            console.error('Erro ao corrigir vulnerabilidades:', error);
            alert('Erro ao iniciar correção. Verifique o console para mais detalhes.');
        })
        .finally(() => {
            // Restaurar botão
            btn.innerHTML = originalHtml;
            btn.disabled = false;
        });
    }
    
    // Função para salvar playbook
    function salvarPlaybook(playbookData) {
        // Fazer requisição para salvar playbook
        fetch('/ansible/playbooks', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(playbookData)
        })
        .then(response => response.json())
        .then(data => {
            if (data.success) {
                // Mostrar mensagem de sucesso
                alert('Playbook salvo com sucesso!');
                
                // Recarregar página para mostrar novo playbook
                window.location.reload();
            } else {
                // Mostrar mensagem de erro
                alert(`Erro ao salvar playbook: ${data.message}`);
            }
        })
        .catch(error => {
            console.error('Erro ao salvar playbook:', error);
            alert('Erro ao salvar playbook. Verifique o console para mais detalhes.');
        });
    }
    
    // Função para salvar configurações
    function salvarConfiguracoes(configData) {
        // Fazer requisição para salvar configurações
        fetch('/ansible/configuracoes', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(configData)
        })
        .then(response => response.json())
        .then(data => {
            if (data.success) {
                // Mostrar mensagem de sucesso
                alert('Configurações salvas com sucesso!');
            } else {
                // Mostrar mensagem de erro
                alert(`Erro ao salvar configurações: ${data.message}`);
            }
        })
        .catch(error => {
            console.error('Erro ao salvar configurações:', error);
            alert('Erro ao salvar configurações. Verifique o console para mais detalhes.');
        });
    }
    
    // Função para calcular duração entre duas datas
    function calcularDuracao(inicio, fim) {
        const dataInicio = new Date(inicio);
        const dataFim = new Date(fim);
        const diff = Math.abs(dataFim - dataInicio) / 1000; // em segundos
        
        const horas = Math.floor(diff / 3600);
        const minutos = Math.floor((diff % 3600) / 60);
        const segundos = Math.floor(diff % 60);
        
        return `${horas}h ${minutos}m ${segundos}s`;
    }
});
