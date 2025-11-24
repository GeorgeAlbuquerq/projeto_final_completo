/**
 * Serviço de Orquestração e Automação
 */
const defectDojoAPI = require("../config/defectdojo");
const glpiService = require("./glpiService");
const { getConfig } = require("../config/config");

/**
 * Busca vulnerabilidades críticas e altas no DefectDojo e abre tickets no GLPI.
 * @param {object} options - Opções para a automação.
 * @param {string[]} [options.severities] - Severidades a serem consideradas (ex: ["Critical", "High"]). Padrão: ["Critical", "High"].
 * @param {number} [options.glpiTicketTypeId] - ID do tipo de ticket no GLPI (ex: Incidente). Padrão: 1 (Incidente).
 * @param {number} [options.glpiUrgencyId] - ID da urgência no GLPI. Padrão: 4 (Alta) para Critical, 3 (Média) para High.
 * @param {number} [options.glpiDefaultEntityId] - ID da entidade padrão no GLPI se não puder ser determinada.
 * @param {boolean} [options.dryRun] - Se true, apenas simula a criação de tickets sem chamar a API do GLPI.
 * @returns {Promise<object>} - Resultado da operação com lista de tickets criados/simulados.
 */
async function createGlpiTicketsForFindings(options = {}) {
    const config = getConfig();
    const severitiesToTicket = options.severities || ["Critical", "High"];
    const defaultTicketType = options.glpiTicketTypeId || 1; // 1 geralmente é Incidente
    const defaultEntityId = options.glpiDefaultEntityId || 0; // Entidade Raiz ou Padrão
    const dryRun = options.dryRun || false;

    console.log(`[Automation Service] Iniciando busca por vulnerabilidades (${severitiesToTicket.join(", ")}) para criação de tickets GLPI...`);

    let createdTickets = [];
    let failedFindings = [];

    try {
        // Busca inicial - pode precisar de paginação em ambientes reais
        const findingsData = await defectDojoAPI.getVulnerabilidades({
            severity__in: severitiesToTicket.join(","),
            active: true,
            is_mitigated: false,
            risk_accepted: false,
            limit: 500 // Limite para evitar sobrecarga inicial, idealmente paginar
            // TODO: Adicionar filtro para não buscar findings que JÁ tenham um ticket GLPI associado (precisa de campo customizado ou tag?)
        });

        const findings = findingsData.results || [];
        console.log(`[Automation Service] ${findings.length} vulnerabilidades encontradas para possível criação de ticket.`);

        if (findings.length === 0) {
            return { success: true, message: "Nenhuma nova vulnerabilidade encontrada para criar tickets.", created: [], failed: [] };
        }

        // Iniciar sessão GLPI (se não estiver em dry run e não demo)
        if (!dryRun && !config.demoMode) {
            const sessionOk = await glpiService.initGlpiSession();
            if (!sessionOk) {
                throw new Error("Falha ao iniciar sessão GLPI necessária para criar tickets.");
            }
        }

        for (const finding of findings) {
            try {
                // Determinar urgência com base na severidade
                let urgency;
                if (finding.severity === "Critical") {
                    urgency = options.glpiUrgencyIdCritical || 4; // 4 = Muito Alta ou 5 = Crítica?
                } else if (finding.severity === "High") {
                    urgency = options.glpiUrgencyIdHigh || 3; // 3 = Alta ou 4 = Muito Alta?
                } else {
                    urgency = options.glpiUrgencyIdDefault || 2; // 2 = Média
                }

                // Montar dados do ticket
                const ticketTitle = `Vulnerabilidade: ${finding.title} (ID DefectDojo: ${finding.id})`;
                const ticketContent = `**Vulnerabilidade Detectada**\n\n` +
                                    `**ID DefectDojo:** ${finding.id}\n` +
                                    `**Título:** ${finding.title}\n` +
                                    `**Severidade:** ${finding.severity}\n` +
                                    `**Produto:** ${finding.test?.engagement?.product?.name || "N/A"}\n` +
                                    `**Componente:** ${finding.component_name || "N/A"} ${finding.component_version || ""}\n` +
                                    `**Data Detecção:** ${new Date(finding.date).toLocaleDateString("pt-BR")}\n` +
                                    `**Descrição:**\n${finding.description}\n\n` +
                                    `**Mitigação:**\n${finding.mitigation}\n\n` +
                                    `**Impacto:**\n${finding.impact}\n\n` +
                                    `**Referências:**\n${finding.references || "N/A"}\n\n` +
                                    `**Link DefectDojo:** ${config.defectDojo?.url}/finding/${finding.id}`; // Ajustar URL base

                const ticketData = {
                    name: ticketTitle,
                    content: ticketContent,
                    itilcategories_id: 0, // Categoria Padrão ou buscar dinamicamente?
                    type: defaultTicketType,
                    urgency: urgency,
                    impact: urgency, // Mapear impacto = urgência por padrão?
                    entities_id: defaultEntityId, // Usar entidade padrão
                    // Adicionar mais campos conforme necessário (requerente, grupo, etc.)
                };

                console.log(`[Automation Service] Preparando para criar ticket para Finding ID ${finding.id}...`);

                let result;
                if (dryRun) {
                    console.log(`[Automation Service - Dry Run] Simulando criação de ticket:`, ticketData);
                    result = { success: true, id: `simulated-${finding.id}`, message: "Ticket simulado com sucesso." };
                } else {
                    result = await glpiService.createTicket(ticketData);
                }

                if (result.success) {
                    console.log(`[Automation Service] Ticket GLPI ${result.id} criado/simulado para Finding ID ${finding.id}.`);
                    createdTickets.push({ findingId: finding.id, ticketId: result.id, message: result.message });
                    // TODO: Atualizar o finding no DefectDojo com o ID do ticket GLPI (usar campo customizado ou tag?)
                    // await defectDojoAPI.atualizarVulnerabilidade(finding.id, { tags: [...(finding.tags || []), `glpi_ticket:${result.id}`] });
                } else {
                    console.error(`[Automation Service] Falha ao criar ticket GLPI para Finding ID ${finding.id}:`, result.message);
                    failedFindings.push({ findingId: finding.id, error: result.message, details: result.details });
                }

            } catch (ticketError) {
                console.error(`[Automation Service] Erro no processamento do Finding ID ${finding.id}:`, ticketError);
                failedFindings.push({ findingId: finding.id, error: ticketError.message });
            }
        }

        // Encerrar sessão GLPI (se não estiver em dry run e não demo)
        if (!dryRun && !config.demoMode) {
            await glpiService.killGlpiSession();
        }

        console.log(`[Automation Service] Processo de criação de tickets concluído. Criados/Simulados: ${createdTickets.length}, Falhas: ${failedFindings.length}`);
        return { success: true, message: `Processo concluído. ${createdTickets.length} tickets criados/simulados, ${failedFindings.length} falhas.`, created: createdTickets, failed: failedFindings };

    } catch (error) {
        console.error("[Automation Service] Erro geral ao criar tickets GLPI:", error);
        // Tentar encerrar a sessão GLPI em caso de erro
        if (!dryRun && !config.demoMode) {
            await glpiService.killGlpiSession();
        }
        return { success: false, message: `Erro ao executar automação de tickets: ${error.message}`, created: createdTickets, failed: failedFindings };
    }
}

// TODO: Adicionar funções para orquestrar scans (Trivy, OpenVAS) e importação
// async function runTrivyScanAndImport(imageName, engagementId, scanType = "Trivy Scan") { ... }
// async function runOpenVASScanAndImport(target, engagementId, scanType = "OpenVAS CSV") { ... }

// TODO: Adicionar função para acionar Ansible baseado em findings
// async function triggerAnsible Remediation(findingId) { ... }

module.exports = {
    createGlpiTicketsForFindings
    // Exportar outras funções de automação aqui
};
