/**
 * Dados de exemplo (mock) para uso quando a API do DefectDojo não estiver disponível
 */

// Vulnerabilidades de exemplo
const mockVulnerabilidades = [
    {
        id: 5001,
        title: "SQL Injection em /api/users",
        severity: "Critical",
        description: "Foi identificada uma vulnerabilidade de injeção SQL no endpoint /api/users que permite a um atacante executar comandos SQL arbitrários no banco de dados.",
        mitigation: "Implementar prepared statements e validação de entrada.",
        impact: "Um atacante pode obter acesso não autorizado a dados sensíveis, modificar dados ou executar comandos no servidor de banco de dados.",
        date: "2025-04-15",
        active: true,
        verified: true,
        is_mitigated: false,
        risk_accepted: false,
        endpoints_status: [
            {
                endpoint: {
                    id: 1001,
                    protocol: "https",
                    host: "api.exemplo.com.br",
                    port: 443,
                    path: "/api/users",
                    url: "https://api.exemplo.com.br/api/users"
                }
            },
            {
                endpoint: {
                    id: 1002,
                    protocol: "https",
                    host: "api.exemplo.com.br",
                    port: 443,
                    path: "/api/admin/users",
                    url: "https://api.exemplo.com.br/api/admin/users"
                }
            }
        ],
        test: {
            id: 101,
            title: "Teste de Segurança API",
            engagement: {
                id: 51,
                name: "Avaliação de Segurança Q2 2025",
                product: {
                    id: 21,
                    name: "Sistema de Gestão de Usuários"
                }
            }
        }
    },
    {
        id: 5002,
        title: "Cross-Site Scripting (XSS) em /dashboard",
        severity: "High",
        description: "Foi identificada uma vulnerabilidade XSS persistente na página de dashboard que permite a injeção de scripts maliciosos.",
        mitigation: "Implementar sanitização de entrada e saída, utilizar Content Security Policy.",
        impact: "Um atacante pode executar scripts no contexto do navegador da vítima, roubar cookies de sessão ou redirecionar para sites maliciosos.",
        date: "2025-04-18",
        active: true,
        verified: true,
        is_mitigated: false,
        risk_accepted: false,
        endpoints_status: [
            {
                endpoint: {
                    id: 1003,
                    protocol: "https",
                    host: "portal.exemplo.com.br",
                    port: 443,
                    path: "/dashboard",
                    url: "https://portal.exemplo.com.br/dashboard"
                }
            }
        ],
        test: {
            id: 102,
            title: "Teste de Segurança Portal",
            engagement: {
                id: 51,
                name: "Avaliação de Segurança Q2 2025",
                product: {
                    id: 22,
                    name: "Portal Corporativo"
                }
            }
        }
    },
    {
        id: 5003,
        title: "Configuração Insegura de Servidor SSH",
        severity: "Medium",
        description: "O servidor SSH está configurado para permitir algoritmos de criptografia obsoletos e inseguros.",
        mitigation: "Atualizar a configuração do SSH para usar apenas algoritmos seguros e desativar versões antigas do protocolo.",
        impact: "Um atacante pode explorar fraquezas nos algoritmos de criptografia para comprometer a segurança das conexões SSH.",
        date: "2025-04-20",
        active: true,
        verified: true,
        is_mitigated: false,
        risk_accepted: false,
        endpoints_status: [
            {
                endpoint: {
                    id: 1004,
                    protocol: "tcp",
                    host: "10.222.11.16",
                    port: 22,
                    path: "",
                    url: "tcp://10.222.11.16:22"
                }
            }
        ],
        test: {
            id: 103,
            title: "Avaliação de Infraestrutura",
            engagement: {
                id: 52,
                name: "Auditoria de Infraestrutura Q2 2025",
                product: {
                    id: 23,
                    name: "Infraestrutura de Servidores"
                }
            }
        }
    },
    {
        id: 5004,
        title: "Exposição de Informações Sensíveis em /api/config",
        severity: "Medium",
        description: "O endpoint /api/config expõe informações sensíveis de configuração do sistema sem autenticação adequada.",
        mitigation: "Implementar controle de acesso adequado e remover informações sensíveis da resposta da API.",
        impact: "Um atacante pode obter informações sensíveis sobre a configuração do sistema, facilitando outros ataques.",
        date: "2025-04-22",
        active: true,
        verified: true,
        is_mitigated: false,
        risk_accepted: false,
        endpoints_status: [
            {
                endpoint: {
                    id: 1005,
                    protocol: "https",
                    host: "api.exemplo.com.br",
                    port: 443,
                    path: "/api/config",
                    url: "https://api.exemplo.com.br/api/config"
                }
            }
        ],
        test: {
            id: 101,
            title: "Teste de Segurança API",
            engagement: {
                id: 51,
                name: "Avaliação de Segurança Q2 2025",
                product: {
                    id: 21,
                    name: "Sistema de Gestão de Usuários"
                }
            }
        }
    },
    {
        id: 5005,
        title: "Falta de Proteção CSRF em /api/password/reset",
        severity: "Medium",
        description: "O endpoint de redefinição de senha não implementa proteção contra ataques CSRF (Cross-Site Request Forgery).",
        mitigation: "Implementar tokens anti-CSRF e validar a origem das requisições.",
        impact: "Um atacante pode forçar um usuário autenticado a executar ações não intencionais, como alterar sua senha.",
        date: "2025-04-23",
        active: true,
        verified: true,
        is_mitigated: false,
        risk_accepted: false,
        endpoints_status: [
            {
                endpoint: {
                    id: 1006,
                    protocol: "https",
                    host: "api.exemplo.com.br",
                    port: 443,
                    path: "/api/password/reset",
                    url: "https://api.exemplo.com.br/api/password/reset"
                }
            }
        ],
        test: {
            id: 101,
            title: "Teste de Segurança API",
            engagement: {
                id: 51,
                name: "Avaliação de Segurança Q2 2025",
                product: {
                    id: 21,
                    name: "Sistema de Gestão de Usuários"
                }
            }
        }
    },
    {
        id: 5006,
        title: "Versão Desatualizada do Apache",
        severity: "Low",
        description: "O servidor web Apache está executando uma versão desatualizada com vulnerabilidades conhecidas.",
        mitigation: "Atualizar o Apache para a versão mais recente e implementar um processo de gestão de patches.",
        impact: "Um atacante pode explorar vulnerabilidades conhecidas no Apache para comprometer o servidor web.",
        date: "2025-04-24",
        active: true,
        verified: true,
        is_mitigated: false,
        risk_accepted: false,
        endpoints_status: [
            {
                endpoint: {
                    id: 1007,
                    protocol: "https",
                    host: "www.exemplo.com.br",
                    port: 443,
                    path: "/",
                    url: "https://www.exemplo.com.br/"
                }
            },
            {
                endpoint: {
                    id: 1008,
                    protocol: "https",
                    host: "portal.exemplo.com.br",
                    port: 443,
                    path: "/",
                    url: "https://portal.exemplo.com.br/"
                }
            }
        ],
        test: {
            id: 104,
            title: "Avaliação de Servidores Web",
            engagement: {
                id: 52,
                name: "Auditoria de Infraestrutura Q2 2025",
                product: {
                    id: 24,
                    name: "Servidores Web"
                }
            }
        }
    },
    {
        id: 5007,
        title: "Certificado SSL com Algoritmo Fraco",
        severity: "Low",
        description: "O certificado SSL do servidor utiliza um algoritmo de assinatura fraco (SHA-1).",
        mitigation: "Substituir o certificado por um que utilize algoritmos mais fortes (SHA-256 ou superior).",
        impact: "Um atacante com recursos significativos pode forjar um certificado e realizar ataques man-in-the-middle.",
        date: "2025-04-25",
        active: true,
        verified: true,
        is_mitigated: false,
        risk_accepted: false,
        endpoints_status: [
            {
                endpoint: {
                    id: 1009,
                    protocol: "https",
                    host: "legacy.exemplo.com.br",
                    port: 443,
                    path: "/",
                    url: "https://legacy.exemplo.com.br/"
                }
            }
        ],
        test: {
            id: 104,
            title: "Avaliação de Servidores Web",
            engagement: {
                id: 52,
                name: "Auditoria de Infraestrutura Q2 2025",
                product: {
                    id: 24,
                    name: "Servidores Web"
                }
            }
        }
    },
    {
        id: 5008,
        title: "Vazamento de Informações em Headers HTTP",
        severity: "Info",
        description: "Os cabeçalhos HTTP do servidor revelam informações detalhadas sobre a versão e configuração do software.",
        mitigation: "Configurar o servidor para omitir ou modificar cabeçalhos que revelem informações sensíveis.",
        impact: "Um atacante pode usar essas informações para identificar vulnerabilidades específicas da versão do software.",
        date: "2025-04-26",
        active: true,
        verified: true,
        is_mitigated: false,
        risk_accepted: false,
        endpoints_status: [
            {
                endpoint: {
                    id: 1010,
                    protocol: "https",
                    host: "api.exemplo.com.br",
                    port: 443,
                    path: "/",
                    url: "https://api.exemplo.com.br/"
                }
            },
            {
                endpoint: {
                    id: 1011,
                    protocol: "https",
                    host: "www.exemplo.com.br",
                    port: 443,
                    path: "/",
                    url: "https://www.exemplo.com.br/"
                }
            }
        ],
        test: {
            id: 104,
            title: "Avaliação de Servidores Web",
            engagement: {
                id: 52,
                name: "Auditoria de Infraestrutura Q2 2025",
                product: {
                    id: 24,
                    name: "Servidores Web"
                }
            }
        }
    },
    {
        id: 5009,
        title: "Porta Telnet Aberta",
        severity: "High",
        description: "O servidor tem a porta Telnet (23) aberta, oferecendo um serviço de comunicação não criptografada.",
        mitigation: "Desativar o serviço Telnet e utilizar SSH para acesso remoto.",
        impact: "Um atacante pode interceptar credenciais e dados transmitidos em texto claro através da conexão Telnet.",
        date: "2025-04-27",
        active: true,
        verified: true,
        is_mitigated: false,
        risk_accepted: false,
        endpoints_status: [
            {
                endpoint: {
                    id: 1012,
                    protocol: "tcp",
                    host: "10.222.11.17",
                    port: 23,
                    path: "",
                    url: "tcp://10.222.11.17:23"
                }
            }
        ],
        test: {
            id: 103,
            title: "Avaliação de Infraestrutura",
            engagement: {
                id: 52,
                name: "Auditoria de Infraestrutura Q2 2025",
                product: {
                    id: 23,
                    name: "Infraestrutura de Servidores"
                }
            }
        }
    },
    {
        id: 5010,
        title: "Vulnerabilidade de Injeção de Comandos em Upload de Arquivos",
        severity: "Critical",
        description: "O sistema de upload de arquivos permite a injeção de comandos do sistema operacional através de nomes de arquivos maliciosos.",
        mitigation: "Implementar validação rigorosa de nomes de arquivos e sanitização antes do processamento.",
        impact: "Um atacante pode executar comandos arbitrários no servidor com os privilégios do processo da aplicação web.",
        date: "2025-04-28",
        active: true,
        verified: true,
        is_mitigated: false,
        risk_accepted: false,
        endpoints_status: [
            {
                endpoint: {
                    id: 1013,
                    protocol: "https",
                    host: "portal.exemplo.com.br",
                    port: 443,
                    path: "/upload",
                    url: "https://portal.exemplo.com.br/upload"
                }
            }
        ],
        test: {
            id: 102,
            title: "Teste de Segurança Portal",
            engagement: {
                id: 51,
                name: "Avaliação de Segurança Q2 2025",
                product: {
                    id: 22,
                    name: "Portal Corporativo"
                }
            }
        }
    }
];

// Produtos de exemplo
const mockProducts = [
    {
        id: 21,
        name: "Sistema de Gestão de Usuários",
        description: "Sistema central para gerenciamento de usuários e permissões",
        prod_type: 1
    },
    {
        id: 22,
        name: "Portal Corporativo",
        description: "Portal web para acesso a serviços corporativos",
        prod_type: 1
    },
    {
        id: 23,
        name: "Infraestrutura de Servidores",
        description: "Servidores físicos e virtuais da infraestrutura corporativa",
        prod_type: 2
    },
    {
        id: 24,
        name: "Servidores Web",
        description: "Servidores web de produção",
        prod_type: 2
    }
];

// Engajamentos de exemplo
const mockEngagements = [
    {
        id: 51,
        name: "Avaliação de Segurança Q2 2025",
        product: 21,
        status: "In Progress"
    },
    {
        id: 52,
        name: "Auditoria de Infraestrutura Q2 2025",
        product: 23,
        status: "In Progress"
    }
];

// Testes de exemplo
const mockTests = [
    {
        id: 101,
        title: "Teste de Segurança API",
        engagement: 51,
        test_type: 1
    },
    {
        id: 102,
        title: "Teste de Segurança Portal",
        engagement: 51,
        test_type: 1
    },
    {
        id: 103,
        title: "Avaliação de Infraestrutura",
        engagement: 52,
        test_type: 2
    },
    {
        id: 104,
        title: "Avaliação de Servidores Web",
        engagement: 52,
        test_type: 2
    }
];

// Notas de exemplo
const mockNotes = [
    {
        id: 201,
        finding: 5001,
        author: 1,
        entry: "Verificado em ambiente de produção. Prioridade alta para correção.",
        date: "2025-04-16"
    },
    {
        id: 202,
        finding: 5001,
        author: 2,
        entry: "Equipe de desenvolvimento notificada. Previsão de correção: 1 semana.",
        date: "2025-04-17"
    },
    {
        id: 203,
        finding: 5002,
        author: 1,
        entry: "Impacto potencial em todos os usuários do portal.",
        date: "2025-04-19"
    }
];

// Função para simular resposta da API
function mockApiResponse(data, count = null) {
    return {
        count: count || data.length,
        next: null,
        previous: null,
        results: data
    };
}

// Exportar dados e funções
module.exports = {
    vulnerabilidades: mockVulnerabilidades,
    products: mockProducts,
    engagements: mockEngagements,
    tests: mockTests,
    notes: mockNotes,
    mockApiResponse
};
