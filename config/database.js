/**
 * Configuração de conexão com o banco de dados MongoDB
 */
const { MongoClient } = require('mongodb');
const config = require('./config');

let db = null;
let client = null;

/**
 * Inicializa a conexão com o MongoDB
 */
async function connectToDatabase() {
    try {
        // Usar a URI do MongoDB do arquivo de configuração ou variável de ambiente
        const uri = process.env.MONGODB_URI || config.mongodb.uri || 'mongodb://localhost:27017/centralSeguranca';
        
        console.log('Tentando conectar ao MongoDB...');
        client = new MongoClient(uri, {
            useNewUrlParser: true,
            useUnifiedTopology: true
        });
        
        await client.connect();
        db = client.db();
        console.log('Conectado ao MongoDB com sucesso.');
        
        // Verificar se o banco de dados já foi inicializado
        await initializeDatabase();
        
        return db;
    } catch (error) {
        console.error('Erro ao conectar ao MongoDB:', error);
        throw error;
    }
}

/**
 * Inicializa o banco de dados com dados padrão se necessário
 */
async function initializeDatabase() {
    try {
        // Verificar se já existem grupos padrão
        const gruposCollection = db.collection('grupos');
        const gruposCount = await gruposCollection.countDocuments();
        
        if (gruposCount === 0) {
            console.log('Inicializando banco de dados com grupos padrão...');
            
            // Criar grupos padrão
            await gruposCollection.insertMany([
                {
                    nome: 'ETIR',
                    descricao: 'Equipe de Tratamento e Resposta a Incidentes',
                    usuarios: [],
                    dataCriacao: new Date(),
                    dataAtualizacao: new Date()
                },
                {
                    nome: 'Equipe de TI',
                    descricao: 'Equipe de Tecnologia da Informação',
                    usuarios: [],
                    dataCriacao: new Date(),
                    dataAtualizacao: new Date()
                },
                {
                    nome: 'Gestão',
                    descricao: 'Equipe de Gestão',
                    usuarios: [],
                    dataCriacao: new Date(),
                    dataAtualizacao: new Date()
                },
                {
                    nome: 'Desenvolvimento',
                    descricao: 'Equipe de Desenvolvimento',
                    usuarios: [],
                    dataCriacao: new Date(),
                    dataAtualizacao: new Date()
                },
                {
                    nome: 'Riscos',
                    descricao: 'Equipe de Gestão de Riscos',
                    usuarios: [],
                    dataCriacao: new Date(),
                    dataAtualizacao: new Date()
                }
            ]);
            
            console.log('Grupos padrão criados com sucesso.');
        } else {
            console.log('Banco de dados já inicializado.');
        }
    } catch (error) {
        console.error('Erro ao inicializar banco de dados:', error);
    }
}

/**
 * Obtém a instância do banco de dados
 */
function getDb() {
    if (!db) {
        throw new Error('Banco de dados não inicializado. Chame connectToDatabase() primeiro.');
    }
    return db;
}

/**
 * Fecha a conexão com o banco de dados
 */
async function closeDatabase() {
    if (client) {
        await client.close();
        db = null;
        client = null;
        console.log('Conexão com o MongoDB fechada.');
    }
}

module.exports = {
    connectToDatabase,
    getDb,
    closeDatabase
};
