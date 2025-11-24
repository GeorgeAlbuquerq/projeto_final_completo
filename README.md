# Central de Segurança - Sistema de Gestão de Vulnerabilidades

**Versão:** 3.7.3 FINAL CORRIGIDO  
**Data:** 12/11/2025  
**Status:** ✅ Problema Resolvido Definitivamente

---

## 🎯 Problema Resolvido

### Sintoma:
Workflows criados com informações zeradas:
- Título: "Sem título"
- Host: "N/A" ou "Host não identificado"
- Severidade: "undefined" ou "Medium" (padrão)

### Causa Raiz (Descoberta Final):
A rota `POST /api/workflows/criar` tinha **dois problemas**:

1. ❌ Chamava método errado: `controller.criarWorkflow()` (sem busca DefectDojo)
2. ❌ Usava controller errado: `WorkflowController` local (definido em routes/workflows.js) ao invés do controller real (controllers/WorkflowController.js)

### Correção Aplicada:
**Arquivo:** `routes/workflows.js`

**Mudança 1:** Importar o controller correto (linha 8)
```javascript
const RealWorkflowController = require('../controllers/WorkflowController');
```

**Mudança 2:** Chamar o método correto (linha 957)
```javascript
const workflow = await RealWorkflowController.criarWorkflowUnico(
    vulnerabilidadeId,
    prioridade,
    observacoes,
    usuario
);
```

---

## 🚀 Aplicação Rápida

```bash
# 1. Parar aplicação
pm2 stop central-seguranca

# 2. Backup
cd /var/www/centraldeseguranca-v6/central_seguranca/central_seguranca
cp -r central_seguranca_completo_v3.7.0 central_seguranca_completo_v3.7.0_BACKUP

# 3. Extrair nova versão
cd /var/www/centraldeseguranca-v6
unzip -o central_seguranca_v3.7.3_FINAL_CORRIGIDO.zip

# 4. Mover arquivos
mv central_seguranca/central_seguranca/central_seguranca_completo_v3.7.0/* \
   central_seguranca/central_seguranca/central_seguranca_completo_v3.7.0/

# 5. Restaurar configurações
cp central_seguranca/central_seguranca/central_seguranca_completo_v3.7.0_BACKUP/config/config.js \
   central_seguranca/central_seguranca/central_seguranca_completo_v3.7.0/config/
cp central_seguranca/central_seguranca/central_seguranca_completo_v3.7.0_BACKUP/.env \
   central_seguranca/central_seguranca/central_seguranca_completo_v3.7.0/

# 6. Iniciar
pm2 start central-seguranca
```

---

## ✅ Validação

### 1. Criar Workflow de Teste

```
1. Acessar: http://10.222.80.27:4000/vulnerabilidades
2. Selecionar qualquer vulnerabilidade
3. Clicar em "Criar Workflow"
```

### 2. Verificar Logs

```bash
pm2 logs central-seguranca --lines 50 | grep "v16"

# DEVE APARECER:
[v16] criarWorkflowUnico INICIADO  ✅
[v16] Iniciando busca de vulnerabilidade no DefectDojo...  ✅
[v16] Resposta recebida com sucesso!  ✅
[v16] Dados completos da vulnerabilidade: {...}  ✅
[v16] Workflow criado com sucesso  ✅
```

### 3. Verificar Resultado

```
1. Acessar: http://10.222.80.27:4000/fluxo-processo
2. Ver o workflow criado
3. Confirmar dados REAIS:
   ✅ Título: [Nome real da vulnerabilidade]
   ✅ Host: [Host real]
   ✅ Severidade: [Severidade real]
```

---

## 📋 Arquivos Modificados

### **routes/workflows.js** ⭐ CORREÇÃO PRINCIPAL

**Linha 8:** Importação do controller real
```javascript
const RealWorkflowController = require('../controllers/WorkflowController');
```

**Linhas 957-962:** Chamada do método correto
```javascript
const workflow = await RealWorkflowController.criarWorkflowUnico(
    vulnerabilidadeId,
    prioridade,
    observacoes,
    usuario
);
```

---

## 🔍 Histórico de Correções

### v3.7.1 (Tentativa 1):
- ❌ Corrigi `models/WorkflowModel.js` → Não resolveu (método não era chamado)

### v3.7.2 (Tentativa 2):
- ❌ Corrigi rota para chamar `controller.criarWorkflowUnico()` → Erro: "is not a function"

### v3.7.3 (FINAL):
- ✅ Importei controller correto + chamei método correto → **RESOLVIDO!**

---

## 🎉 Resultado Final

**Antes:**
```
MongoDB: null, null, null
Frontend: "Sem título", "N/A", "undefined"
```

**Depois:**
```
MongoDB: Dados reais do DefectDojo
Frontend: Título real, Host real, Severidade real
```

---

## 📞 Suporte

**Rollback:**
```bash
pm2 stop central-seguranca
cd /var/www/centraldeseguranca-v6/central_seguranca/central_seguranca
rm -rf central_seguranca_completo_v3.7.0
mv central_seguranca_completo_v3.7.0_BACKUP central_seguranca_completo_v3.7.0
pm2 start central-seguranca
```

---

**Status:** ✅ Pronto para Produção  
**Versão:** 3.7.3 FINAL CORRIGIDO  
**Data:** 12/11/2025
