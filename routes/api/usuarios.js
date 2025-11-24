/**
 * API de Usuários para o fluxo de processo de correção de vulnerabilidades
 * Melhorada para integração com gerenciamento de grupos
 */
const express = require('express');
const { isAuthenticated } = require('../../middlewares/auth');

// Factory function que recebe a instância do banco de dados
function criarRotasUsuarios(db) {
    const router = express.Router();

    // Middleware para log de requisições
    router.use((req, res, next) => {
        console.log(`[API Usuários] ${req.method} ${req.path}`, req.query);
        next();
    });

// Obter perfil do usuário logado
    router.get('/perfil', isAuthenticated, async (req, res) => {
    try {
        console.log('Obtendo perfil do usuário logado...');
        
        // Usar db passado como parâmetro
        const collection = db.collection('usuarios');
        
        const username = req.user?.username || req.session?.user?.username;
        
        if (!username) {
            return res.status(401).json({ 
                sucesso: false, 
                erro: 'Usuário não autenticado' 
            });
        }
        
        const usuario = await collection.findOne({ username: username });
        
        if (!usuario) {
            return res.status(404).json({ 
                sucesso: false, 
                erro: 'Usuário não encontrado' 
            });
        }
        
        // Remover campos sensíveis
        delete usuario.senha;
        delete usuario.password;
        
        res.json({ 
            sucesso: true, 
            usuario 
        });
        
    } catch (error) {
        console.error('Erro ao obter perfil do usuário:', error);
        res.status(500).json({ 
            sucesso: false, 
            erro: 'Erro interno do servidor: ' + error.message 
        });
    }
});

// Listar todos os usuários (para administração)
    router.get('/', isAuthenticated, async (req, res) => {
    try {
        console.log('Listando todos os usuários...');
        
        // Usar db passado como parâmetro
        const collection = db.collection('usuarios');
        
        // Projeção para excluir campos sensíveis
        const usuarios = await collection.find({}, { 
            projection: { 
                senha: 0, 
                password: 0 
            } 
        }).toArray();
        
        // Formatar dados para compatibilidade
        const usuariosFormatados = usuarios.map(usuario => ({
            id: usuario._id.toString(),
            usuarioId: usuario.username,
            nome: usuario.nome || usuario.username,
            email: usuario.email || '',
            cargo: usuario.cargo || '',
            departamento: usuario.departamento || '',
            ativo: usuario.ativo !== false,
            papel: usuario.role || usuario.papel || 'usuario',
            authType: usuario.authType || 'local',
            ultimoAcesso: usuario.ultimoAcesso,
            criadoEm: usuario.createdAt || usuario.criadoEm
        }));
        
        console.log(`Encontrados ${usuariosFormatados.length} usuários`);
        
        res.json({ 
            sucesso: true, 
            usuarios: usuariosFormatados 
        });
        
    } catch (error) {
        console.error('Erro ao listar usuários:', error);
        res.status(500).json({ 
            sucesso: false, 
            erro: 'Erro interno do servidor: ' + error.message 
        });
    }
});

// Buscar usuários por termo (para seleção em grupos)
    router.get('/buscar', isAuthenticated, async (req, res) => {
    try {
        const termo = req.query.q || '';
        
        console.log(`Buscando usuários com termo: "${termo}"`);
        
        if (termo.length < 2) {
            return res.json({ 
                sucesso: true, 
                usuarios: [] 
            });
        }
        
        // Usar db passado como parâmetro
        const collection = db.collection('usuarios');
        
        // Buscar por nome, username ou email (apenas usuários ativos)
        const usuarios = await collection.find(
            {
                $and: [
                    { ativo: { $ne: false } }, // Apenas usuários ativos
                    {
                        $or: [
                            { nome: { $regex: termo, $options: 'i' } },
                            { username: { $regex: termo, $options: 'i' } },
                            { email: { $regex: termo, $options: 'i' } }
                        ]
                    }
                ]
            },
            { 
                projection: { 
                    _id: 1,
                    username: 1, 
                    nome: 1, 
                    email: 1,
                    cargo: 1,
                    departamento: 1,
                    ativo: 1,
                    role: 1,
                    papel: 1,
                    authType: 1
                } 
            }
        ).limit(20).toArray();
        
        // Formatar dados para seleção
        const usuariosFormatados = usuarios.map(usuario => ({
            id: usuario._id.toString(),
            usuarioId: usuario.username,
            nome: usuario.nome || usuario.username,
            email: usuario.email || '',
            cargo: usuario.cargo || '',
            departamento: usuario.departamento || '',
            ativo: usuario.ativo !== false,
            papel: usuario.role || usuario.papel || 'usuario',
            authType: usuario.authType || 'local'
        }));
        
        console.log(`Encontrados ${usuariosFormatados.length} usuários na busca`);
        
        res.json({ 
            sucesso: true, 
            usuarios: usuariosFormatados 
        });
        
    } catch (error) {
        console.error('Erro ao buscar usuários:', error);
        res.status(500).json({ 
            sucesso: false, 
            erro: 'Erro interno do servidor: ' + error.message 
        });
    }
});

// Obter usuário específico por ID ou username
    router.get('/:id', isAuthenticated, async (req, res) => {
    try {
        const userId = req.params.id;
        
        console.log(`Obtendo usuário: ${userId}`);
        
        // Usar db passado como parâmetro
        const collection = db.collection('usuarios');
        
        // Buscar por ID ou username
        let query;
        if (userId.match(/^[0-9a-fA-F]{24}$/)) {
            // É um ObjectId válido
            query = { _id: new require('mongodb').ObjectId(userId) };
        } else {
            // É um username
            query = { username: userId };
        }
        
        const usuario = await collection.findOne(query, {
            projection: { 
                senha: 0, 
                password: 0 
            }
        });
        
        if (!usuario) {
            return res.status(404).json({ 
                sucesso: false, 
                erro: 'Usuário não encontrado' 
            });
        }
        
        // Formatar dados
        const usuarioFormatado = {
            id: usuario._id.toString(),
            usuarioId: usuario.username,
            nome: usuario.nome || usuario.username,
            email: usuario.email || '',
            cargo: usuario.cargo || '',
            departamento: usuario.departamento || '',
            ativo: usuario.ativo !== false,
            papel: usuario.role || usuario.papel || 'usuario',
            authType: usuario.authType || 'local',
            ultimoAcesso: usuario.ultimoAcesso,
            criadoEm: usuario.createdAt || usuario.criadoEm
        };
        
        res.json({ 
            sucesso: true, 
            usuario: usuarioFormatado 
        });
        
    } catch (error) {
        console.error('Erro ao obter usuário:', error);
        res.status(500).json({ 
            sucesso: false, 
            erro: 'Erro interno do servidor: ' + error.message 
        });
    }
});

// Verificar se usuário existe (para validação em grupos)
    router.get('/verificar/:usuarioId', isAuthenticated, async (req, res) => {
    try {
        const usuarioId = req.params.usuarioId;
        
        console.log(`Verificando existência do usuário: ${usuarioId}`);
        
        // Usar db passado como parâmetro
        const collection = db.collection('usuarios');
        
        const usuario = await collection.findOne(
            { username: usuarioId },
            { projection: { _id: 1, username: 1, nome: 1, email: 1, ativo: 1 } }
        );
        
        if (!usuario) {
            return res.status(404).json({ 
                sucesso: false, 
                erro: 'Usuário não encontrado' 
            });
        }
        
        if (!usuario.ativo) {
            return res.status(400).json({ 
                sucesso: false, 
                erro: 'Usuário inativo' 
            });
        }
        
        res.json({ 
            sucesso: true, 
            usuario: {
                usuarioId: usuario.username,
                nome: usuario.nome || usuario.username,
                email: usuario.email || '',
                ativo: usuario.ativo
            }
        });
        
    } catch (error) {
        console.error('Erro ao verificar usuário:', error);
        res.status(500).json({ 
            sucesso: false, 
            erro: 'Erro interno do servidor: ' + error.message 
        });
    }
});

// Obter estatísticas de usuários
    router.get('/stats/resumo', isAuthenticated, async (req, res) => {
    try {
        console.log('Obtendo estatísticas de usuários...');
        
        // Usar db passado como parâmetro
        const collection = db.collection('usuarios');
        
        const [total, ativos, inativos, admins, locais, ldap] = await Promise.all([
            collection.countDocuments({}),
            collection.countDocuments({ ativo: true }),
            collection.countDocuments({ ativo: false }),
            collection.countDocuments({ role: 'admin' }),
            collection.countDocuments({ authType: 'local' }),
            collection.countDocuments({ authType: 'ldap' })
        ]);
        
        const stats = {
            total,
            ativos,
            inativos,
            admins,
            locais,
            ldap
        };
        
        console.log('Estatísticas de usuários:', stats);
        
        res.json({ 
            sucesso: true, 
            stats 
        });
        
    } catch (error) {
        console.error('Erro ao obter estatísticas de usuários:', error);
        res.status(500).json({ 
            sucesso: false, 
            erro: 'Erro interno do servidor: ' + error.message 
        });
    }
});

    return router;
}

module.exports = criarRotasUsuarios;

