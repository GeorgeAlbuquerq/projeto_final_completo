/**
 * Adaptador para o GrupoModel
 * 
 * Este arquivo serve como adaptador entre o controller e o modelo,
 * garantindo compatibilidade com as chamadas existentes.
 */

const { MongoClient, ObjectId } = require('mongodb');
const GrupoModelClass = require('./GrupoModel');
const { getDb } = require('../config/database');

// Instância singleton do modelo
let grupoModelInstance = null;

/**
 * Inicializa o modelo com a conexão do banco de dados
 */
function initializeModel() {
    if (!grupoModelInstance) {
        try {
            const db = getDb();
            grupoModelInstance = new GrupoModelClass(db);
            console.log('GrupoModel inicializado com sucesso');
        } catch (error) {
            console.error('Erro ao inicializar GrupoModel:', error);
            throw error;
        }
    }
    return grupoModelInstance;
}

/**
 * Garante que o modelo está inicializado antes de qualquer operação
 */
function ensureModelInitialized() {
    if (!grupoModelInstance) {
        return initializeModel();
    }
    return grupoModelInstance;
}

/**
 * Adaptador para métodos estáticos compatíveis com o controller
 */
const GrupoModelAdapter = {
    /**
     * Listar grupos (adaptador para listarGrupos)
     */
    listar: async function() {
        const model = ensureModelInitialized();
        return await model.listarGrupos();
    },
    
    /**
     * Buscar grupo por ID
     */
    buscarPorId: async function(id) {
        const model = ensureModelInitialized();
        return await model.buscarPorId(id);
    },
    
    /**
     * Buscar grupo por nome
     */
    buscarPorNome: async function(nome) {
        const model = ensureModelInitialized();
        return await model.buscarPorNome(nome);
    },
    
    /**
     * Criar um novo grupo
     */
    criar: async function(dadosGrupo) {
        const model = ensureModelInitialized();
        return await model.criarGrupo(dadosGrupo);
    },
    
    /**
     * Atualizar um grupo existente
     */
    atualizar: async function(id, dadosGrupo) {
        const model = ensureModelInitialized();
        return await model.atualizarGrupo(id, dadosGrupo);
    },
    
    /**
     * Excluir um grupo
     */
    excluir: async function(id) {
        const model = ensureModelInitialized();
        return await model.excluirGrupo(id);
    },
    
    /**
     * Adicionar usuário a um grupo
     */
    adicionarUsuario: async function(grupoId, usuarioId) {
        const model = ensureModelInitialized();
        return await model.adicionarUsuario(grupoId, usuarioId);
    },
    
    /**
     * Remover usuário de um grupo
     */
    removerUsuario: async function(grupoId, usuarioId) {
        const model = ensureModelInitialized();
        return await model.removerUsuario(grupoId, usuarioId);
    },
    
    /**
     * Listar grupos com detalhes dos usuários
     */
    listarGruposComUsuarios: async function() {
        const model = ensureModelInitialized();
        return await model.listarGruposComUsuarios();
    }
};

module.exports = GrupoModelAdapter;
