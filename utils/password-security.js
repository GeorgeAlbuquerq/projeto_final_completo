/**
 * Utilitários para segurança de senha
 * Inclui validação de complexidade, força e expiração
 */

const zxcvbn = require('zxcvbn');

// Configurações de segurança
const SECURITY_CONFIG = {
    PASSWORD_MIN_LENGTH: 8,
    PASSWORD_EXPIRY_DAYS: 90,
    PASSWORD_HISTORY_COUNT: 5,
    MAX_FAILED_ATTEMPTS: 5,
    ACCOUNT_LOCK_DURATION_MINUTES: 30,
};

/**
 * Valida a complexidade de uma senha
 * @param {string} password - Senha a ser validada
 * @returns {Object} Resultado da validação com detalhes
 */
function validatePasswordComplexity(password) {
    const requirements = {
        minLength: password.length >= SECURITY_CONFIG.PASSWORD_MIN_LENGTH,
        hasUpperCase: /[A-Z]/.test(password),
        hasLowerCase: /[a-z]/.test(password),
        hasNumber: /[0-9]/.test(password),
        hasSpecialChar: /[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(password),
    };

    const allRequirementsMet = Object.values(requirements).every(req => req === true);

    // Usar zxcvbn para análise de força
    const strengthAnalysis = zxcvbn(password);

    const feedback = [];
    if (!requirements.minLength) {
        feedback.push(`A senha deve ter pelo menos ${SECURITY_CONFIG.PASSWORD_MIN_LENGTH} caracteres`);
    }
    if (!requirements.hasUpperCase) {
        feedback.push('A senha deve conter pelo menos uma letra maiúscula');
    }
    if (!requirements.hasLowerCase) {
        feedback.push('A senha deve conter pelo menos uma letra minúscula');
    }
    if (!requirements.hasNumber) {
        feedback.push('A senha deve conter pelo menos um número');
    }
    if (!requirements.hasSpecialChar) {
        feedback.push('A senha deve conter pelo menos um caractere especial (!@#$%^&*...)');
    }

    // Adicionar feedback do zxcvbn
    if (strengthAnalysis.feedback.warning) {
        feedback.push(strengthAnalysis.feedback.warning);
    }
    if (strengthAnalysis.feedback.suggestions && strengthAnalysis.feedback.suggestions.length > 0) {
        feedback.push(...strengthAnalysis.feedback.suggestions);
    }

    return {
        isValid: allRequirementsMet,
        requirements,
        strength: strengthAnalysis.score, // 0-4
        strengthLabel: getStrengthLabel(strengthAnalysis.score),
        feedback,
        crackTimeSeconds: strengthAnalysis.crack_times_seconds.offline_slow_hashing_1e4_per_second,
    };
}

/**
 * Retorna label de força da senha
 * @param {number} score - Score do zxcvbn (0-4)
 * @returns {string} Label da força
 */
function getStrengthLabel(score) {
    const labels = ['Muito Fraca', 'Fraca', 'Razoável', 'Forte', 'Muito Forte'];
    return labels[score] || 'Desconhecida';
}

/**
 * Calcula a data de expiração da senha
 * @param {Date} lastPasswordChange - Data da última alteração de senha
 * @returns {Date} Data de expiração
 */
function calculatePasswordExpiry(lastPasswordChange = new Date()) {
    const expiryDate = new Date(lastPasswordChange);
    expiryDate.setDate(expiryDate.getDate() + SECURITY_CONFIG.PASSWORD_EXPIRY_DAYS);
    return expiryDate;
}

/**
 * Verifica se a senha expirou
 * @param {Date} passwordExpiresAt - Data de expiração da senha
 * @returns {boolean} True se expirou
 */
function isPasswordExpired(passwordExpiresAt) {
    if (!passwordExpiresAt) return false;
    return new Date() > new Date(passwordExpiresAt);
}

/**
 * Calcula dias até expiração da senha
 * @param {Date} passwordExpiresAt - Data de expiração
 * @returns {number} Dias até expiração (negativo se já expirou)
 */
function daysUntilExpiry(passwordExpiresAt) {
    if (!passwordExpiresAt) return null;
    const now = new Date();
    const expiry = new Date(passwordExpiresAt);
    const diffTime = expiry - now;
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    return diffDays;
}

/**
 * Verifica se deve mostrar aviso de expiração próxima
 * @param {Date} passwordExpiresAt - Data de expiração
 * @param {number} warningDays - Dias antes para avisar (padrão: 7)
 * @returns {boolean} True se deve avisar
 */
function shouldWarnPasswordExpiry(passwordExpiresAt, warningDays = 7) {
    const days = daysUntilExpiry(passwordExpiresAt);
    if (days === null) return false;
    return days > 0 && days <= warningDays;
}

/**
 * Verifica se a conta está bloqueada
 * @param {Date} accountLockedUntil - Data até quando a conta está bloqueada
 * @returns {boolean} True se bloqueada
 */
function isAccountLocked(accountLockedUntil) {
    if (!accountLockedUntil) return false;
    return new Date() < new Date(accountLockedUntil);
}

/**
 * Calcula quando a conta será desbloqueada
 * @returns {Date} Data de desbloqueio
 */
function calculateAccountUnlockTime() {
    const unlockTime = new Date();
    unlockTime.setMinutes(unlockTime.getMinutes() + SECURITY_CONFIG.ACCOUNT_LOCK_DURATION_MINUTES);
    return unlockTime;
}

module.exports = {
    SECURITY_CONFIG,
    validatePasswordComplexity,
    getStrengthLabel,
    calculatePasswordExpiry,
    isPasswordExpired,
    daysUntilExpiry,
    shouldWarnPasswordExpiry,
    isAccountLocked,
    calculateAccountUnlockTime,
};
