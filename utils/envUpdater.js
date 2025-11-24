const fs = require('fs').promises;
const path = require('path');
const envFilePath = path.resolve(__dirname, '..', '.env');

async function updateLdapEnabled(newState) {
    try {
        let envContent = '';
        try {
            envContent = await fs.readFile(envFilePath, 'utf8');
        } catch (error) {
            if (error.code !== 'ENOENT') {
                throw error;
            }
        }

        const lines = envContent.split('\n');
        let found = false;
        const newLines = lines.map(line => {
            if (line.startsWith('LDAP_ENABLED=')) {
                found = true;
                return `LDAP_ENABLED=${newState}`;
            }
            return line;
        });

        if (!found) {
            // Adiciona a linha LDAP_ENABLED se não existir, garantindo que não haja linhas em branco antes dela, a menos que o arquivo esteja vazio.
            if (newLines.length > 0 && newLines[newLines.length -1].trim() === '' && newLines.length > 1) {
                 // Se a última linha for em branco e não for a única linha, insere antes dela
                newLines.splice(newLines.length -1, 0, `LDAP_ENABLED=${newState}`);
            } else if (newLines.length === 1 && newLines[0].trim() === ''){
                // Se o arquivo só tem uma linha em branco, substitui
                newLines[0] = `LDAP_ENABLED=${newState}`;
            } else {
                newLines.push(`LDAP_ENABLED=${newState}`);
            }
        }
        
        // Filtra linhas completamente vazias no final antes de juntar
        let finalLines = newLines.filter((line, index) => {
            return line.trim() !== '' || index < newLines.length -1;
        });

        // Garante que o arquivo termine com uma nova linha, a menos que esteja vazio
        let output = finalLines.join('\n');
        if (output.trim() !== '') {
            output += '\n';
        }

        await fs.writeFile(envFilePath, output, 'utf8');
        console.log(`Arquivo .env atualizado: LDAP_ENABLED=${newState}`);
        return true;
    } catch (error) {
        console.error('Erro ao atualizar o arquivo .env:', error);
        return false;
    }
}

module.exports = { updateLdapEnabled };

