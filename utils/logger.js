const fs = require('fs');
const path = require('path');

/**
 * Sistema de Logs Centralizado
 * Fornece logs detalhados para facilitar debug e monitoramento
 */
class Logger {
    constructor() {
        this.logsDir = path.join(__dirname, '../logs');
        this.ensureLogsDir();
    }

    /**
     * Garante que o diretório de logs existe
     */
    ensureLogsDir() {
        if (!fs.existsSync(this.logsDir)) {
            fs.mkdirSync(this.logsDir, { recursive: true });
        }
    }

    /**
     * Formata timestamp
     */
    getTimestamp() {
        const now = new Date();
        return now.toISOString().replace('T', ' ').substring(0, 19);
    }

    /**
     * Gera ID único para rastreamento
     */
    generateId() {
        return Math.random().toString(36).substring(2, 11);
    }

    /**
     * Formata mensagem de log
     */
    formatMessage(level, module, operation, message, data = null) {
        const timestamp = this.getTimestamp();
        let logMessage = `[${timestamp}] [${level}] [${module}] [${operation}] ${message}`;
        
        if (data) {
            logMessage += `\n${JSON.stringify(data, null, 2)}`;
        }
        
        return logMessage;
    }

    /**
     * Escreve log em arquivo
     */
    writeToFile(filename, message) {
        try {
            const filepath = path.join(this.logsDir, filename);
            const logLine = message + '\n';
            fs.appendFileSync(filepath, logLine, 'utf8');
        } catch (error) {
            console.error('[Logger] Erro ao escrever log:', error);
        }
    }

    /**
     * Log de informação
     */
    info(module, operation, message, data = null) {
        const logMessage = this.formatMessage('INFO', module, operation, message, data);
        console.log(logMessage);
        this.writeToFile('app.log', logMessage);
        return logMessage;
    }

    /**
     * Log de erro
     */
    error(module, operation, message, error = null) {
        const errorData = error ? {
            message: error.message,
            stack: error.stack,
            ...error
        } : null;
        
        const logMessage = this.formatMessage('ERROR', module, operation, message, errorData);
        console.error(logMessage);
        this.writeToFile('error.log', logMessage);
        this.writeToFile('app.log', logMessage);
        return logMessage;
    }

    /**
     * Log de aviso
     */
    warn(module, operation, message, data = null) {
        const logMessage = this.formatMessage('WARN', module, operation, message, data);
        console.warn(logMessage);
        this.writeToFile('app.log', logMessage);
        return logMessage;
    }

    /**
     * Log de debug
     */
    debug(module, operation, message, data = null) {
        if (process.env.NODE_ENV === 'development' || process.env.DEBUG === 'true') {
            const logMessage = this.formatMessage('DEBUG', module, operation, message, data);
            console.log(logMessage);
            this.writeToFile('debug.log', logMessage);
            return logMessage;
        }
    }

    /**
     * Log de requisição HTTP
     */
    http(module, method, url, params = null, headers = null) {
        const requestId = this.generateId();
        const message = `[${requestId}] ${method} ${url}`;
        const data = {
            requestId,
            method,
            url,
            params,
            headers: headers ? this.sanitizeHeaders(headers) : null
        };
        
        this.info(module, 'HTTP', message, data);
        return requestId;
    }

    /**
     * Log de resposta HTTP
     */
    httpResponse(module, requestId, status, duration, data = null) {
        const message = `[${requestId}] ${status} (${duration}ms)`;
        this.info(module, 'HTTP', message, data);
    }

    /**
     * Log de operação de banco de dados
     */
    database(module, operation, query, params = null) {
        const queryId = this.generateId();
        const message = `[${queryId}] ${operation}`;
        const data = {
            queryId,
            operation,
            query: query.substring(0, 200), // Limita tamanho
            params
        };
        
        this.debug(module, 'DATABASE', message, data);
        return queryId;
    }

    /**
     * Log de integração externa
     */
    integration(module, service, operation, message, data = null) {
        const integrationId = this.generateId();
        const fullMessage = `[${integrationId}] [${service}] ${message}`;
        this.info(module, operation, fullMessage, data);
        return integrationId;
    }

    /**
     * Sanitiza headers removendo informações sensíveis
     */
    sanitizeHeaders(headers) {
        const sanitized = { ...headers };
        const sensitiveKeys = ['authorization', 'cookie', 'x-api-key', 'api-key'];
        
        for (const key of sensitiveKeys) {
            if (sanitized[key]) {
                sanitized[key] = '[HIDDEN]';
            }
            if (sanitized[key.toLowerCase()]) {
                sanitized[key.toLowerCase()] = '[HIDDEN]';
            }
        }
        
        return sanitized;
    }

    /**
     * Log de início de operação
     */
    start(module, operation, message = 'Iniciando', data = null) {
        const operationId = this.generateId();
        const fullMessage = `[${operationId}] ${message}`;
        this.info(module, operation, fullMessage, data);
        return operationId;
    }

    /**
     * Log de fim de operação
     */
    end(module, operation, operationId, message = 'Concluído', data = null) {
        const fullMessage = `[${operationId}] ${message}`;
        this.info(module, operation, fullMessage, data);
    }

    /**
     * Log de sucesso
     */
    success(module, operation, message, data = null) {
        const logMessage = this.formatMessage('SUCCESS', module, operation, message, data);
        console.log(logMessage);
        this.writeToFile('app.log', logMessage);
        return logMessage;
    }

    /**
     * Lê logs de um arquivo
     */
    readLogs(filename, lines = 100) {
        try {
            const filepath = path.join(this.logsDir, filename);
            
            if (!fs.existsSync(filepath)) {
                return [];
            }
            
            const content = fs.readFileSync(filepath, 'utf8');
            const allLines = content.split('\n').filter(line => line.trim());
            
            // Retorna últimas N linhas
            return allLines.slice(-lines);
            
        } catch (error) {
            this.error('Logger', 'readLogs', 'Erro ao ler logs', error);
            return [];
        }
    }

    /**
     * Lista arquivos de log disponíveis
     */
    listLogFiles() {
        try {
            const files = fs.readdirSync(this.logsDir);
            return files.filter(file => file.endsWith('.log')).map(file => {
                const filepath = path.join(this.logsDir, file);
                const stats = fs.statSync(filepath);
                return {
                    name: file,
                    size: stats.size,
                    modified: stats.mtime,
                    path: filepath
                };
            });
        } catch (error) {
            this.error('Logger', 'listLogFiles', 'Erro ao listar arquivos de log', error);
            return [];
        }
    }

    /**
     * Limpa logs antigos
     */
    cleanOldLogs(daysToKeep = 7) {
        try {
            const files = this.listLogFiles();
            const now = new Date();
            const cutoffDate = new Date(now.getTime() - (daysToKeep * 24 * 60 * 60 * 1000));
            
            let deletedCount = 0;
            
            for (const file of files) {
                if (file.modified < cutoffDate) {
                    fs.unlinkSync(file.path);
                    deletedCount++;
                }
            }
            
            this.info('Logger', 'cleanOldLogs', `Limpeza concluída: ${deletedCount} arquivos removidos`);
            return deletedCount;
            
        } catch (error) {
            this.error('Logger', 'cleanOldLogs', 'Erro ao limpar logs antigos', error);
            return 0;
        }
    }
}

// Exporta instância singleton
module.exports = new Logger();

