# Central de Segurança v3.8.0 - Com MFA Implementado

## 🎯 O QUE É ESTE PROJETO?

Este é o seu projeto **Central de Segurança ORIGINAL** com todas as funcionalidades de **MFA (Multi-Factor Authentication)** e **validações de segurança** JÁ IMPLEMENTADAS e PRONTAS PARA USO.

**✅ TUDO FOI IMPLEMENTADO AUTOMATICAMENTE - VOCÊ NÃO PRECISA FAZER NADA MANUALMENTE!**

---

## 🚀 INSTALAÇÃO RÁPIDA

### 1. Extrair o projeto
```bash
unzip central_seguranca_v3.8.0_COMPLETO.zip
cd projeto_final_completo
```

### 2. Configurar variáveis de ambiente
Edite o arquivo `.env` (ou crie se não existir):

```bash
# MongoDB
MONGODB_URI=mongodb://localhost:27017/centralSeguranca

# Sessão
SESSION_SECRET=sua_chave_secreta_super_segura_aqui

# LDAP (se usar)
LDAP_ENABLED=true
LDAP_URL=ldap://ldap.mds.net:389
LDAP_BASE_DN=dc=mds,dc=net
LDAP_BIND_DN=cn=LDAP Search,ou=SERVICOS,ou=ADMINISTRATIVOS,ou=USUARIOS,ou=MDS_NOVO,dc=mds,dc=net
LDAP_BIND_PASSWORD=sua_senha_ldap

# DefectDojo
DEFECTDOJO_URL=https://defectdojo.mds.gov.br/api/v2
DEFECTDOJO_API_TOKEN=seu_token_aqui
```

### 3. Instalar dependências
```bash
npm install
```

### 4. Iniciar o servidor
```bash
npm start
# ou para desenvolvimento:
npm run dev
# ou com PM2:
pm2 start app.js --name central_seguranca
```

### 5. Acessar o sistema
Abra o navegador em: `http://localhost:3000`

---

## ✅ FUNCIONALIDADES JÁ IMPLEMENTADAS

### 🔐 Multi-Factor Authentication (MFA)
- ✅ Autenticação de dois fatores com TOTP
- ✅ QR Code para configuração fácil
- ✅ Compatível com Google Authenticator, Microsoft Authenticator, Authy
- ✅ Ativação/desativação pelo usuário no perfil
- ✅ Verificação automática no login

### 🔑 Validação de Complexidade de Senha
- ✅ Mínimo 8 caracteres
- ✅ Obrigatório: letras maiúsculas
- ✅ Obrigatório: letras minúsculas
- ✅ Obrigatório: números
- ✅ Obrigatório: caracteres especiais
- ✅ Análise de força com zxcvbn

### ⏰ Expiração de Senha
- ✅ Senhas expiram em 90 dias (configurável)
- ✅ Aviso 7 dias antes da expiração
- ✅ Forçar alteração quando expirada
- ✅ Cálculo automático de data de expiração

### 🚫 Proteção contra Ataques
- ✅ Bloqueio após 5 tentativas falhadas
- ✅ Bloqueio temporário de 30 minutos
- ✅ Histórico das últimas 5 senhas
- ✅ Impede reutilização de senhas antigas

### 📊 Logs de Segurança
- ✅ Registro completo de todas as ações
- ✅ IP, User-Agent, timestamp
- ✅ Tipos: LOGIN_SUCCESS, LOGIN_FAILED, MFA_ENABLED, ACCOUNT_LOCKED, etc

### 🌐 Autenticação LDAP
- ✅ Suporte a LDAP + Local
- ✅ Fallback automático
- ✅ Criação automática de usuários LDAP

---

## 📁 ARQUIVOS ADICIONADOS/MODIFICADOS

### Novos Arquivos:
- `utils/mfa-utils.js` - Funções de MFA
- `utils/password-security.js` - Funções de validação de senha
- `routes/mfa.js` - Rotas de MFA
- `views/mfa-setup.ejs` - Página de configuração do MFA
- `views/mfa-verify.ejs` - Página de verificação do código

### Arquivos Modificados:
- `app.js` - Adicionadas validações de segurança e rota MFA
- `routes/auth.js` - Atualizada rota de login para suportar MFA
- `package.json` - Adicionadas dependências: qrcode, speakeasy, zxcvbn

---

## 🎯 COMO USAR O MFA

### Para Usuários:

#### 1. Ativar MFA
1. Faça login no sistema
2. Acesse seu perfil
3. Clique em "Configurar MFA"
4. Escaneie o QR Code com seu app autenticador
5. Digite o código de 6 dígitos para verificar
6. Pronto! MFA está ativado

#### 2. Login com MFA
1. Digite usuário e senha normalmente
2. Você será redirecionado para a página de verificação MFA
3. Digite o código de 6 dígitos do seu app
4. Acesso liberado!

#### 3. Desativar MFA
1. Acesse seu perfil
2. Clique em "Desativar MFA"
3. Digite sua senha para confirmar
4. MFA será desativado

### Para Administradores:

#### Desabilitar MFA de um usuário (MongoDB)
```javascript
db.usuarios.updateOne(
    { username: "usuario" },
    { 
        $set: { mfaEnabled: false },
        $unset: { mfaSecret: "" }
    }
)
```

#### Desbloquear conta
```javascript
db.usuarios.updateOne(
    { username: "usuario" },
    { 
        $set: { 
            failedLoginAttempts: 0,
            accountLockedUntil: null 
        }
    }
)
```

#### Resetar senha expirada
```javascript
db.usuarios.updateOne(
    { username: "usuario" },
    { 
        $set: { 
            passwordExpiresAt: new Date(Date.now() + 90*24*60*60*1000) 
        }
    }
)
```

---

## 🗄️ ESTRUTURA DO BANCO DE DADOS

### Coleção: usuarios
Novos campos adicionados automaticamente:

```javascript
{
    // Campos existentes
    username: "admin",
    password: "hash...",
    nome: "Administrador",
    email: "admin@exemplo.com",
    role: "admin",
    ativo: true,
    authType: "local",
    ultimoAcesso: Date,
    
    // Novos campos MFA
    mfaEnabled: false,
    mfaSecret: null,
    mfaEnabledAt: null,
    mfaDisabledAt: null,
    
    // Novos campos de Segurança
    passwordChangedAt: Date,
    passwordExpiresAt: Date,
    failedLoginAttempts: 0,
    accountLockedUntil: null
}
```

### Coleção: passwordHistory
Nova coleção para histórico de senhas:

```javascript
{
    userId: ObjectId,
    passwordHash: String,
    createdAt: Date
}
```

### Coleção: securityLogs
Nova coleção para logs de segurança:

```javascript
{
    userId: ObjectId,
    username: String,
    action: String,
    description: String,
    ipAddress: String,
    userAgent: String,
    timestamp: Date
}
```

---

## ⚙️ CONFIGURAÇÕES

### Parâmetros de Segurança
Edite `utils/password-security.js` para ajustar:

```javascript
const SECURITY_CONFIG = {
    PASSWORD_MIN_LENGTH: 8,              // Comprimento mínimo
    PASSWORD_EXPIRY_DAYS: 90,            // Dias até expiração
    PASSWORD_HISTORY_COUNT: 5,           // Senhas antigas guardadas
    MAX_FAILED_ATTEMPTS: 5,              // Tentativas antes de bloquear
    ACCOUNT_LOCK_DURATION_MINUTES: 30,   // Tempo de bloqueio
};
```

---

## 🔒 APLICATIVOS AUTENTICADORES RECOMENDADOS

- **Google Authenticator** (Android/iOS) - Grátis
- **Microsoft Authenticator** (Android/iOS) - Grátis
- **Authy** (Android/iOS/Desktop) - Grátis
- **1Password** (Multiplataforma) - Pago

---

## 🆘 TROUBLESHOOTING

### MFA não funciona
- Verifique se o relógio do servidor está sincronizado (NTP)
- Confirme que o app autenticador está com horário correto
- Tente com janela de tempo maior (editar `window` em mfa-utils.js)

### Conta bloqueada
- Aguarde 30 minutos
- Ou desbloqueie manualmente no MongoDB (comando acima)

### Senha expirada
- Use "Esqueci minha senha"
- Ou resetar no MongoDB (comando acima)

### Erro ao instalar dependências
```bash
# Se tiver erro de versão do Node:
nvm use 16
# ou
nvm use 18

# Depois:
npm install
```

### Logs do sistema
```bash
# Ver logs em tempo real:
pm2 logs central_seguranca

# Ver últimas 100 linhas:
pm2 logs central_seguranca --lines 100

# Ver logs do Node.js:
tail -f /var/log/central_seguranca.log
```

---

## 📊 MONITORAMENTO

### Verificar logs de segurança
```javascript
// Últimos 50 eventos
db.securityLogs.find().sort({ timestamp: -1 }).limit(50)

// Tentativas de login falhadas
db.securityLogs.find({ action: "LOGIN_FAILED" }).sort({ timestamp: -1 })

// Contas bloqueadas
db.securityLogs.find({ action: "ACCOUNT_LOCKED" }).sort({ timestamp: -1 })

// MFA ativado/desativado
db.securityLogs.find({ action: { $in: ["MFA_ENABLED", "MFA_DISABLED"] } })
```

---

## 🎓 BOAS PRÁTICAS

1. **Use HTTPS em produção**
2. **Mantenha o MongoDB seguro** (autenticação habilitada)
3. **Use senhas fortes** para LDAP e sessões
4. **Monitore os logs regularmente**
5. **Faça backup do banco de dados**
6. **Mantenha as dependências atualizadas**
7. **Configure firewall** para limitar tentativas de login por IP

---

## 📝 NOTAS IMPORTANTES

- **Compatibilidade:** Node.js 14+ (recomendado 16 ou 18)
- **Banco de Dados:** MongoDB 4.x ou superior
- **Navegadores:** Chrome, Firefox, Edge, Safari (últimas versões)
- **Produção:** Use PM2 ou similar para gerenciar o processo

---

## 🔄 MIGRAÇÃO DO PROJETO ANTERIOR

Se você já tem o projeto rodando:

1. **Faça backup do banco de dados:**
```bash
mongodump --db centralSeguranca --out /backup/mongo
```

2. **Pare o servidor atual:**
```bash
pm2 stop central_seguranca
```

3. **Substitua os arquivos:**
```bash
cd /caminho/do/projeto/antigo
cp -r /caminho/do/projeto_final_completo/* .
```

4. **Instale novas dependências:**
```bash
npm install
```

5. **Reinicie o servidor:**
```bash
pm2 start central_seguranca
# ou
pm2 restart central_seguranca
```

---

## 📄 LICENÇA

MIT - Mesma licença do projeto original

---

## 👥 SUPORTE

Para dúvidas ou problemas:
1. Consulte este documento
2. Verifique os logs de segurança no banco de dados
3. Entre em contato com a equipe de desenvolvimento

---

**✅ PROJETO PRONTO PARA USO - TODAS AS FUNCIONALIDADES JÁ IMPLEMENTADAS!** 🔒

**Desenvolvido para adicionar segurança máxima sem quebrar funcionalidades existentes**
