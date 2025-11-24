/**
 * API para criar workflows a partir de vulnerabilidades
 */
const express = require('express');
const router = express.Router();

module.exports = function(db) {
    /**
     * POST /api/workflows/criar
     * Criar novo workflow a partir de uma vulnerabilidade
     */
    router.post('/criar', async (req, res) => {
        try {
            const { vulnerabilidadeId, observacao, notificar } = req.body;
            
            if (!vulnerabilidadeId) {
                return res.status(400).json({
                    sucesso: false,
                    mensagem: 'ID da vulnerabilidade é obrigatório'
                });
            }
            
            // Buscar dados da vulnerabilidade no DefectDojo
            // (Aqui você deve fazer a chamada real para a API do DefectDojo)
            const vulnerabilidade = await buscarVulnerabilidadeDefectDojo(vulnerabilidadeId);
            
            if (!vulnerabilidade) {
                return res.status(404).json({
                    sucesso: false,
                    mensagem: 'Vulnerabilidade não encontrada no DefectDojo'
                });
            }
            
            // Criar workflow
            const workflow = {
                vulnerabilidadeId: vulnerabilidadeId,
                vulnerabilidadeNome: vulnerabilidade.title,
                severidade: vulnerabilidade.severity,
                hostName: vulnerabilidade.host || vulnerabilidade.endpoint,
                hostId: vulnerabilidade.host_id,
                descricao: vulnerabilidade.description,
                solucao: vulnerabilidade.mitigation,
                status: 'triagem',
                observacoes: observacao || '',
                criadoPor: req.user?.username || req.user?.email || 'Sistema',
                criadoEm: new Date(),
                atualizadoEm: new Date()
            };
            
            // Inserir no banco
            const result = await db.collection('workflows').insertOne(workflow);
            workflow._id = result.insertedId;
            
            // Enviar notificação se solicitado
            if (notificar) {
                await enviarNotificacaoNovoWorkflow(workflow);
            }
            
            res.json({
                sucesso: true,
                mensagem: 'Workflow criado com sucesso',
                workflow: workflow
            });
            
        } catch (error) {
            console.error('Erro ao criar workflow:', error);
            res.status(500).json({
                sucesso: false,
                mensagem: 'Erro ao criar workflow: ' + error.message
            });
        }
    });
    
    /**
     * PUT /api/workflows/:id/atribuir
     * Atribuir workflow para grupo e pessoa
     */
    router.put('/:id/atribuir', async (req, res) => {
        try {
            const { id } = req.params;
            const { grupoId, pessoaId, prioridade, prazoEstimado, observacoes, notificar, gerarRelatorio } = req.body;
            
            if (!grupoId || !pessoaId) {
                return res.status(400).json({
                    sucesso: false,
                    mensagem: 'Grupo e pessoa são obrigatórios'
                });
            }
            
            // Buscar dados do grupo e pessoa
            const grupo = await db.collection('grupos').findOne({ _id: new require('mongodb').ObjectId(grupoId) });
            const pessoa = await db.collection('usuarios').findOne({ _id: new require('mongodb').ObjectId(pessoaId) });
            
            if (!grupo || !pessoa) {
                return res.status(404).json({
                    sucesso: false,
                    mensagem: 'Grupo ou pessoa não encontrados'
                });
            }
            
            // Atualizar workflow
            const updateData = {
                grupoResponsavel: grupo.nome,
                grupoResponsavelId: grupoId,
                responsavel: pessoa.nome || pessoa.username,
                responsavelId: pessoaId,
                responsavelEmail: pessoa.email,
                prioridade: prioridade || 'media',
                prazoEstimado: new Date(prazoEstimado),
                status: 'atribuido',
                observacoesAtribuicao: observacoes || '',
                atribuidoPor: req.user?.username || req.user?.email || 'Sistema',
                atribuidoEm: new Date(),
                atualizadoEm: new Date()
            };
            
            await db.collection('workflows').updateOne(
                { _id: new require('mongodb').ObjectId(id) },
                { $set: updateData }
            );
            
            // Buscar workflow atualizado
            const workflow = await db.collection('workflows').findOne({ _id: new require('mongodb').ObjectId(id) });
            
            // Enviar notificação
            if (notificar && pessoa.email) {
                await enviarNotificacaoAtribuicao(workflow, pessoa);
            }
            
            // Gerar relatório
            let relatorioUrl = null;
            if (gerarRelatorio) {
                relatorioUrl = await gerarRelatorioAtribuicao(workflow);
            }
            
            res.json({
                sucesso: true,
                mensagem: 'Workflow atribuído com sucesso',
                workflow: workflow,
                relatorioUrl: relatorioUrl
            });
            
        } catch (error) {
            console.error('Erro ao atribuir workflow:', error);
            res.status(500).json({
                sucesso: false,
                mensagem: 'Erro ao atribuir workflow: ' + error.message
            });
        }
    });
    
    return router;
};

/**
 * Buscar vulnerabilidade no DefectDojo
 */
async function buscarVulnerabilidadeDefectDojo(vulnId) {
    // TODO: Implementar chamada real para API do DefectDojo
    // Por enquanto, retorna dados mock
    return {
        id: vulnId,
        title: `Vulnerabilidade ${vulnId}`,
        severity: 'High',
        description: 'Descrição da vulnerabilidade',
        mitigation: 'Solução recomendada',
        host: 'servidor-01',
        endpoint: '/api/endpoint'
    };
}

/**
 * Enviar notificação de novo workflow
 */
async function enviarNotificacaoNovoWorkflow(workflow) {
    // TODO: Implementar envio de email
    console.log('[NOTIFICAÇÃO] Novo workflow criado:', workflow._id);
    
    const emailHTML = `
        <h2>Novo Workflow Criado</h2>
        <p>Um novo workflow foi criado e está aguardando triagem.</p>
        <ul>
            <li><strong>Workflow:</strong> ${workflow._id}</li>
            <li><strong>Vulnerabilidade:</strong> ${workflow.vulnerabilidadeNome}</li>
            <li><strong>Severidade:</strong> ${workflow.severidade}</li>
            <li><strong>Host:</strong> ${workflow.hostName}</li>
        </ul>
        <p><a href="http://10.222.80.27:4000/fluxo-processo">Acessar Fluxo de Processo</a></p>
    `;
    
    // Aqui você enviaria o email para a equipe ETIR
    return true;
}

/**
 * Enviar notificação de atribuição
 */
async function enviarNotificacaoAtribuicao(workflow, pessoa) {
    console.log('[NOTIFICAÇÃO] Workflow atribuído para:', pessoa.email);
    
    const emailHTML = `
        <h2>Workflow Atribuído Para Você</h2>
        <p>Olá ${pessoa.nome || pessoa.username},</p>
        <p>Um workflow foi atribuído para você:</p>
        <ul>
            <li><strong>Workflow:</strong> ${workflow._id}</li>
            <li><strong>Vulnerabilidade:</strong> ${workflow.vulnerabilidadeNome}</li>
            <li><strong>Severidade:</strong> ${workflow.severidade}</li>
            <li><strong>Host:</strong> ${workflow.hostName}</li>
            <li><strong>Prazo:</strong> ${new Date(workflow.prazoEstimado).toLocaleDateString('pt-BR')}</li>
        </ul>
        <p><a href="http://10.222.80.27:4000/workflows/${workflow._id}">Acessar Workflow</a></p>
    `;
    
    // TODO: Implementar envio real de email
    return true;
}

/**
 * Gerar relatório de atribuição
 */
async function gerarRelatorioAtribuicao(workflow) {
    // TODO: Implementar geração de PDF
    console.log('[RELATÓRIO] Gerando relatório para workflow:', workflow._id);
    
    // Por enquanto, retorna URL mock
    return `/relatorios/atribuicao-${workflow._id}.pdf`;
}
