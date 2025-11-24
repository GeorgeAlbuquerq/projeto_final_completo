/**
 * Rotas para MongoDB Test
 */
const express = require('express');
const router = express.Router();
const { isAuthenticated, isAdmin } = require('../middlewares/auth');
const { MongoClient } = require('mongodb');
const config = require('../config/config');

// Rota para a página de teste do MongoDB
router.get('/', isAuthenticated, (req, res) => {
    try {
        res.render('mongodb-test', {
            title: 'Teste MongoDB - Central de Segurança',
            activePage: 'integracoes',
            user: req.user,
            erro: null,
            resultado: null,
            conexaoStatus: null
        });
    } catch (error) {
        console.error('Erro ao carregar página de teste MongoDB:', error);
        res.render('mongodb-test', {
            title: 'Teste MongoDB - Central de Segurança',
            activePage: 'integracoes',
            user: req.user,
            erro: `Erro ao carregar página: ${error.message}`,
            resultado: null,
            conexaoStatus: null
        });
    }
});

// Rota para testar conexão com MongoDB
router.post('/testar-conexao', isAuthenticated, async (req, res) => {
    let client = null;
    
    try {
        const uri = req.body.uri || config.mongodb.uri;
        
        // Conectar ao MongoDB
        client = new MongoClient(uri, config.mongodb.options);
        await client.connect();
        
        // Verificar conexão
        const adminDb = client.db('admin');
        const result = await adminDb.command({ ping: 1 });
        
        // Obter informações do servidor
        const serverInfo = await adminDb.command({ buildInfo: 1 });
        
        res.render('mongodb-test', {
            title: 'Teste MongoDB - Central de Segurança',
            activePage: 'integracoes',
            user: req.user,
            erro: null,
            resultado: null,
            conexaoStatus: {
                status: 'success',
                message: 'Conexão estabelecida com sucesso!',
                ping: result.ok === 1 ? 'OK' : 'Falha',
                version: serverInfo.version,
                uri: uri
            }
        });
    } catch (error) {
        console.error('Erro ao testar conexão com MongoDB:', error);
        res.render('mongodb-test', {
            title: 'Teste MongoDB - Central de Segurança',
            activePage: 'integracoes',
            user: req.user,
            erro: null,
            resultado: null,
            conexaoStatus: {
                status: 'error',
                message: `Erro ao conectar: ${error.message}`,
                uri: req.body.uri || config.mongodb.uri
            }
        });
    } finally {
        if (client) {
            await client.close();
        }
    }
});

// Rota para inicializar banco de dados
router.post('/inicializar', isAuthenticated, isAdmin, async (req, res) => {
    let client = null;
    
    try {
        const uri = req.body.uri || config.mongodb.uri;
        
        // Conectar ao MongoDB
        client = new MongoClient(uri, config.mongodb.options);
        await client.connect();
        
        // Criar coleções e índices
        const db = client.db('centralSeguranca');
        
        // Coleção de usuários
        await db.createCollection('usuarios');
        await db.collection('usuarios').createIndex({ username: 1 }, { unique: true });
        
        // Coleção de vulnerabilidades
        await db.createCollection('vulnerabilidades');
        await db.collection('vulnerabilidades').createIndex({ titulo: 'text', descricao: 'text' });
        
        // Coleção de integrações
        await db.createCollection('integracoes');
        
        // Coleção de relatórios
        await db.createCollection('relatorios');
        
        // Coleção de configurações
        await db.createCollection('configuracoes');
        
        // Inserir dados iniciais
        await db.collection('usuarios').insertMany([
            {
                username: 'admin',
                password: 'admin', // Em produção, usar hash
                nome: 'Administrador',
                email: 'admin@example.com',
                role: 'admin',
                dataCriacao: new Date()
            },
            {
                username: 'user',
                password: 'user', // Em produção, usar hash
                nome: 'Usuário Comum',
                email: 'user@example.com',
                role: 'user',
                dataCriacao: new Date()
            }
        ]);
        
        // Inserir configuração padrão
        await db.collection('configuracoes').insertOne({
            nome: 'default',
            sistema: {
                nome: 'Central de Segurança Integrada',
                versao: '4.7.0',
                tema: 'claro',
                logLevel: 'info'
            },
            integracao: {
                defectDojo: {
                    url: 'https://defectdojo.mds.gov.br/api/v2',
                    apiToken: '50b545842cec133e7e828e3f1a598e80a2588228',
                    timeout: 10000,
                    ativo: true
                },
                ldap: {
                    url: 'ldap://ldap.example.com',
                    baseDN: 'dc=example,dc=com',
                    username: 'cn=admin,dc=example,dc=com',
                    password: 'admin_password',
                    ativo: false
                }
            },
            dataCriacao: new Date()
        });
        
        res.render('mongodb-test', {
            title: 'Teste MongoDB - Central de Segurança',
            activePage: 'integracoes',
            user: req.user,
            erro: null,
            resultado: {
                status: 'success',
                message: 'Banco de dados inicializado com sucesso!',
                detalhes: 'Coleções criadas: usuarios, vulnerabilidades, integracoes, relatorios, configuracoes'
            },
            conexaoStatus: {
                status: 'success',
                message: 'Conexão estabelecida com sucesso!',
                uri: uri
            }
        });
    } catch (error) {
        console.error('Erro ao inicializar banco de dados MongoDB:', error);
        res.render('mongodb-test', {
            title: 'Teste MongoDB - Central de Segurança',
            activePage: 'integracoes',
            user: req.user,
            erro: null,
            resultado: {
                status: 'error',
                message: `Erro ao inicializar banco de dados: ${error.message}`
            },
            conexaoStatus: null
        });
    } finally {
        if (client) {
            await client.close();
        }
    }
});

// Rota para executar consulta
router.post('/executar-consulta', isAuthenticated, isAdmin, async (req, res) => {
    let client = null;
    
    try {
        const uri = req.body.uri || config.mongodb.uri;
        const consulta = req.body.consulta;
        
        if (!consulta) {
            throw new Error('Consulta não fornecida');
        }
        
        // Conectar ao MongoDB
        client = new MongoClient(uri, config.mongodb.options);
        await client.connect();
        
        // Executar consulta
        const db = client.db('centralSeguranca');
        let resultado;
        
        // Tentar interpretar a consulta como JSON
        try {
            const consultaObj = JSON.parse(consulta);
            const collection = db.collection(consultaObj.collection);
            
            if (consultaObj.operation === 'find') {
                resultado = await collection.find(consultaObj.query || {}).limit(consultaObj.limit || 100).toArray();
            } else if (consultaObj.operation === 'count') {
                resultado = await collection.countDocuments(consultaObj.query || {});
            } else if (consultaObj.operation === 'insert') {
                resultado = await collection.insertOne(consultaObj.document);
            } else if (consultaObj.operation === 'update') {
                resultado = await collection.updateOne(consultaObj.filter, { $set: consultaObj.update });
            } else if (consultaObj.operation === 'delete') {
                resultado = await collection.deleteOne(consultaObj.filter);
            } else {
                throw new Error('Operação não suportada');
            }
        } catch (parseError) {
            // Se não for JSON válido, executar como comando
            resultado = await db.command(eval(`(${consulta})`));
        }
        
        res.render('mongodb-test', {
            title: 'Teste MongoDB - Central de Segurança',
            activePage: 'integracoes',
            user: req.user,
            erro: null,
            resultado: {
                status: 'success',
                message: 'Consulta executada com sucesso!',
                data: JSON.stringify(resultado, null, 2)
            },
            conexaoStatus: {
                status: 'success',
                message: 'Conexão estabelecida com sucesso!',
                uri: uri
            }
        });
    } catch (error) {
        console.error('Erro ao executar consulta MongoDB:', error);
        res.render('mongodb-test', {
            title: 'Teste MongoDB - Central de Segurança',
            activePage: 'integracoes',
            user: req.user,
            erro: null,
            resultado: {
                status: 'error',
                message: `Erro ao executar consulta: ${error.message}`
            },
            conexaoStatus: null
        });
    } finally {
        if (client) {
            await client.close();
        }
    }
});

// Rota para obter script de instalação
router.get('/script-instalacao', isAuthenticated, (req, res) => {
    try {
        const script = `#!/bin/bash
# Script de instalação e configuração do MongoDB para a Central de Segurança Integrada
# Versão: 1.0.0
# Data: 25/04/2025

echo "Iniciando instalação do MongoDB..."

# Verificar se está rodando como root
if [ "$EUID" -ne 0 ]; then
  echo "Este script precisa ser executado como root"
  exit 1
fi

# Detectar sistema operacional
if [ -f /etc/os-release ]; then
    . /etc/os-release
    OS=$NAME
    VER=$VERSION_ID
else
    echo "Sistema operacional não suportado"
    exit 1
fi

# Instalar MongoDB de acordo com o sistema operacional
if [[ "$OS" == *"Ubuntu"* ]]; then
    echo "Detectado Ubuntu $VER"
    
    # Importar chave pública do MongoDB
    wget -qO - https://www.mongodb.org/static/pgp/server-6.0.asc | apt-key add -
    
    # Adicionar repositório do MongoDB
    echo "deb [ arch=amd64,arm64 ] https://repo.mongodb.org/apt/ubuntu $(lsb_release -cs)/mongodb-org/6.0 multiverse" | tee /etc/apt/sources.list.d/mongodb-org-6.0.list
    
    # Atualizar repositórios
    apt-get update
    
    # Instalar MongoDB
    apt-get install -y mongodb-org
    
    # Iniciar e habilitar serviço
    systemctl start mongod
    systemctl enable mongod
    
elif [[ "$OS" == *"CentOS"* ]] || [[ "$OS" == *"Red Hat"* ]]; then
    echo "Detectado $OS $VER"
    
    # Criar arquivo de repositório
    cat > /etc/yum.repos.d/mongodb-org-6.0.repo << EOF
[mongodb-org-6.0]
name=MongoDB Repository
baseurl=https://repo.mongodb.org/yum/redhat/$VER/mongodb-org/6.0/x86_64/
gpgcheck=1
enabled=1
gpgkey=https://www.mongodb.org/static/pgp/server-6.0.asc
EOF
    
    # Instalar MongoDB
    yum install -y mongodb-org
    
    # Iniciar e habilitar serviço
    systemctl start mongod
    systemctl enable mongod
    
else
    echo "Sistema operacional não suportado para instalação automática"
    echo "Por favor, consulte a documentação oficial do MongoDB para instalação manual:"
    echo "https://docs.mongodb.com/manual/installation/"
    exit 1
fi

# Verificar se o MongoDB está rodando
if systemctl is-active --quiet mongod; then
    echo "MongoDB instalado e rodando com sucesso!"
else
    echo "Erro: MongoDB não está rodando. Verifique os logs com 'journalctl -u mongod'"
    exit 1
fi

# Configurar MongoDB para a Central de Segurança
echo "Configurando MongoDB para a Central de Segurança..."

# Criar usuário e banco de dados
mongo --eval '
  db = db.getSiblingDB("centralSeguranca");
  
  // Criar usuário administrador
  db.createUser({
    user: "centralSegurancaAdmin",
    pwd: "senhaSegura123",
    roles: [{ role: "readWrite", db: "centralSeguranca" }]
  });
  
  // Criar coleções
  db.createCollection("usuarios");
  db.createCollection("vulnerabilidades");
  db.createCollection("integracoes");
  db.createCollection("relatorios");
  db.createCollection("configuracoes");
  
  // Criar índices
  db.usuarios.createIndex({ username: 1 }, { unique: true });
  db.vulnerabilidades.createIndex({ titulo: "text", descricao: "text" });
  
  // Inserir dados iniciais
  db.usuarios.insertMany([
    {
      username: "admin",
      password: "admin",
      nome: "Administrador",
      email: "admin@example.com",
      role: "admin",
      dataCriacao: new Date()
    },
    {
      username: "user",
      password: "user",
      nome: "Usuário Comum",
      email: "user@example.com",
      role: "user",
      dataCriacao: new Date()
    }
  ]);
  
  // Inserir configuração padrão
  db.configuracoes.insertOne({
    nome: "default",
    sistema: {
      nome: "Central de Segurança Integrada",
      versao: "4.7.0",
      tema: "claro",
      logLevel: "info"
    },
    integracao: {
      defectDojo: {
        url: "https://defectdojo.mds.gov.br/api/v2",
        apiToken: "50b545842cec133e7e828e3f1a598e80a2588228",
        timeout: 10000,
        ativo: true
      },
      ldap: {
        url: "ldap://ldap.example.com",
        baseDN: "dc=example,dc=com",
        username: "cn=admin,dc=example,dc=com",
        password: "admin_password",
        ativo: false
      }
    },
    dataCriacao: new Date()
  });
  
  print("Banco de dados configurado com sucesso!");
'

# Habilitar autenticação
echo "Habilitando autenticação..."
sed -i '/^#security:/c\\security:\\n  authorization: enabled' /etc/mongod.conf

# Reiniciar MongoDB para aplicar configurações
systemctl restart mongod

echo "Instalação e configuração do MongoDB concluídas com sucesso!"
echo "URI de conexão: mongodb://centralSegurancaAdmin:senhaSegura123@localhost:27017/centralSeguranca"
echo "Para conectar: mongo -u centralSegurancaAdmin -p senhaSegura123 --authenticationDatabase centralSeguranca"

exit 0`;
        
        res.setHeader('Content-Type', 'text/plain');
        res.setHeader('Content-Disposition', 'attachment; filename=instalar_mongodb.sh');
        res.send(script);
    } catch (error) {
        console.error('Erro ao gerar script de instalação MongoDB:', error);
        res.status(500).send(`Erro ao gerar script: ${error.message}`);
    }
});

module.exports = router;
