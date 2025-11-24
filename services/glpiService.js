const axios = require("axios");
const { getConfig } = require("../config/config");

let sessionToken = null;
let appToken = null;
let glpiUrl = null;

async function initGlpiSession() {
    const config = getConfig();
    glpiUrl = config.glpi?.url;
    appToken = config.glpi?.appToken;
    const userToken = config.glpi?.userToken;

    if (!glpiUrl || !appToken || !userToken) {
        console.error("Configurações da API do GLPI ausentes ou incompletas.");
        // Em modo demo, podemos simular um token
        if (config.demoMode) {
            console.log("Modo Demo: Simulando sessão GLPI.");
            sessionToken = "fake-glpi-session-token-demo";
            return true;
        }
        return false;
    }

    try {
        const response = await axios.get(`${glpiUrl}/initSession`,
            {
                headers: {
                    "Content-Type": "application/json",
                    "Authorization": `user_token ${userToken}`,
                    "App-Token": appToken
                }
            }
        );

        if (response.data && response.data.session_token) {
            sessionToken = response.data.session_token;
            console.log("Sessão GLPI iniciada com sucesso.");
            return true;
        } else {
            console.error("Falha ao iniciar sessão GLPI: Token de sessão não recebido.", response.data);
            return false;
        }
    } catch (error) {
        console.error("Erro ao iniciar sessão GLPI:", error.response ? error.response.data : error.message);
        return false;
    }
}

async function killGlpiSession() {
    if (!sessionToken || !glpiUrl || !appToken) {
        return;
    }
    try {
        await axios.get(`${glpiUrl}/killSession`,
            {
                headers: {
                    "Content-Type": "application/json",
                    "Session-Token": sessionToken,
                    "App-Token": appToken
                }
            }
        );
        console.log("Sessão GLPI encerrada.");
        sessionToken = null;
    } catch (error) {
        console.error("Erro ao encerrar sessão GLPI:", error.response ? error.response.data : error.message);
    }
}

async function createTicket(ticketData) {
    const config = getConfig();
    if (config.demoMode) {
        console.log("Modo Demo: Simulando criação de ticket GLPI:", ticketData);
        return { success: true, id: Math.floor(Math.random() * 1000), message: "Ticket criado em modo de demonstração." };
    }

    if (!sessionToken) {
        console.log("Sessão GLPI não iniciada. Tentando iniciar...");
        const sessionOk = await initGlpiSession();
        if (!sessionOk) {
            return { success: false, message: "Falha ao iniciar sessão GLPI para criar ticket." };
        }
    }

    if (!glpiUrl || !appToken) {
         return { success: false, message: "Configurações da API do GLPI ausentes." };
    }

    try {
        const response = await axios.post(`${glpiUrl}/Ticket`,
            { input: ticketData },
            {
                headers: {
                    "Content-Type": "application/json",
                    "Session-Token": sessionToken,
                    "App-Token": appToken
                }
            }
        );

        if (response.status === 201 && response.data && response.data.id) {
            console.log(`Ticket GLPI criado com sucesso: ID ${response.data.id}`);
            return { success: true, id: response.data.id, message: response.data.message || "Ticket criado com sucesso." };
        } else {
            console.error("Falha ao criar ticket GLPI:", response.data);
            return { success: false, message: response.data.message || "Falha ao criar ticket GLPI.", details: response.data };
        }
    } catch (error) {
        console.error("Erro ao criar ticket GLPI:", error.response ? error.response.data : error.message);
        // Se for erro de token inválido, tentar reiniciar a sessão?
        // Por enquanto, apenas reporta o erro.
        return { success: false, message: "Erro ao conectar-se à API do GLPI.", details: error.response ? error.response.data : error.message };
    }
}

// Inicializa a sessão ao carregar o módulo, se não estiver em modo demo
// (async () => {
//     const config = getConfig();
//     if (!config.demoMode) {
//         await initGlpiSession();
//     }
// })();

// Garante que a sessão seja encerrada ao finalizar o processo
// process.on('exit', killGlpiSession);
// process.on('SIGINT', async () => { await killGlpiSession(); process.exit(); });
// process.on('SIGTERM', async () => { await killGlpiSession(); process.exit(); });

module.exports = {
    initGlpiSession,
    killGlpiSession,
    createTicket
};
