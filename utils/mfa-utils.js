/**
 * Utilitários para Multi-Factor Authentication (MFA)
 * Usa TOTP (Time-based One-Time Password)
 */

const speakeasy = require('speakeasy');
const QRCode = require('qrcode');

/**
 * Gera um novo secret para MFA
 * @param {string} username - Nome do usuário
 * @param {string} issuer - Nome do emissor (aplicação)
 * @returns {Object} Secret e otpauth_url
 */
function generateMFASecret(username, issuer = 'Central de Segurança') {
    const secret = speakeasy.generateSecret({
        name: `${issuer} (${username})`,
        issuer: issuer,
        length: 32,
    });

    return {
        secret: secret.base32,
        otpauthUrl: secret.otpauth_url,
    };
}

/**
 * Gera QR Code para configuração do MFA
 * @param {string} otpauthUrl - URL otpauth gerada
 * @returns {Promise<string>} Data URL do QR Code
 */
async function generateMFAQRCode(otpauthUrl) {
    try {
        return await QRCode.toDataURL(otpauthUrl);
    } catch (error) {
        console.error('Erro ao gerar QR code:', error);
        throw new Error('Falha ao gerar QR code');
    }
}

/**
 * Verifica um token TOTP
 * @param {string} token - Token de 6 dígitos fornecido pelo usuário
 * @param {string} secret - Secret armazenado no banco
 * @returns {boolean} True se o token é válido
 */
function verifyMFAToken(token, secret) {
    return speakeasy.totp.verify({
        secret: secret,
        encoding: 'base32',
        token: token,
        window: 2, // Permite uma janela de 2 períodos (60 segundos antes/depois)
    });
}

/**
 * Gera um token atual (para testes)
 * @param {string} secret - Secret
 * @returns {string} Token de 6 dígitos
 */
function generateCurrentToken(secret) {
    return speakeasy.totp({
        secret: secret,
        encoding: 'base32',
    });
}

module.exports = {
    generateMFASecret,
    generateMFAQRCode,
    verifyMFAToken,
    generateCurrentToken,
};
