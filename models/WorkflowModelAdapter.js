/**
 * Adaptador para o WorkflowModel
 * 
 * Este arquivo serve como adaptador entre o controller e o modelo,
 * garantindo compatibilidade com as chamadas existentes.
 */

const { MongoClient, ObjectId } = require('mongodb');
const WorkflowModelClass = require('./WorkflowModel');
const { getDb } = require('../config/database');

// Instância singleton do modelo
let workflowModelInstance = null;

/**
 * Inicializa o modelo com a conexão do banco de dados
 */
function initializeModel() {
    if (!workflowModelInstance) {
        try {
            const db = getDb();
            workflowModelInstance = new WorkflowModelClass(db);
            console.log('WorkflowModel inicializado com sucesso');
        } catch (error) {
            console.error('Erro ao inicializar WorkflowModel:', error);
            throw error;
        }
    }
    return workflowModelInstance;
}

/**
 * Garante que o modelo está inicializado antes de qualquer operação
 */
function ensureModelInitialized() {
    if (!workflowModelInstance) {
        return initializeModel();
    }
    return workflowModelInstance;
}

/**
 * Adaptador para métodos estáticos compatíveis com o controller
 */
const WorkflowModelAdapter = {
    /**
     * Listar workflows (adaptador para listarWorkflows)
     */
    listar: async function(filtros = {}, opcoes = {}) {
        const model = ensureModelInitialized();
        const resultado = await model.listarWorkflows(filtros, {
            page: opcoes.page || 1,
            limit: opcoes.limit || 20
        });
        
        // Adaptar formato de retorno para o esperado pelo controller
        return {
            docs: resultado.workflows,
            page: resultado.pagina,
            totalPages: resultado.totalPaginas,
            totalDocs: resultado.total
        };
    },
    
    /**
     * Obter resumo (adaptador direto)
     */
    obterResumo: async function() {
        const model = ensureModelInitialized();
        return await model.obterResumo();
    },
    
    /**
     * Buscar workflow por ID e popular dados da vulnerabilidade
     */
    buscarPorId: async function(id) {
        const model = ensureModelInitialized();
        const db = getDb();
        const defectDojoService = require('../config/defectdojo');
        
        // Buscar workflow no MongoDB
        const workflow = await db.collection('workflows').findOne({ _id: new ObjectId(id) });
        
        if (!workflow) {
            return null;
        }
        
        // Tentar buscar dados da vulnerabilidade no DefectDojo
        try {
            if (workflow.vulnerabilidadeId) {
                console.log(`[WorkflowAdapter] Buscando dados da vulnerabilidade ${workflow.vulnerabilidadeId} no DefectDojo...`);
                const vulnData = await defectDojoService.getVulnerabilidade(workflow.vulnerabilidadeId);
                
                if (vulnData) {
                    // Popular objeto vulnerabilidade com dados do DefectDojo
                    workflow.vulnerabilidade = {
                        id: vulnData.id,
                        titulo: vulnData.title || workflow.vulnerabilidadeNome || 'Sem título',
                        descricao: vulnData.description || 'Sem descrição',
                        solucao: vulnData.mitigation || 'Sem solução',
                        severidade: vulnData.severity || workflow.severidade || 'Info',
                        host: workflow.hostName || 'N/A',
                        cve: vulnData.cve || null,
                        cvss: vulnData.cvss || null,
                        referencias: vulnData.references || []
                    };
                    console.log(`[WorkflowAdapter] Dados da vulnerabilidade populados com sucesso`);
                } else {
                    console.warn(`[WorkflowAdapter] Vulnerabilidade ${workflow.vulnerabilidadeId} não encontrada no DefectDojo`);
                    // Usar dados do próprio workflow como fallback
                    workflow.vulnerabilidade = {
                        titulo: workflow.vulnerabilidadeNome || 'Vulnerabilidade sem título',
                        descricao: 'Dados não disponíveis no DefectDojo',
                        solucao: 'N/A',
                        severidade: workflow.severidade || 'Info',
                        host: workflow.hostName || 'N/A'
                    };
                }
            } else {
                console.warn(`[WorkflowAdapter] Workflow ${id} não possui vulnerabilidadeId`);
                workflow.vulnerabilidade = {
                    titulo: workflow.vulnerabilidadeNome || 'Vulnerabilidade sem título',
                    descricao: 'ID da vulnerabilidade não disponível',
                    solucao: 'N/A',
                    severidade: workflow.severidade || 'Info',
                    host: workflow.hostName || 'N/A'
                };
            }
        } catch (error) {
            console.error(`[WorkflowAdapter] Erro ao buscar dados da vulnerabilidade:`, error.message);
            // Em caso de erro, usar dados do workflow como fallback
            workflow.vulnerabilidade = {
                titulo: workflow.vulnerabilidadeNome || 'Vulnerabilidade sem título',
                descricao: 'Erro ao buscar dados no DefectDojo',
                solucao: 'N/A',
                severidade: workflow.severidade || 'Info',
                host: workflow.hostName || 'N/A'
            };
        }
        
        return workflow;
    },
    
    /**
     * Buscar workflow por vulnerabilidade
     */
    buscarPorVulnerabilidade: async function(vulnerabilidadeId) {
        const model = ensureModelInitialized();
        const db = getDb();
        return await db.collection('workflows').findOne({ vulnerabilidadeId });
    },
    
    /**
     * Criar workflow
     */
    criar: async function(dadosWorkflow) {
        const model = ensureModelInitialized();
        return await model.criarWorkflow(dadosWorkflow);
    },
    
    /**
     * Atualizar estado do workflow
     */
    atualizarEstado: async function(id, dadosAtualizacao) {
        const model = ensureModelInitialized();
        return await model.avancarWorkflow(id, {
            proximoEstado: dadosAtualizacao.estadoAtual,
            usuarioResponsavel: dadosAtualizacao.historico.usuarioResponsavel,
            observacoes: dadosAtualizacao.historico.observacoes
        });
    },
    
    /**
     * Obter atividades pendentes por grupo
     */
    obterAtividadesPendentes: async function() {
        const model = ensureModelInitialized();
        const db = getDb();
        
        // Implementação da consulta de atividades pendentes
        const pipeline = [
            { $match: { status: 'ativo' } },
            { $group: { _id: '$grupoResponsavelAtual', count: { $sum: 1 } } }
        ];
        
        const resultado = await db.collection('workflows').aggregate(pipeline).toArray();
        
        return resultado.reduce((acc, item) => {
            acc[item._id] = item.count;
            return acc;
        }, {});
    }
};

module.exports = WorkflowModelAdapter;
