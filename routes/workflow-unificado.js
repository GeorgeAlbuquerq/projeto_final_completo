const express = require('express');
const router = express.Router();

// Middleware para verificar autenticação
function requireAuth(req, res, next) {
    if (req.session && req.session.user) {
        return next();
    } else {
        return res.redirect('/login');
    }
}

// Dados mockados para demonstração
const mockWorkflowData = {
    vulnerability: {
        id: 'CVE-2024-1234',
        title: 'Operating System (OS) End of Life (EOL) Detection',
        severity: 'Critical',
        cvss: 9.8,
        host: '10.0.3.141',
        product: 'Rede Datacenter CNPQ',
        description: 'Esta vulnerabilidade indica que o sistema operacional em execução no host 10.0.3.141 atingiu o fim de vida (EOL) e não recebe mais atualizações de segurança do fornecedor.',
        impact: 'Sistemas EOL são vulneráveis a exploits conhecidos e não patcheados, podendo comprometer a segurança de toda a rede.',
        detectedAt: '2025-01-15T14:30:00Z',
        dueDate: '2025-01-25T23:59:59Z'
    },
    workflow: {
        currentStep: 2,
        totalSteps: 5,
        progress: 32,
        steps: [
            {
                id: 1,
                name: 'ETIR',
                subtitle: 'Análise Inicial',
                icon: 'fas fa-search',
                status: 'completed',
                progress: 100,
                assignedGroup: 'ETIR',
                assignedUser: 'João Silva',
                startDate: '2025-01-15T15:00:00Z',
                endDate: '2025-01-16T09:15:00Z'
            },
            {
                id: 2,
                name: 'Análise Técnica',
                subtitle: 'Grupo Segurança',
                icon: 'fas fa-microscope',
                status: 'active',
                progress: 65,
                assignedGroup: 'Grupo Segurança',
                assignedUser: 'Maria Santos',
                startDate: '2025-01-16T10:30:00Z',
                endDate: null
            },
            {
                id: 3,
                name: 'Teste',
                subtitle: 'Grupo QA',
                icon: 'fas fa-vial',
                status: 'pending',
                progress: 0,
                assignedGroup: 'Grupo QA',
                assignedUser: null,
                startDate: null,
                endDate: null
            },
            {
                id: 4,
                name: 'Correção',
                subtitle: 'Grupo DevOps',
                icon: 'fas fa-tools',
                status: 'pending',
                progress: 0,
                assignedGroup: 'Grupo DevOps',
                assignedUser: null,
                startDate: null,
                endDate: null
            },
            {
                id: 5,
                name: 'Validação',
                subtitle: 'ETIR',
                icon: 'fas fa-check-circle',
                status: 'pending',
                progress: 0,
                assignedGroup: 'ETIR',
                assignedUser: null,
                startDate: null,
                endDate: null
            }
        ]
    },
    groups: [
        {
            id: 1,
            name: 'ETIR',
            description: 'Equipe de Tratamento de Incidentes de Segurança',
            members: [
                { id: 1, name: 'João Silva', role: 'Líder', email: 'joao.silva@cnpq.br' },
                { id: 2, name: 'Ana Costa', role: 'Analista', email: 'ana.costa@cnpq.br' },
                { id: 3, name: 'Carlos Mendes', role: 'Analista', email: 'carlos.mendes@cnpq.br' }
            ]
        },
        {
            id: 2,
            name: 'Grupo Segurança',
            description: 'Especialistas em Segurança da Informação',
            members: [
                { id: 4, name: 'Maria Santos', role: 'Líder', email: 'maria.santos@cnpq.br' },
                { id: 5, name: 'Pedro Oliveira', role: 'Especialista', email: 'pedro.oliveira@cnpq.br' },
                { id: 6, name: 'Lucia Ferreira', role: 'Analista', email: 'lucia.ferreira@cnpq.br' },
                { id: 7, name: 'Roberto Silva', role: 'Analista', email: 'roberto.silva@cnpq.br' },
                { id: 8, name: 'Fernanda Lima', role: 'Estagiária', email: 'fernanda.lima@cnpq.br' }
            ]
        },
        {
            id: 3,
            name: 'Grupo QA',
            description: 'Equipe de Qualidade e Testes',
            members: [
                { id: 9, name: 'Ricardo Souza', role: 'Líder', email: 'ricardo.souza@cnpq.br' },
                { id: 10, name: 'Juliana Rocha', role: 'Tester', email: 'juliana.rocha@cnpq.br' },
                { id: 11, name: 'Marcos Pereira', role: 'Tester', email: 'marcos.pereira@cnpq.br' },
                { id: 12, name: 'Camila Dias', role: 'Analista', email: 'camila.dias@cnpq.br' }
            ]
        },
        {
            id: 4,
            name: 'Grupo DevOps',
            description: 'Equipe de Desenvolvimento e Operações',
            members: [
                { id: 13, name: 'Bruno Alves', role: 'Líder', email: 'bruno.alves@cnpq.br' },
                { id: 14, name: 'Tatiana Gomes', role: 'DevOps', email: 'tatiana.gomes@cnpq.br' },
                { id: 15, name: 'Felipe Santos', role: 'Desenvolvedor', email: 'felipe.santos@cnpq.br' }
            ]
        }
    ],
    history: [
        {
            id: 1,
            timestamp: '2025-01-15T14:30:00Z',
            action: 'vulnerability_detected',
            title: 'Vulnerabilidade detectada',
            description: 'Sistema automaticamente iniciou o workflow de correção',
            user: 'Sistema',
            details: {
                source: 'OpenVAS Scanner',
                severity: 'Critical'
            }
        },
        {
            id: 2,
            timestamp: '2025-01-15T15:00:00Z',
            action: 'step_assigned',
            title: 'ETIR assumiu responsabilidade',
            description: 'Análise inicial iniciada por João Silva',
            user: 'João Silva',
            details: {
                step: 'ETIR',
                group: 'ETIR'
            }
        },
        {
            id: 3,
            timestamp: '2025-01-16T09:15:00Z',
            action: 'step_completed',
            title: 'Análise ETIR concluída',
            description: 'Vulnerabilidade classificada como crítica. Encaminhada para Grupo Segurança',
            user: 'João Silva',
            details: {
                step: 'ETIR',
                classification: 'Critical',
                nextStep: 'Análise Técnica'
            }
        },
        {
            id: 4,
            timestamp: '2025-01-16T10:30:00Z',
            action: 'step_assigned',
            title: 'Grupo Segurança iniciou análise técnica',
            description: 'Maria Santos assumiu a responsabilidade da análise',
            user: 'Maria Santos',
            details: {
                step: 'Análise Técnica',
                group: 'Grupo Segurança'
            }
        },
        {
            id: 5,
            timestamp: '2025-01-17T16:45:00Z',
            action: 'progress_update',
            title: 'Progresso da análise técnica',
            description: '65% concluído. Identificadas possíveis soluções',
            user: 'Maria Santos',
            details: {
                step: 'Análise Técnica',
                progress: 65,
                notes: 'Identificadas 3 possíveis soluções para correção'
            }
        }
    ],
    templates: [
        {
            id: 1,
            name: 'Workflow Padrão - Vulnerabilidades Críticas',
            description: 'Template padrão para correção de vulnerabilidades críticas',
            steps: [
                { name: 'ETIR', group: 'ETIR', sla: 24 },
                { name: 'Análise Técnica', group: 'Grupo Segurança', sla: 72 },
                { name: 'Teste', group: 'Grupo QA', sla: 48 },
                { name: 'Correção', group: 'Grupo DevOps', sla: 96 },
                { name: 'Validação', group: 'ETIR', sla: 24 }
            ]
        },
        {
            id: 2,
            name: 'Workflow Simplificado - Vulnerabilidades Baixas',
            description: 'Template simplificado para vulnerabilidades de baixo risco',
            steps: [
                { name: 'Análise', group: 'Grupo Segurança', sla: 168 },
                { name: 'Correção', group: 'Grupo DevOps', sla: 240 },
                { name: 'Validação', group: 'ETIR', sla: 48 }
            ]
        }
    ]
};

// Rota principal do workflow unificado
router.get('/', requireAuth, (req, res) => {
    try {
        res.render('workflow-unificado', {
            title: 'Workflow de Correção - Central de Segurança',
            user: req.session.user,
            data: mockWorkflowData
        });
    } catch (error) {
        console.error('Erro ao carregar workflow unificado:', error);
        res.status(500).render('error', {
            title: 'Erro',
            message: 'Erro interno do servidor',
            error: error
        });
    }
});

// API para obter dados do workflow
router.get('/api/workflow/:vulnerabilityId', requireAuth, (req, res) => {
    try {
        const vulnerabilityId = req.params.vulnerabilityId;
        
        // Simula busca no banco de dados
        const workflowData = {
            ...mockWorkflowData,
            vulnerability: {
                ...mockWorkflowData.vulnerability,
                id: vulnerabilityId
            }
        };
        
        res.json({
            success: true,
            data: workflowData
        });
    } catch (error) {
        console.error('Erro ao obter dados do workflow:', error);
        res.status(500).json({
            success: false,
            message: 'Erro ao obter dados do workflow',
            error: error.message
        });
    }
});

// API para atualizar progresso de uma etapa
router.post('/api/workflow/:vulnerabilityId/step/:stepId/progress', requireAuth, (req, res) => {
    try {
        const { vulnerabilityId, stepId } = req.params;
        const { progress, comment } = req.body;
        
        console.log(`Atualizando progresso da etapa ${stepId} da vulnerabilidade ${vulnerabilityId}:`, {
            progress,
            comment,
            user: req.session.user.nome
        });
        
        // Aqui você implementaria a lógica para salvar no banco de dados
        
        res.json({
            success: true,
            message: 'Progresso atualizado com sucesso',
            data: {
                stepId,
                progress,
                updatedAt: new Date().toISOString(),
                updatedBy: req.session.user.nome
            }
        });
    } catch (error) {
        console.error('Erro ao atualizar progresso:', error);
        res.status(500).json({
            success: false,
            message: 'Erro ao atualizar progresso',
            error: error.message
        });
    }
});

// API para avançar para próxima etapa
router.post('/api/workflow/:vulnerabilityId/advance', requireAuth, (req, res) => {
    try {
        const { vulnerabilityId } = req.params;
        const { comment } = req.body;
        
        console.log(`Avançando workflow da vulnerabilidade ${vulnerabilityId}:`, {
            comment,
            user: req.session.user.nome
        });
        
        // Aqui você implementaria a lógica para avançar o workflow
        
        res.json({
            success: true,
            message: 'Workflow avançado com sucesso',
            data: {
                currentStep: 3, // Próxima etapa
                advancedAt: new Date().toISOString(),
                advancedBy: req.session.user.nome
            }
        });
    } catch (error) {
        console.error('Erro ao avançar workflow:', error);
        res.status(500).json({
            success: false,
            message: 'Erro ao avançar workflow',
            error: error.message
        });
    }
});

// API para salvar template de workflow
router.post('/api/workflow/template', requireAuth, (req, res) => {
    try {
        const { name, description, steps } = req.body;
        
        console.log('Salvando template de workflow:', {
            name,
            description,
            steps,
            createdBy: req.session.user.nome
        });
        
        // Aqui você implementaria a lógica para salvar o template
        
        res.json({
            success: true,
            message: 'Template salvo com sucesso',
            data: {
                id: Date.now(), // ID temporário
                name,
                description,
                steps,
                createdAt: new Date().toISOString(),
                createdBy: req.session.user.nome
            }
        });
    } catch (error) {
        console.error('Erro ao salvar template:', error);
        res.status(500).json({
            success: false,
            message: 'Erro ao salvar template',
            error: error.message
        });
    }
});

// API para obter grupos disponíveis
router.get('/api/groups', requireAuth, (req, res) => {
    try {
        res.json({
            success: true,
            data: mockWorkflowData.groups
        });
    } catch (error) {
        console.error('Erro ao obter grupos:', error);
        res.status(500).json({
            success: false,
            message: 'Erro ao obter grupos',
            error: error.message
        });
    }
});

// API para criar/editar grupo
router.post('/api/groups', requireAuth, (req, res) => {
    try {
        const { name, description, members } = req.body;
        
        console.log('Criando/editando grupo:', {
            name,
            description,
            members,
            createdBy: req.session.user.nome
        });
        
        // Aqui você implementaria a lógica para salvar o grupo
        
        res.json({
            success: true,
            message: 'Grupo salvo com sucesso',
            data: {
                id: Date.now(), // ID temporário
                name,
                description,
                members,
                createdAt: new Date().toISOString(),
                createdBy: req.session.user.nome
            }
        });
    } catch (error) {
        console.error('Erro ao salvar grupo:', error);
        res.status(500).json({
            success: false,
            message: 'Erro ao salvar grupo',
            error: error.message
        });
    }
});

// API para adicionar comentário ao histórico
router.post('/api/workflow/:vulnerabilityId/comment', requireAuth, (req, res) => {
    try {
        const { vulnerabilityId } = req.params;
        const { comment } = req.body;
        
        console.log(`Adicionando comentário à vulnerabilidade ${vulnerabilityId}:`, {
            comment,
            user: req.session.user.nome
        });
        
        // Aqui você implementaria a lógica para salvar o comentário
        
        res.json({
            success: true,
            message: 'Comentário adicionado com sucesso',
            data: {
                id: Date.now(),
                timestamp: new Date().toISOString(),
                action: 'comment_added',
                title: 'Comentário adicionado',
                description: comment,
                user: req.session.user.nome
            }
        });
    } catch (error) {
        console.error('Erro ao adicionar comentário:', error);
        res.status(500).json({
            success: false,
            message: 'Erro ao adicionar comentário',
            error: error.message
        });
    }
});

module.exports = router;

