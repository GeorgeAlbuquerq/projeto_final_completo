/**
 * Script para funcionalidades do MongoDB Test
 */
document.addEventListener('DOMContentLoaded', function() {
    // Formulário de teste de conexão
    const testeConexaoForm = document.querySelector('form[action="/mongodb-test/testar-conexao"]');
    if (testeConexaoForm) {
        testeConexaoForm.addEventListener('submit', function(event) {
            event.preventDefault();
            
            const uriInput = this.querySelector('#uri');
            const uri = uriInput.value.trim();
            
            if (!uri) {
                alert('Por favor, informe a URI de conexão.');
                return;
            }
            
            // Mostrar indicador de carregamento
            const submitBtn = this.querySelector('button[type="submit"]');
            const originalText = submitBtn.textContent;
            submitBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Testando...';
            submitBtn.disabled = true;
            
            // Fazer requisição para testar conexão
            fetch('/mongodb-test/testar-conexao', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ uri })
            })
            .then(response => response.json())
            .then(data => {
                // Criar elemento para mostrar resultado
                let resultadoElement = document.querySelector('.mt-4');
                if (!resultadoElement) {
                    resultadoElement = document.createElement('div');
                    resultadoElement.className = 'mt-4';
                    testeConexaoForm.parentNode.appendChild(resultadoElement);
                }
                
                if (data.status === 'success') {
                    resultadoElement.innerHTML = `
                        <div class="alert alert-success" role="alert">
                            <h5>${data.message}</h5>
                            <p><strong>Ping:</strong> ${data.ping}</p>
                            <p><strong>Versão:</strong> ${data.version}</p>
                            <p><strong>URI:</strong> ${data.uri}</p>
                        </div>
                    `;
                } else {
                    resultadoElement.innerHTML = `
                        <div class="alert alert-danger" role="alert">
                            <h5>${data.message}</h5>
                            <p><strong>URI:</strong> ${data.uri}</p>
                        </div>
                    `;
                }
            })
            .catch(error => {
                console.error('Erro ao testar conexão:', error);
                alert('Erro ao testar conexão. Verifique o console para mais detalhes.');
            })
            .finally(() => {
                // Restaurar botão
                submitBtn.textContent = originalText;
                submitBtn.disabled = false;
            });
        });
    }
    
    // Formulário de inicialização do banco de dados
    const inicializarForm = document.querySelector('form[action="/mongodb-test/inicializar"]');
    if (inicializarForm) {
        inicializarForm.addEventListener('submit', function(event) {
            event.preventDefault();
            
            const uriInput = this.querySelector('#uri-init');
            const uri = uriInput.value.trim();
            
            if (!uri) {
                alert('Por favor, informe a URI de conexão.');
                return;
            }
            
            // Confirmar ação
            if (!confirm('Esta operação irá criar novas coleções e pode sobrescrever dados existentes. Deseja continuar?')) {
                return;
            }
            
            // Mostrar indicador de carregamento
            const submitBtn = this.querySelector('button[type="submit"]');
            const originalText = submitBtn.textContent;
            submitBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Inicializando...';
            submitBtn.disabled = true;
            
            // Fazer requisição para inicializar banco de dados
            fetch('/mongodb-test/inicializar', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ uri })
            })
            .then(response => response.json())
            .then(data => {
                if (data.status === 'success') {
                    alert(data.message);
                } else {
                    alert(`Erro: ${data.message}`);
                }
            })
            .catch(error => {
                console.error('Erro ao inicializar banco de dados:', error);
                alert('Erro ao inicializar banco de dados. Verifique o console para mais detalhes.');
            })
            .finally(() => {
                // Restaurar botão
                submitBtn.textContent = originalText;
                submitBtn.disabled = false;
            });
        });
    }
    
    // Formulário de execução de consulta
    const consultaForm = document.querySelector('form[action="/mongodb-test/executar-consulta"]');
    if (consultaForm) {
        consultaForm.addEventListener('submit', function(event) {
            event.preventDefault();
            
            const uriInput = this.querySelector('#uri-query');
            const consultaInput = this.querySelector('#consulta');
            const uri = uriInput.value.trim();
            const consulta = consultaInput.value.trim();
            
            if (!uri) {
                alert('Por favor, informe a URI de conexão.');
                return;
            }
            
            if (!consulta) {
                alert('Por favor, informe a consulta a ser executada.');
                return;
            }
            
            // Validar JSON
            try {
                JSON.parse(consulta);
            } catch (error) {
                alert('A consulta deve ser um JSON válido.');
                return;
            }
            
            // Mostrar indicador de carregamento
            const submitBtn = this.querySelector('button[type="submit"]');
            const originalText = submitBtn.textContent;
            submitBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Executando...';
            submitBtn.disabled = true;
            
            // Fazer requisição para executar consulta
            fetch('/mongodb-test/executar-consulta', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ uri, consulta: JSON.parse(consulta) })
            })
            .then(response => response.json())
            .then(data => {
                // Criar elemento para mostrar resultado
                let resultadoElement = document.querySelector('.mt-4');
                if (!resultadoElement) {
                    resultadoElement = document.createElement('div');
                    resultadoElement.className = 'mt-4';
                    consultaForm.parentNode.appendChild(resultadoElement);
                }
                
                if (data.status === 'success') {
                    resultadoElement.innerHTML = `
                        <div class="alert alert-success" role="alert">
                            <h5>${data.message}</h5>
                        </div>
                        <div class="card bg-light">
                            <div class="card-header">
                                Resultado
                            </div>
                            <div class="card-body">
                                <pre class="mb-0"><code>${JSON.stringify(data.data, null, 2)}</code></pre>
                            </div>
                        </div>
                    `;
                } else {
                    resultadoElement.innerHTML = `
                        <div class="alert alert-danger" role="alert">
                            <h5>${data.message}</h5>
                        </div>
                    `;
                }
            })
            .catch(error => {
                console.error('Erro ao executar consulta:', error);
                alert('Erro ao executar consulta. Verifique o console para mais detalhes.');
            })
            .finally(() => {
                // Restaurar botão
                submitBtn.textContent = originalText;
                submitBtn.disabled = false;
            });
        });
    }
});
