const defectDojoAPI = require("../config/defectdojo");

/**
 * Obtém a lista de vulnerabilidades com filtros
 */
async function getVulnerabilidades(req, res) {
    try {
        // Obter parâmetros de filtro da query
        const {
            severity,
            status,
            product,
            title,
            cve,
            date_start,
            date_end,
            limit = 25,
            offset = 0,
            ordering = "-date"
        } = req.query;

        // Construir objeto de filtros para a API
        const filtros = {
            limit,
            offset,
            ordering
        };

        // Adicionar filtros condicionalmente
        if (severity) filtros.severity = severity;
        if (status) {
            // Mapear status da UI para os valores da API
            switch (status) {
                case "active":
                    filtros.active = "true";
                    break;
                case "closed": // Mapeia para inativo E mitigado (ou apenas inativo, dependendo da semântica desejada)
                    filtros.active = "false";
                    // filtros.is_mitigated = "true"; // Adicionar se "closed" sempre significa mitigado
                    break;
                case "mitigated":
                    filtros.is_mitigated = "true";
                    filtros.active = "false"; // Mitigado implica inativo
                    break;
                case "accepted":
                    filtros.risk_accepted = "true";
                    filtros.active = "false"; // Risco aceito implica inativo
                    break;
                 case "verified": // Apenas verificado (geralmente implica ativo)
                     filtros.verified = "true";
                     filtros.active = "true";
                     break;
                 case "false_positive":
                     filtros.false_p = "true";
                     filtros.active = "false"; // FP implica inativo
                     break;
                 case "out_of_scope":
                     filtros.out_of_scope = "true";
                     filtros.active = "false"; // Fora de escopo implica inativo
                     break;
            }
        }
        if (product) filtros.test__engagement__product = product;
        if (title) filtros.title__icontains = title;
        if (cve) filtros.cve__icontains = cve;
        if (date_start) filtros.date__gte = date_start;
        if (date_end) filtros.date__lte = date_end;

        console.log("Buscando vulnerabilidades com filtros:", filtros);

        // Buscar vulnerabilidades com os filtros aplicados
        const vulnerabilidadesData = await defectDojoAPI.getVulnerabilidades(filtros);

        // Buscar produtos para o filtro
        const produtosData = await defectDojoAPI.getProducts({ limit: 100 });

        // Renderizar a página com os resultados
        res.render("vulnerabilidades", {
            title: "Vulnerabilidades - Central de Segurança",
            activePage: "vulnerabilidades",
            user: req.user,
            vulnerabilidades: vulnerabilidadesData.results || [],
            total: vulnerabilidadesData.count || 0,
            produtos: produtosData.results || [],
            filtros: {
                ...req.query, // Passar todos os query params originais para preencher o form
                limit: limit,
                offset: offset,
                ordering: ordering
            },
            erro: null
        });
    } catch (error) {
        console.error("Erro ao buscar vulnerabilidades:", error);
        res.render("vulnerabilidades", {
            title: "Vulnerabilidades - Central de Segurança",
            activePage: "vulnerabilidades",
            user: req.user,
            vulnerabilidades: [],
            total: 0,
            produtos: [],
            filtros: {
                limit: 25,
                offset: 0,
                ordering: "-date",
                ...req.query
            },
            erro: `Erro ao buscar vulnerabilidades: ${error.message}`
        });
    }
}

/**
 * Obtém vulnerabilidades agrupadas por host
 */
async function getVulnerabilidadesPorHost(req, res) {
    // Implementação existente - Assumindo que está correta ou fora do escopo do erro atual
    try {
        console.log("Buscando vulnerabilidades agrupadas por host...");
        // A API do DefectDojo não tem um endpoint direto para agrupar por host.
        // Isso geralmente é feito buscando todos os findings e processando/agrupando no backend.
        // Esta função provavelmente precisa ser implementada ou ajustada.
        // Por ora, retornaremos uma view vazia ou com dados mockados se necessário.
        // const data = await defectDojoAPI.getVulnerabilidades({limit: 1000}); // Exemplo: buscar muitos e agrupar
        // const groupedData = {}; // Lógica de agrupamento aqui

        res.render("vulnerabilidades-por-host", {
            title: "Vulnerabilidades por Host - Central de Segurança",
            activePage: "vulnerabilidades-por-host",
            user: req.user,
            vulnerabilidadesPorHost: {}, // Enviar dados agrupados aqui
            erro: "Funcionalidade de agrupar por host pendente de implementação completa."
        });
    } catch (error) {
        console.error("Erro ao buscar vulnerabilidades por host:", error);
        res.status(500).render("error", {
            title: "Erro - Central de Segurança",
            message: "Erro ao buscar vulnerabilidades por host",
            error: error,
            user: req.user,
            activePage: "vulnerabilidades-por-host"
        });
    }
}


/**
 * Obtém vulnerabilidades agrupadas por endpoint
 */
async function getVulnerabilidadesPorEndpoint(req, res) {
    // Implementação existente - Assumindo que está correta ou fora do escopo do erro atual
     try {
        console.log("Buscando vulnerabilidades agrupadas por endpoint...");
        // Similar ao 'por host', a API não agrupa diretamente. Requer processamento.
        // const data = await defectDojoAPI.getVulnerabilidades({limit: 1000, prefetch: 'endpoints'});
        // const groupedData = {}; // Lógica de agrupamento por endpoint aqui

        res.render("vulnerabilidades-por-endpoint", {
            title: "Vulnerabilidades por Endpoint - Central de Segurança",
            activePage: "vulnerabilidades-por-endpoint",
            user: req.user,
            vulnerabilidadesPorEndpoint: {}, // Enviar dados agrupados aqui
            erro: "Funcionalidade de agrupar por endpoint pendente de implementação completa."
        });
    } catch (error) {
        console.error("Erro ao buscar vulnerabilidades por endpoint:", error);
        res.status(500).render("error", {
            title: "Erro - Central de Segurança",
            message: "Erro ao buscar vulnerabilidades por endpoint",
            error: error,
            user: req.user,
            activePage: "vulnerabilidades-por-endpoint"
        });
    }
}

/**
 * Exibe o formulário para criar nova vulnerabilidade
 */
async function getNovaVulnerabilidade(req, res) {
    try {
        // Buscar produtos e tipos de teste para o formulário
        const [produtosData, testTypesData] = await Promise.all([
            defectDojoAPI.getProducts({ limit: 100 }),
            defectDojoAPI.getTestTypes({ limit: 100 }) // Supondo que exista essa função
        ]);

        res.render("vulnerabilidade-nova", {
            title: "Nova Vulnerabilidade - Central de Segurança",
            activePage: "vulnerabilidades",
            user: req.user,
            produtos: produtosData.results || [],
            testTypes: testTypesData.results || [], // Passar tipos de teste para a view
            erro: null,
            dados: {} // Objeto vazio para dados iniciais do formulário
        });
    } catch (error) {
        console.error("Erro ao carregar formulário de nova vulnerabilidade:", error);
        res.status(500).render("error", {
            title: "Erro - Central de Segurança",
            message: "Erro ao carregar formulário de nova vulnerabilidade",
            error: error,
            user: req.user,
            activePage: "vulnerabilidades"
        });
    }
}

/**
 * Processa o formulário para criar nova vulnerabilidade
 */
async function postNovaVulnerabilidade(req, res) {
    try {
        const dados = req.body;

        console.log("Criando nova vulnerabilidade manual com dados:", dados);

        // Validação básica (pode ser mais robusta)
        if (!dados.title || !dados.severity || !dados.description || !dados.test) {
            throw new Error("Campos obrigatórios (Título, Severidade, Descrição, Teste) não preenchidos.");
        }

        // Preparar dados para a API (ajustar nomes de campo se necessário)
        const dadosApi = {
            ...dados,
            // DefectDojo pode esperar 'found_by' como um array de IDs de Test Types
            // found_by: [parseInt(dados.test_type_id)] // Exemplo, ajustar conforme API
            // 'test' deve ser o ID do teste onde o finding foi encontrado
        };

        // Criar vulnerabilidade (finding)
        const novaVulnerabilidade = await defectDojoAPI.criarFinding(dadosApi); // Usar a função correta da API wrapper

        console.log("Nova vulnerabilidade criada com ID:", novaVulnerabilidade.id);
        // Redirecionar para a página de detalhes
        res.redirect(`/vulnerabilidades/${novaVulnerabilidade.id}?criada=true`);
    } catch (error) {
        console.error("Erro ao criar vulnerabilidade:", error.response ? JSON.stringify(error.response.data) : error.message);

        // Buscar dados para repopular o formulário em caso de erro
        const [produtosData, testTypesData] = await Promise.all([
            defectDojoAPI.getProducts({ limit: 100 }),
            defectDojoAPI.getTestTypes({ limit: 100 })
        ]).catch(err => { console.error("Erro ao buscar dados para formulário pós-erro:", err); return [[], []]; }); // Evitar erro fatal aqui

        res.render("vulnerabilidade-nova", {
            title: "Nova Vulnerabilidade - Central de Segurança",
            activePage: "vulnerabilidades",
            user: req.user,
            produtos: produtosData.results || [],
            testTypes: testTypesData.results || [],
            dados: req.body, // Repopular formulário com dados submetidos
            erro: `Erro ao criar vulnerabilidade: ${error.response ? JSON.stringify(error.response.data) : error.message}`
        });
    }
}

/**
 * Obtém detalhes de uma vulnerabilidade específica
 */
async function getVulnerabilidade(req, res) {
    const id = req.params.id;
    try {
        // Rotas especiais (se aplicável)
        if (id === "por-host" || id === "por-endpoint") {
            // Redirecionar para as páginas de visualização direta se existirem
             const directPath = id === "por-host" ? "/vulnerabilidades/direct/por-host" : "/vulnerabilidades/direct/por-endpoint";
             console.log(`Redirecionando rota especial '${id}' para ${directPath}`);
             return res.redirect(directPath);
        }

        console.log(`Buscando detalhes da vulnerabilidade ID ${id}`);

        // Buscar vulnerabilidade pelo ID com prefetch otimizado
        const vulnerabilidade = await defectDojoAPI.getVulnerabilidade(id, {
            // Incluir prefetch para campos frequentemente usados na view de detalhes
            prefetch: "test,test__engagement,test__engagement__product,test__test_type,reporter,endpoints,endpoints__host,endpoint_status,endpoint_status__endpoint,found_by,notes,files,duplicate_finding,mitigated_by,last_reviewed_by,reviewers,tags"
        });

        // Buscar notas associadas à vulnerabilidade
        const notasData = await defectDojoAPI.getNotas({ finding: id, limit: 100, ordering: '-date' }); // Ordenar por data desc
        const notas = notasData.results || [];

        // Buscar arquivos associados (se a API wrapper tiver)
        // const arquivosData = await defectDojoAPI.getArquivosFinding(id, { limit: 100 });
        // const arquivos = arquivosData.results || [];

        // Verificar mensagens de status da query string
        const mensagemSucessoNota = req.query.notaAdicionada === "true" ? "Nota adicionada com sucesso!" : null;
        const mensagemSucessoUpload = req.query.uploadSucesso === "true" ? "Arquivo enviado com sucesso!" : null;
        const mensagemSucessoUpdate = req.query.updateSuccess === "true" ? "Vulnerabilidade atualizada com sucesso!" : null;
        const mensagemErroUpdate = req.query.updateError ? decodeURIComponent(req.query.updateError) : null;
        const mensagemErroUpload = req.query.uploadError ? decodeURIComponent(req.query.uploadError) : null;
        const mensagemErroNota = req.query.notaError ? decodeURIComponent(req.query.notaError) : null;

        // Determinar se a view deve ser editável (ex: vulnerabilidade-detalhes-editavel.ejs)
        // Pode depender do status da vulnerabilidade ou permissões do usuário
        const viewName = "vulnerabilidade-detalhes"; // Ou "vulnerabilidade-detalhes-editavel"

        res.render(viewName, {
            title: `Vulnerabilidade: ${vulnerabilidade.title} - Central de Segurança`,
            activePage: "vulnerabilidades",
            user: req.user,
            vulnerabilidade: vulnerabilidade,
            notas: notas,
            // arquivos: arquivos, // Passar arquivos se buscados
            erro: mensagemErroUpdate || mensagemErroUpload || mensagemErroNota, // Exibir o primeiro erro encontrado
            sucesso: mensagemSucessoUpdate || mensagemSucessoNota || mensagemSucessoUpload, // Exibir a primeira mensagem de sucesso
            // Passar mensagens individuais também, se a view precisar delas separadamente
            mensagemSucessoNota: mensagemSucessoNota,
            mensagemSucessoUpload: mensagemSucessoUpload,
            mensagemErroUpdate: mensagemErroUpdate,
            mensagemErroUpload: mensagemErroUpload,
            mensagemErroNota: mensagemErroNota
        });
    } catch (error) {
        console.error(`Erro ao buscar detalhes da vulnerabilidade ID ${id}:`, error.response ? JSON.stringify(error.response.data) : error.message);
        if (error.response && error.response.status === 404) {
             res.status(404).render("error", {
                 title: "Vulnerabilidade Não Encontrada - Central de Segurança",
                 message: `A vulnerabilidade com ID ${id} não foi encontrada. Verifique o ID ou se você tem permissão para acessá-la.`,
                 error: null,
                 user: req.user,
                 activePage: "vulnerabilidades"
             });
        } else {
            res.status(500).render("error", {
                title: "Erro - Central de Segurança",
                message: "Erro ao buscar detalhes da vulnerabilidade.",
                error: error,
                user: req.user,
                activePage: "vulnerabilidades"
            });
        }
    }
}


/**
 * Atualiza uma vulnerabilidade (PATCH request)
 */
async function updateVulnerabilidade(req, res) {
    const id = req.params.id;
    let notaAdicionada = false;
    let notaError = null;
    let updateError = null;
    let updateSuccess = false;

    try {
        if (isNaN(parseInt(id))) {
             return res.status(400).redirect(`/vulnerabilidades?updateError=${encodeURIComponent("ID de vulnerabilidade inválido.")}`);
        }

        const dados = req.body;
        console.log(`Recebido pedido para atualizar vulnerabilidade ID ${id} com dados:`, JSON.stringify(dados));

        // 1. Separar Nota
        const notaTexto = dados.nota ? dados.nota.trim() : null;
        const notaPrivada = dados.private_note === 'on' || dados.private_note === 'true' || dados.private_note === true;
        delete dados.nota;
        delete dados.private_note;

        // 2. Preparar Dados do Finding para API
        const dadosParaApi = {};
        const booleanFields = ['active', 'verified', 'false_p', 'out_of_scope', 'risk_accepted', 'is_mitigated'];
        const camposValidosFinding = [
            'title', 'date', 'cwe', 'cve', 'cvssv3', 'severity', 'description', 'mitigation',
            'impact', 'steps_to_reproduce', 'severity_justification', 'references', ...booleanFields,
            'component_name', 'component_version', 'static_finding', 'dynamic_finding', 'unique_id_from_tool',
            'vuln_id_from_tool', 'sast_source_object', 'sast_sink_object', 'sast_source_line',
            'sast_source_file_path', 'nb_occurences', 'publish_date', 'service', 'planned_remediation_date',
            'planned_remediation_version', 'effort_for_fixing', /* 'review_requested_by', 'defect_review_requested_by', */
            /* 'sonarqube_issue', */ 'endpoints', /* 'endpoint_status', */ /* 'reviewers', */ /* 'notes', */ /* 'files', */ /* 'test', */
            /* 'found_by', */ /* 'duplicate_finding', */ 'tags'
            // Comentados campos que são relacionamentos ou gerenciados de outra forma
        ];

        // Processar e normalizar campos recebidos
        for (const key of camposValidosFinding) {
            if (key in dados) {
                let value = dados[key];
                // Normalizar booleanos (checkbox 'on' ou strings 'true'/'false')
                if (booleanFields.includes(key)) {
                    value = (value === 'on' || value === 'true' || value === true);
                } else if (key === 'cwe' && typeof value === 'string' && value.trim() !== '') {
                    // Garantir que CWE seja número se necessário pela API
                    const cweNum = parseInt(value.trim());
                    if (!isNaN(cweNum)) {
                        value = cweNum;
                    } else {
                        // Se não for número válido, talvez enviar como null ou omitir?
                        console.warn(`Valor de CWE inválido recebido: ${dados[key]}. Omitindo.`);
                        continue; // Pular este campo
                    }
                } else if (value === null || value === undefined || value === '') {
                    // Não enviar campos vazios ou nulos no PATCH, a menos que a API os espere explicitamente para limpar um valor.
                    // DefectDojo geralmente ignora null/undefined no PATCH.
                    // String vazia pode ser interpretada como limpar o campo.
                    // Se o campo for obrigatório, a API pode rejeitar string vazia.
                    // Por segurança, vamos omitir strings vazias, exceto talvez para descrição/etc.
                    if (typeof value === 'string' && value.trim() === '' && key !== 'description' /* etc */) {
                         console.log(`Omitindo campo '${key}' com valor vazio.`);
                         continue;
                    }
                }
                dadosParaApi[key] = value;
            }
        }
         // Tratar checkboxes desmarcados (não vêm no req.body)
         booleanFields.forEach(field => {
             if (!(field in dados) && (field in dadosParaApi)) {
                 // Se o campo estava no form mas não veio (desmarcado), e é booleano
                 // A normalização acima já deve ter tratado isso se usamos 'key in dados' antes.
                 // Mas para garantir, se o campo existe no modelo mas não veio, setar como false.
                 // CUIDADO: Isso pode sobrescrever valores existentes se o campo não estava no form.
                 // É melhor garantir que o form envie 'false' explicitamente ou que a lógica aqui
                 // só considere campos que REALMENTE estavam no form. A lógica atual com 'key in dados' é melhor.
             } else if (!(field in dados) && !(field in dadosParaApi)) {
                 // Se o campo booleano nem estava no form (e.g., não editável), não faz nada.
             }
         });


        console.log("Dados normalizados (antes das regras de conflito):", JSON.stringify(dadosParaApi));

        // 3. Aplicar Regras de Conflito do DefectDojo
        if (dadosParaApi.risk_accepted === true) {
            console.log("Regra: Risco Aceito -> Inativo, Não Verificado, Não FP, Não Mitigado, Não Fora de Escopo");
            dadosParaApi.active = false;
            dadosParaApi.verified = false;
            dadosParaApi.false_p = false;
            dadosParaApi.is_mitigated = false;
            dadosParaApi.out_of_scope = false;
        } else if (dadosParaApi.false_p === true) {
            console.log("Regra: Falso Positivo -> Inativo, Não Verificado, Não Mitigado, Não Risco Aceito, Não Fora de Escopo");
            dadosParaApi.active = false;
            dadosParaApi.verified = false;
            dadosParaApi.is_mitigated = false;
            dadosParaApi.risk_accepted = false;
            dadosParaApi.out_of_scope = false;
        } else if (dadosParaApi.out_of_scope === true) {
            console.log("Regra: Fora de Escopo -> Inativo, Não Verificado, Não Mitigado, Não Risco Aceito, Não FP");
            dadosParaApi.active = false;
            dadosParaApi.verified = false;
            dadosParaApi.is_mitigated = false;
            dadosParaApi.risk_accepted = false;
            dadosParaApi.false_p = false;
        } else if (dadosParaApi.is_mitigated === true) {
            console.log("Regra: Mitigado -> Inativo, Não Risco Aceito, Não FP, Não Fora de Escopo");
            dadosParaApi.active = false;
            // Mitigado PODE ser verificado, não mexer em 'verified'
            dadosParaApi.risk_accepted = false;
            dadosParaApi.false_p = false;
            dadosParaApi.out_of_scope = false;
        } else {
            // Nenhuma das condições de inativação acima é verdadeira.
            // O finding é ativo ou inativo baseado no campo 'active'.
            if (dadosParaApi.verified === true && dadosParaApi.active === false) {
                console.log("Regra: Verificado, mas marcado Inativo -> Forçar Ativo (Verificado implica Ativo)");
                dadosParaApi.active = true;
            } else if (dadosParaApi.active === false && dadosParaApi.verified === true) {
                 // Se marcado como inativo manualmente, mas ainda verificado (estado inconsistente)
                 console.log("Regra: Marcado Inativo, mas ainda Verificado -> Forçar Não Verificado");
                 dadosParaApi.verified = false;
            }
        }

        console.log("Dados finais para API (após regras de conflito):", JSON.stringify(dadosParaApi));

        // 4. Atualizar Finding (se houver dados)
        if (Object.keys(dadosParaApi).length > 0) {
            console.log(`Enviando PATCH para findings/${id} com dados: ${JSON.stringify(dadosParaApi)}`);
            await defectDojoAPI.atualizarVulnerabilidade(id, dadosParaApi);
            console.log(`Vulnerabilidade ID ${id} atualizada com sucesso.`);
            updateSuccess = true;
        } else {
            console.log(`Nenhum dado de vulnerabilidade válido para atualizar para ID ${id}.`);
        }

        // 5. Adicionar Nota (se fornecida)
        if (notaTexto) {
            try {
                console.log(`Adicionando nota para vulnerabilidade ID ${id}: Privada=${notaPrivada}`);
                await defectDojoAPI.adicionarNota(id, { entry: notaTexto, private: notaPrivada });
                notaAdicionada = true;
                console.log(`Nota adicionada com sucesso para vulnerabilidade ID ${id}.`);
            } catch (errNota) {
                console.error(`Erro ao adicionar nota para ID ${id}:`, errNota.response ? JSON.stringify(errNota.response.data) : errNota.message);
                notaError = `Erro ao adicionar nota: ${errNota.response ? JSON.stringify(errNota.response.data) : errNota.message}`;
                // Continuar mesmo se a nota falhar, mas registrar o erro.
            }
        }

        // 6. Redirecionar com Status
        let redirectUrl = `/vulnerabilidades/${id}?`;
        const params = [];
        if (updateSuccess) params.push("updateSuccess=true");
        if (notaAdicionada) params.push("notaAdicionada=true");
        if (updateError) params.push(`updateError=${encodeURIComponent(updateError)}`);
        if (notaError) params.push(`notaError=${encodeURIComponent(notaError)}`);

        redirectUrl += params.join('&');
        console.log(`Redirecionando para: ${redirectUrl}`);
        res.redirect(redirectUrl);

    } catch (error) {
        console.error(`Erro GERAL ao atualizar vulnerabilidade ID ${id}:`, error.response ? JSON.stringify(error.response.data) : error.message);
        updateError = `Erro ao atualizar: ${error.response ? JSON.stringify(error.response.data) : error.message}`;

        // Tentar redirecionar de volta para a página de detalhes com a mensagem de erro
        const redirectUrlComErro = `/vulnerabilidades/${id}?updateError=${encodeURIComponent(updateError)}`;
         if (notaError) redirectUrlComErro += `&notaError=${encodeURIComponent(notaError)}`; // Incluir erro da nota se houver
        console.log(`Erro detectado. Redirecionando para: ${redirectUrlComErro}`);
        // Garantir que a resposta não foi enviada antes
        if (!res.headersSent) {
             res.redirect(redirectUrlComErro);
        } else {
             console.error("Cabeçalhos já enviados, não foi possível redirecionar com erro.");
        }
    }
}


/**
 * Fecha uma vulnerabilidade (Marca como Inativa e Mitigada)
 * NOTA: DefectDojo não tem um endpoint 'fechar'. Usamos PATCH para setar status.
 */
async function fecharVulnerabilidade(req, res) {
    const id = req.params.id;
    try {
        console.log(`Fechando (mitigando e inativando) vulnerabilidade ID ${id}`);

        // Usar a função de atualização com os status corretos para 'fechado/mitigado'
        await defectDojoAPI.atualizarVulnerabilidade(id, {
            active: false,
            is_mitigated: true,
            verified: false, // Mitigado geralmente invalida verificação anterior
            risk_accepted: false,
            false_p: false,
            out_of_scope: false
        });

        console.log(`Vulnerabilidade ID ${id} marcada como mitigada e inativa.`);
        res.redirect(`/vulnerabilidades/${id}?updateSuccess=true&statusAtualizado=fechada`);
    } catch (error) {
        console.error(`Erro ao fechar vulnerabilidade ID ${id}:`, error.response ? JSON.stringify(error.response.data) : error.message);
        const updateError = `Erro ao fechar: ${error.response ? JSON.stringify(error.response.data) : error.message}`;
        res.redirect(`/vulnerabilidades/${id}?updateError=${encodeURIComponent(updateError)}`);
    }
}


/**
 * Reseta a duplicação de uma vulnerabilidade
 * NOTA: DefectDojo faz isso via PATCH no campo 'duplicate_finding'.
 */
async function resetarDuplicacao(req, res) {
     const id = req.params.id;
    try {
        console.log(`Resetando duplicação da vulnerabilidade ID ${id}`);

        // Para resetar, enviamos PATCH com 'duplicate_finding' = null
        await defectDojoAPI.atualizarVulnerabilidade(id, {
            duplicate_finding: null
        });

        console.log(`Duplicação resetada para vulnerabilidade ID ${id}.`);
        res.redirect(`/vulnerabilidades/${id}?updateSuccess=true&duplicacaoResetada=true`);
    } catch (error) {
        console.error(`Erro ao resetar duplicação da vulnerabilidade ID ${id}:`, error.response ? JSON.stringify(error.response.data) : error.message);
         const updateError = `Erro ao resetar duplicação: ${error.response ? JSON.stringify(error.response.data) : error.message}`;
        res.redirect(`/vulnerabilidades/${id}?updateError=${encodeURIComponent(updateError)}`);
    }
}

/**
 * Faz upload de um arquivo para uma vulnerabilidade
 */
async function uploadArquivoVulnerabilidade(req, res) {
    const id = req.params.id;
    let filePath = null; // Definir fora do try para acesso no catch/finally

    try {
        if (isNaN(parseInt(id))) {
             return res.redirect(`/vulnerabilidades?uploadError=${encodeURIComponent("ID de vulnerabilidade inválido.")}`);
        }

        if (!req.files || Object.keys(req.files).length === 0 || !req.files.arquivo) {
             console.log(`Upload falhou para ID ${id}: Nenhum arquivo enviado.`);
            return res.redirect(`/vulnerabilidades/${id}?uploadError=${encodeURIComponent("Nenhum arquivo fornecido")}`);
        }

        const arquivo = req.files.arquivo;
        // Usar um diretório temporário seguro
        const tempDir = '/tmp/central-seguranca-uploads';
        // Garantir que o diretório exista (síncrono para simplicidade aqui, ou usar async/await)
        const fs = require('fs');
        if (!fs.existsSync(tempDir)){
            fs.mkdirSync(tempDir, { recursive: true });
        }
        filePath = `${tempDir}/${Date.now()}-${arquivo.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`; // Sanitizar nome

        // Salvar arquivo temporariamente
        await arquivo.mv(filePath);
        console.log(`Arquivo ${arquivo.name} salvo temporariamente em ${filePath} para upload na vulnerabilidade ID ${id}.`);

        // Fazer upload do arquivo para DefectDojo
        await defectDojoAPI.uploadArquivoVulnerabilidade(id, filePath, arquivo.name);
        console.log(`Arquivo ${arquivo.name} enviado com sucesso para vulnerabilidade ID ${id}.`);

        // Limpar arquivo temporário após sucesso
        try {
            await fs.promises.unlink(filePath);
            console.log(`Arquivo temporário ${filePath} removido após sucesso.`);
            filePath = null; // Marcar como removido
        } catch (unlinkError) {
            console.error(`Erro ao remover arquivo temporário ${filePath} após sucesso:`, unlinkError);
        }

        // Redirecionar para a página de detalhes com mensagem de sucesso
        res.redirect(`/vulnerabilidades/${id}?uploadSucesso=true`);

    } catch (error) {
        console.error(`Erro ao fazer upload de arquivo para vulnerabilidade ID ${id}:`, error.response ? JSON.stringify(error.response.data) : error.message);
        const uploadError = `Erro ao fazer upload: ${error.response ? JSON.stringify(error.response.data) : error.message}`;

        // Limpar arquivo temporário mesmo em caso de erro
        if (filePath) {
            try {
                await require('fs').promises.unlink(filePath);
                console.log(`Arquivo temporário ${filePath} removido após erro.`);
            } catch (unlinkError) {
                console.error(`Erro ao remover arquivo temporário ${filePath} após erro:`, unlinkError);
            }
        }

        // Redirecionar de volta com mensagem de erro
         if (!res.headersSent) {
            res.redirect(`/vulnerabilidades/${id}?uploadError=${encodeURIComponent(uploadError)}`);
         } else {
             console.error("Cabeçalhos já enviados, não foi possível redirecionar com erro de upload.");
         }
    }
}


module.exports = {
    getVulnerabilidades,
    getVulnerabilidadesPorHost,
    getVulnerabilidadesPorEndpoint,
    getNovaVulnerabilidade,
    postNovaVulnerabilidade,
    getVulnerabilidade,
    updateVulnerabilidade,
    fecharVulnerabilidade,
    resetarDuplicacao,
    uploadArquivoVulnerabilidade
};


/**
 * Atualiza uma nota específica (PUT/PATCH request)
 */
async function updateNota(req, res) {
    const vulnId = req.params.vulnId;
    const noteId = req.params.noteId;
    const { entry, private } = req.body;
    const userId = req.user.id; // Assumindo que req.user contém o ID do usuário logado

    console.log(`[Controller] Recebido pedido para atualizar nota ID ${noteId} da vulnerabilidade ID ${vulnId}`);

    try {
        // 1. Buscar detalhes da nota para verificar o autor
        const notaOriginal = await defectDojoAPI.getNotaDetalhes(noteId);
        
        // 2. Verificar permissão (autor da nota ou admin - adaptar lógica de admin se necessário)
        // if (notaOriginal.author?.id !== userId && !req.user.isAdmin) { // Exemplo de verificação de admin
        if (notaOriginal.author?.id !== userId) { // Simplificado: apenas autor pode editar
            console.warn(`[Controller] Usuário ${userId} tentou editar nota ${noteId} sem permissão (Autor: ${notaOriginal.author?.id})`);
            req.flash("error", "Você não tem permissão para editar esta nota.");
            return res.redirect(`/vulnerabilidades/${vulnId}`);
        }

        // 3. Preparar dados para a API
        const dadosParaApi = {
            entry: entry,
            private: private === 'on' || private === 'true' || private === true // Normalizar valor do checkbox
        };

        console.log(`[Controller] Enviando atualização para nota ID ${noteId} com dados:`, JSON.stringify(dadosParaApi));

        // 4. Chamar a API para atualizar a nota
        await defectDojoAPI.updateNota(noteId, dadosParaApi);

        console.log(`[Controller] Nota ID ${noteId} atualizada com sucesso.`);
        req.flash("success", "Nota atualizada com sucesso!"); // Usar flash messages
        res.redirect(`/vulnerabilidades/${vulnId}?notaEditada=true`);

    } catch (error) {
        console.error(`[Controller] Erro ao atualizar nota ID ${noteId}:`, error.response ? JSON.stringify(error.response.data) : error.message);
        req.flash("error", `Erro ao atualizar nota: ${error.message}`); // Usar flash messages
        res.redirect(`/vulnerabilidades/${vulnId}?notaErroEdicao=${encodeURIComponent(error.message)}`);
    }
}

module.exports = {
    getVulnerabilidades,
    getVulnerabilidadesPorHost,
    getVulnerabilidadesPorEndpoint,
    getNovaVulnerabilidade,
    postNovaVulnerabilidade,
    getVulnerabilidade,
    updateVulnerabilidade,
    uploadArquivoVulnerabilidade,
    updateNota // Exportar a nova função
};

