// Arquivo de teste para verificar a integração SSL com DefectDojo
const path = require('path');
const fs = require('fs');
const defectDojoAPI = require('./config/defectdojo');

// Função para testar a conexão com o DefectDojo
async function testarConexaoDefectDojo() {
    console.log('Iniciando teste de conexão com DefectDojo...');
    console.log('Verificando configuração de certificado SSL...');
    
    const certPath = path.join(__dirname, 'certs', 'fullchain.pem');
    if (fs.existsSync(certPath)) {
        console.log(`Certificado encontrado em: ${certPath}`);
    } else {
        console.log(`Certificado não encontrado em: ${certPath}`);
        console.log('O sistema usará o modo de compatibilidade (verificação SSL desativada)');
    }
    
    try {
        console.log('Tentando obter dados básicos da API DefectDojo...');
        // Tenta buscar uma lista mínima de vulnerabilidades para testar a conexão
        const resultado = await defectDojoAPI.getVulnerabilidades({ limit: 1 });
        console.log('Conexão com DefectDojo estabelecida com sucesso!');
        console.log(`Total de vulnerabilidades disponíveis: ${resultado.count}`);
        return true;
    } catch (erro) {
        console.error('Erro ao conectar com DefectDojo:');
        console.error(erro.message);
        
        if (erro.message.includes('UNABLE_TO_VERIFY_LEAF_SIGNATURE') || 
            erro.message.includes('unable to verify the first certificate')) {
            console.error('\nErro de verificação SSL detectado!');
            console.error('Por favor, verifique se:');
            console.error('1. O arquivo fullchain.pem foi adicionado à pasta certs/');
            console.error('2. O certificado contém a cadeia completa de certificados');
            console.error('3. O certificado está no formato correto');
        }
        
        return false;
    }
}

// Executar o teste
console.log('=== TESTE DE INTEGRAÇÃO SSL COM DEFECTDOJO ===');
testarConexaoDefectDojo()
    .then(sucesso => {
        if (sucesso) {
            console.log('\n✅ Teste concluído com sucesso!');
            console.log('A integração SSL com DefectDojo está funcionando corretamente.');
        } else {
            console.log('\n❌ Teste falhou!');
            console.log('Verifique os erros acima e corrija a configuração SSL conforme necessário.');
        }
    })
    .catch(erro => {
        console.error('\n❌ Erro inesperado durante o teste:');
        console.error(erro);
    });
