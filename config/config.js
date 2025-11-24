/**
 * Configurações gerais da aplicação
 * 
 * As configurações sensíveis (tokens, senhas, segredos) DEVEM ser fornecidas
 * através de variáveis de ambiente para segurança.
 */

require("dotenv").config(); // Carrega variáveis de ambiente do arquivo .env, se existir

// Ambiente
const env = process.env.NODE_ENV || "development";

// Função auxiliar para obter variável de ambiente obrigatória
function getRequiredEnv(varName, defaultValue = undefined) {
    const value = process.env[varName];
    if (!value) {
        if (env === "production") {
            // Em produção, lançar erro se variável obrigatória não estiver definida E não houver padrão
            if (defaultValue === undefined) {
                 throw new Error(`Variável de ambiente obrigatória não definida: ${varName}`);
            }
            // Se houver padrão, usar o padrão em produção também (embora não ideal para segredos)
             console.warn(`[AVISO PRODUÇÃO] Variável de ambiente ${varName} não definida. Usando valor padrão.`);
             return defaultValue;
        } else {
            // Em desenvolvimento/teste, logar aviso e usar um valor padrão
            const finalDefaultValue = defaultValue !== undefined ? defaultValue : `unsafe-default-for-${varName}`;
            console.warn(`[AVISO DEV/TEST] Variável de ambiente ${varName} não definida. Usando valor padrão: ${finalDefaultValue}`);
            return finalDefaultValue;
        }
    }
    return value;
}

// Função auxiliar para obter variável de ambiente opcional
function getOptionalEnv(varName, defaultValue = null) {
    return process.env[varName] || defaultValue;
}


// Configurações base
const baseConfig = {
    port: parseInt(getOptionalEnv("PORT", "4000"), 10),
    sessionSecret: getRequiredEnv("SESSION_SECRET", `unsafe-dev-secret-${Math.random()}`),
    defectDojo: {
        url: getOptionalEnv("DEFECTDOJO_URL", "https://defectdojo.mds.gov.br/api/v2"),
        apiToken: getRequiredEnv("DEFECTDOJO_API_TOKEN", "unsafe-dev-defectdojo-token"),
        timeout: parseInt(getOptionalEnv("DEFECTDOJO_TIMEOUT", "10000"), 10)
    },
    ldap: {
        enabled: getOptionalEnv("LDAP_ENABLED", "false") === "true",
        url: getOptionalEnv("LDAP_URL", "ldap://localhost:389"),
        baseDN: getOptionalEnv("LDAP_BASE_DN", "dc=example,dc=com"),
        // Credenciais de BIND (para pesquisar o usuário)
        bindDN: getOptionalEnv("LDAP_BIND_DN"), // Usuário de serviço para bind/pesquisa
        bindPassword: getOptionalEnv("LDAP_BIND_PASSWORD"), // Senha do usuário de serviço
        // Filtro de busca (padrão para AD)
        searchFilter: getOptionalEnv("LDAP_SEARCH_FILTER", "(sAMAccountName={{username}})"),
        // Atributos a serem retornados (opcional)
        searchAttributes: getOptionalEnv("LDAP_SEARCH_ATTRIBUTES") ? getOptionalEnv("LDAP_SEARCH_ATTRIBUTES").split(",") : ["dn", "sAMAccountName", "mail", "cn", "displayName"],
        // Configurações TLS
        tlsEnabled: getOptionalEnv("LDAP_TLS_ENABLED", "false") === "true",
        tlsRejectUnauthorized: getOptionalEnv("LDAP_TLS_REJECT_UNAUTHORIZED", "true") !== "false",
        tlsCaCertPath: getOptionalEnv("LDAP_TLS_CA_CERT_PATH") // Caminho para o certificado CA, se necessário
    },
    mongodb: {
        uri: getRequiredEnv("MONGODB_URI", "mongodb://localhost:27017/centralSegurancaDev"),
        options: {
            // Opções do driver MongoDB podem ser adicionadas aqui via env vars se necessário
            // Ex: replicaSet, ssl, etc.
        }
    },
    trivy: {
        path: getOptionalEnv("TRIVY_PATH", "trivy"),
        enabled: getOptionalEnv("TRIVY_ENABLED", "true") === "true"
    },
    openvas: {
        user: getOptionalEnv("OPENVAS_USER"),
        password: getOptionalEnv("OPENVAS_PASSWORD")
    },
    zap: {
        apiKey: getOptionalEnv("ZAP_API_KEY"),
        url: getOptionalEnv("ZAP_URL", "http://localhost:8080")
    }
    // Configurações SMTP foram movidas para o banco de dados
};

// Configurações específicas por ambiente
const config = {
    development: {
        ...baseConfig,
        logLevel: getOptionalEnv("LOG_LEVEL", "debug"),
        mongodb: {
            ...baseConfig.mongodb,
            uri: getOptionalEnv("MONGODB_URI", "mongodb://localhost:27017/centralSegurancaDev")
        }
    },
    production: {
        ...baseConfig,
        logLevel: getOptionalEnv("LOG_LEVEL", "info"),
        // Garantir que LDAP tenha credenciais de BIND se habilitado em produção
        ldap: {
            ...baseConfig.ldap,
            bindDN: baseConfig.ldap.enabled ? getRequiredEnv("LDAP_BIND_DN") : undefined,
            bindPassword: baseConfig.ldap.enabled ? getRequiredEnv("LDAP_BIND_PASSWORD") : undefined
        }
    },
    test: {
        ...baseConfig,
        port: parseInt(getOptionalEnv("PORT", "4001"), 10),
        sessionSecret: getOptionalEnv("SESSION_SECRET", "unsafe-test-secret"),
        mongodb: {
            ...baseConfig.mongodb,
            uri: getOptionalEnv("MONGODB_URI", "mongodb://localhost:27017/centralSegurancaTest")
        },
        logLevel: getOptionalEnv("LOG_LEVEL", "warn"),
        ldap: { ...baseConfig.ldap, enabled: false },
        trivy: { ...baseConfig.trivy, enabled: false }
    }
};

// Exportar configuração do ambiente atual
const currentConfig = config[env] || config.development;
module.exports = currentConfig;

// Exportar também a função para obter configuração de qualquer ambiente
module.exports.getConfig = (environment) => {
    return config[environment] || config.development;
};

// Exportar ambiente atual
module.exports.env = env;

// Funções utilitárias para verificar o ambiente
module.exports.isProduction = () => env === "production";
module.exports.isDevelopment = () => env === "development";
module.exports.isTest = () => env === "test";

// Validar configurações essenciais na inicialização
function validateConfig(cfg) {
    if (cfg.ldap.enabled && (!cfg.ldap.url || !cfg.ldap.baseDN)) {
         console.error("[ERRO DE CONFIGURAÇÃO] LDAP está habilitado, mas LDAP_URL ou LDAP_BASE_DN não foram definidos.");
         if (env === "production") process.exit(1);
    }
    // Validar credenciais de bind se LDAP estiver habilitado
    if (cfg.ldap.enabled && (!cfg.ldap.bindDN || !cfg.ldap.bindPassword)) {
        console.warn("[AVISO CONFIGURAÇÃO] LDAP está habilitado, mas LDAP_BIND_DN ou LDAP_BIND_PASSWORD não foram definidos. A pesquisa LDAP pode falhar.");
        // Não sair em produção, pois pode ser intencional usar bind anônimo (embora raro)
    }
    if (cfg.ldap.tlsEnabled && cfg.ldap.tlsCaCertPath && !fs.existsSync(cfg.ldap.tlsCaCertPath)) {
        console.error(`[ERRO DE CONFIGURAÇÃO] Caminho do certificado CA LDAP não encontrado: ${cfg.ldap.tlsCaCertPath}`);
        if (env === "production") process.exit(1);
    }
}

validateConfig(currentConfig);

console.log(`[INFO] Configuração carregada para o ambiente: ${env}`);
if (env !== "production") {
    console.warn("[AVISO] Executando em ambiente de não produção. Certifique-se de que as configurações de segurança são apropriadas.");
}

