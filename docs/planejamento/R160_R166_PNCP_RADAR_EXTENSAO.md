# Plano consolidado R160–R166 — Busca de licitações e Lunaris Licita Extension

- **Estado:** `ARQUITETURA_APROVADA_COM_AJUSTES_RATIFICADOS_PELO_GESTOR` (mandato consolidado de 27/11/2026).
- **Origem:** plano do executor de 27/11/2026 ("Plano — Extensão e Busca de Licitações"), revisado pelo supervisor técnico e ratificado pelo gestor. Este arquivo é a versão de referência no repositório; não reabrir as decisões abaixo.
- **Pré-condição de publicação da R162:** continuidade operacional do legado (R159C, L4/L5) publicada e homologada pela operadora.
- **Fora do escopo:** Gabi, Gemini, ranking ou sinônimos por IA, lances, envio de proposta e qualquer ação automática no portal em nome da operadora. Arquitetura determinística.

## 1. Decisões de produto ratificadas (não reapresentar)

1. **Portais:** PNCP (primeira integração comprovada) e Compras.gov.br (objetivo funcional expresso, com investigação própria de páginas e identificadores).
2. **Distribuição:** instalação manual em modo desenvolvedor, sem Chrome Web Store nesta fase.
3. **Itens:** importar **todos** os itens oficiais da contratação; a participação da empresa é escolhida separadamente, por item ou lote.
4. **Buscas salvas:** duas varreduras diárias configuráveis, com e-mail de oportunidades **separado** do resumo financeiro.

## 2. Arquitetura-alvo

Busca interna e extensão são duas portas de entrada para um único núcleo PNCP no Worker, que usa os serviços oficiais do app (F2/F4/F8/F9) sobre D1, Google Drive e e-mail. A extensão não tem banco de negócio, não acessa D1, não guarda credenciais do Drive, não duplica regra comercial e não embarca IA. A plataforma funciona sem a extensão.

## 3. Reaproveitamento do Lunaris Órbita (repositório histórico `7fd0d58`)

| Componente | Estratégia |
|---|---|
| Normalização textual, termos, relevância determinística | Reaproveitar (`lib/radar/termos.ts`, `relevancia.ts`) |
| Descoberta textual PNCP, sessões, expansão | Adaptar (`descoberta-adaptativa.ts`, `pesquisa-textual.ts`, `sessao*.ts`, `expansao.ts`) |
| Ordenação e prazos | Reaproveitar ou adaptar (`ordenacao.ts`, `prazos.ts`) |
| Adaptador oficial PNCP e confirmação | Adaptar (`lib/integracoes/pncp/`, `pncp-busca/`) |
| Importação comercial | Reimplementar sobre F4 (`lib/processos/adicionar-contratacao-pncp.ts` como referência) |
| Deduplicação | Reaproveitar o conceito (ver §6) |
| PKCE | Adaptar (`lib/extensao/`, `app/api/extensao/`, `docs/extension/AUTH_EXTENSION.md`) |
| Descoberta e download de documentos | Adaptar ao Workers Runtime e integrar à F8 (`lib/processos/documentos-drive/`) |
| Ranking por IA | Não portar |
| Cliente Chromium | Desenvolver (classificação: `CLIENTE_CHROMIUM_HISTORICO_NAO_LOCALIZADO`; não gastar rodadas procurando) |

Sem transplantar Next.js, Supabase, Vercel ou filesystem Node.js.

## 4. Modelagem — revisão obrigatória

### 4.1 Estruturas existentes da R6 (`migrations/0004_ddl_v1r_r6.sql`)

- `licitacao_referencias_externas`: identidade e associação externa. **Reaproveitar.**
- `licitacao_capturas_externas`: capturas versionadas e imutáveis. **Reaproveitar** (hash bruto e semântico, §9).
- `documento_vinculos_extensao`: hoje só itens, cotações e recorrências, com papéis e donos restritos. **Insuficiente** para anexos gerais de licitação.

### 4.2 Contrato documental (decisão recomendada, a confirmar na R162)

Não criar acervo paralelo. Os documentos oficiais entram como `documentos` / `documento_versoes` / `documento_localizacoes` da F8 e são ligados à licitação por `documento_vinculos` (que já aceita `licitacao_id`), com papéis novos (ex.: `EDITAL`, `ANEXO_EDITAL`, `TERMO_REFERENCIA`, `ATA`, `RETIFICACAO`). A identidade externa vai numa tabela própria, `documento_identidades_externas` (provedor, número de controle PNCP, sequencial oficial, tipo, URL de origem, SHA-256, data ou versão oficial, documento e versão internos), que distingue documento novo de nova versão de documento existente. A análise da R162 cobre constraints, triggers, FKs, IAM/ACL, listagem, visualização (`FileViewer`), versionamento, integridade e retenção.

### 4.3 Tabelas e colunas previstas (correção da contagem do plano)

O resumo anterior dizia "seis tabelas e duas colunas"; a matriz enumerava **sete** tabelas e **uma** coluna explícita. Previsão corrigida, **não definitiva** (a quantidade só se fixa com os contratos):

| Estrutura | Etapa | Finalidade |
|---|---|---|
| `pncp_cache` | R160 | Cache de dados **públicos** oficiais (TTL, chave determinística, versão do normalizador, limites em bytes) |
| `busca_sessoes` | R161 | Sessão estável de busca por usuário e empresa, com cobertura registrada |
| `importacoes_externas` | R162 | Diário retomável da importação (comercial e documental, por etapa) |
| `documento_identidades_externas` | R162 | Identidade do documento oficial (§4.2) |
| `licitacao_itens.referencia_item_externa` | R162 | Identidade oficial do item |
| participação comercial do item/lote | R162 | Interesse e regra de lote separados dos dados oficiais (coluna ou tabela, a decidir) |
| `extensao_autorizacoes` | R163 | Código PKCE de uso único |
| `extensao_credenciais` | R163 | Hash do token, escopo, expiração, revogação |
| `buscas_salvas` | R165 | Configuração das varreduras |
| `busca_resultados_vistos` | R165 | Estados descoberta → elegível → notificada (§8) |

### 4.4 Sequência de migrations

Separar por maturidade, sem antecipar estrutura sujeita a mudança. Realizado: M019 (cache PNCP), M020 (sessões do Radar). R161C publicou M021 (revisões de cotações). R161D implementa M022 (vínculos cotação/item e origem de compra por revisão), ainda em homologação; R162 usa a próxima posição efetivamente disponível após sua publicação. As próximas migrations (R162, R163, R165, R166) serão numeradas a partir da próxima posição disponível após a confirmação do ledger, sem reservar números antecipadamente. Antes de qualquer migration remota: ledger, schema físico, duplicidades, dependências, integridade referencial, ensaio em D1 local, backup verificável, recuperação definida e autorização específica. Não alterar registros históricos para viabilizar índices.

### 4.5 Órgãos e unidades compradoras

**Não criar** índice único em `orgaos(empresa_id, cnpj)`: um CNPJ pode ter várias unidades compradoras e UASGs. A R162 investiga a semântica de `orgaos` e distingue pessoa jurídica pública, órgão, unidade compradora, UASG e identificadores oficiais. Proposta inicial: cada unidade compradora é um registro de `orgaos` (CNPJ não único, com `uasg` / código da unidade), deduplicado pelo par (CNPJ, unidade). Não fundir órgãos históricos automaticamente.

## 5. Etapas

### R160 — Núcleo PNCP

Adaptador com identidade canônica, parser, consulta oficial, detalhes, itens, lotes (quando comprovados), metadados documentais, normalização versionada, erros explícitos e segurança HTTP. Descoberta por `/api/search/` isolada, com feature flag e fallback; resultado relevante confirmado na API oficial; nunca contornar bloqueio ou limitação. Limites de referência do Órbita (5 termos, 3 páginas por termo, concorrência e confirmações limitadas, expansão explícita, timeouts), revalidados contra os limites do Worker, com cache e backoff. Testes offline com fixtures históricas e uma verificação controlada, somente leitura, da API atual (fixtures não provam disponibilidade atual). Sem coleta massiva. Pode avançar em paralelo à R159C.

### R161 — Radar de licitações

Busca interna com termos positivos e negativos, modalidades, período, UF e faixa de valor. Relevância determinística (acentos, palavras completas, termos genéricos, objeto e itens, prazo, explicação do resultado). Cobertura explícita: completa no recorte, parcial, limite atingido, fonte indisponível, fallback, nenhum resultado. Ausência de resultado com cobertura parcial nunca é prova de que não há oportunidade. Sessões com 20 resultados iniciais, paginação local, expansão até 50, ordem estável, expiração e limite em bytes. Homologar a busca somente leitura antes de qualquer escrita comercial.

### R161D — Integração comercial de cotações

Incremento ratificado em 09/12/2026, anterior à R162: [registro da rodada](../../contexto/rodadas/LICITA-ROD-20261209-165-cotacao-compra.md).

### R162 — Importação comercial e documental

**Estado em 10/12/2026: R162 CONCLUÍDA POR ACEITE DO GESTOR.** Caio Lunardi informou que a importação foi concluída com Claude e determinou o encerramento da etapa. Próxima etapa de desenvolvimento: R163. Este é um aceite declaratório, não uma certificação técnica: a implementação PNCP, o SHA, o ledger, os testes, a homologação e a publicação específicos da R162 não foram comprovados no GitHub nesta revisão. Não confundir a importação histórica F11E com a importação comercial/documental PNCP. Preservar os contratos abaixo como referência e verificar a disponibilidade real dos serviços necessários antes de integrar a extensão; eventuais lacunas devem ser registradas e tratadas sem presumir que foram implementadas. Nenhuma migration ou publicação é autorizada por este registro.

Fluxo de identidade (§6), capturas auditáveis (triggers da R6, sem `REPLACE`, sem apagar capturas), órgão e unidade corretos, todos os itens importados, participação separada, lotes integrais respeitados (sem inventar agrupamento; quando a regra não é comprovada, pedir conferência), seleção explícita de documentos (descobrir, listar, pré-visualizar, escolher, importar só os escolhidos, vincular, mostrar na ficha e na central), diário retomável por etapa e por documento, sem duplicar licitação, documento, versão, pasta ou vínculo e sem apagar arquivo externo válido como falso rollback. Reimportação nunca destrói precificação, decisão, resultado, empenho, compra ou documento interno; alterações materiais vão para revisão humana. Importar não é enviar proposta. Download seguro adaptado ao Workers Runtime: allowlist de hosts oficiais, HTTPS, validação de URL e redirects, proteção SSRF, timeouts, limites de tamanho, memória e concorrência, validação de conteúdo, SHA-256 e nomes saneados; a URL nunca vem da extensão, sempre da fonte oficial confirmada. Os limites atuais da F8 (8 MiB, MIME em lista) são reavaliados com cuidado; documento que não puder ser processado mostra a limitação e o link oficial. Homologação com contratação real exige autorização e oportunidade legítima.

### R163 — Autenticação da extensão

**R163A (10/12/2026):** [contrato candidato de adaptação do Órbita](../extension/R163A_CONTRATOS_EXTENSAO.md). Gestor aceitou granularização R163A–D e R164A–D. R163B autenticação local e navegação; R163C endpoints condicionados à localização do serviço R162; R163D auditoria. Sem deploy, migration ou mudança de Access.

Primeiro a navegação autenticada: a extensão identifica a contratação e abre uma rota do app; Google/Cloudflare Access autentica; o backend confirma a identidade; a operadora revisa e confirma. Abrir a página não escreve nada. PKCE S256 continua como arquitetura-alvo para status no portal, prévia na extensão, importação integrada e revogação individual (state validado, código de uso único com consumo atômico e expiração curta, redirect URI em allowlist, token de escopo limitado guardado como hash, expiração, revogação, usuário, empresa, vínculo ativo, permissões atuais e auditoria). Sem exceção ampla `/api/v1/extension/*` no Access: só endpoints indispensáveis, tela de autorização atrás do Access, precedência de políticas verificada, token próprio validado em toda requisição, rate limiting e testes negativos. Alterar o Access exige autorização específica. Nunca colocar token de serviço Cloudflare na extensão. Não reutilizar credenciais Supabase.

### R164 — Lunaris Licita Extension (Chromium)

Manifest V3, service worker, content scripts restritos, popup quando fizer sentido, identificação da contratação, status, aviso de registro existente, prévia, seleção de documentos, importação autorizada e abertura da ficha. PNCP primeiro; Compras.gov.br investigado à parte (URLs, estrutura, UASG, número, ano, modalidade, identificadores, correspondência com o PNCP, estabilidade). A identidade lida no navegador é sempre confirmada pelo backend; correspondência ambígua pede conferência. Menor privilégio: nada de acesso a todos os sites, cookies, senhas, histórico, sessões do portal, credenciais Google ou de fornecedores; cada permissão com finalidade comprovada. Entrega: pacote instalável, manifesto, versão, hashes e instruções de instalação e atualização.

### R165 — Buscas salvas e notificações comerciais

Duas varreduras diárias configuráveis. Horários sugeridos (Brasília): 08:00 e 16:00 para oportunidades; 11:00, 15:00 e 18:00 continuam do resumo financeiro. São propostas: não substituem configurações atuais e a operadora pode mudá-las. Configuração: nome, termos, negativos, modalidades, UFs, faixas de valor, horários, ativação, pausa e histórico. Reaproveita provedor, envio, agendamento, auditoria, tratamento de falhas, concorrência e proteção contra duplicidade da F9, **com chaves de idempotência próprias** (nunca as dos boletos). Estados distintos: descoberta, elegível, pendente, reservada, aceita pelo provedor, incerta, falha explícita, descartada e importada. Falha de e-mail não apaga oportunidade ainda não notificada; envio incerto não é repetido sem política segura. Estimativa de orçamento antes de ativar (buscas por empresa, chamadas PNCP, confirmações, uso de cache, CPU, armazenamento, e-mails por mês) somada ao consumo financeiro; nenhum serviço novo sem autorização.

### R166 — Acompanhamento das licitações importadas

Dois hashes por captura: bruto (integridade, evidência, reprodução) e semântico (representação canônica com normalizador versionado, para detectar mudança relevante). Monitora, quando comprovado: objeto, itens, quantidades, valores, prazos, situação, novos documentos, retificações e cancelamentos, sem confundir fim do recebimento de propostas com data da disputa quando a fonte não informar. Uma captura nova registra evidência, mostra diferenças, sinaliza revisão e pede confirmação. Ela nunca sobrescreve proposta, recalcula preço, muda decisão, invalida resultado, altera empenho ou pagamento, nem apaga documento anterior.

## 6. Deduplicação e identidade comercial

Fluxo: receber identidade oficial → consultar `licitacao_referencias_externas` → se existe, abrir a licitação existente; se não, procurar candidatos (número, ano, modalidade, órgão, CNPJ, unidade compradora, UASG, identificador oficial, URL de origem) → candidato: confirmar o vínculo explicitamente; nenhum: criar nova. Nunca vincular por semelhança textual isolada; ambiguidade pede confirmação; dados comerciais existentes (inclusive de licitações manuais ou migradas, agora conferíveis pela R159C) nunca são sobrescritos. Ordem da R6: referência desvinculada → captura oficial → associação auditada → vínculo → auditoria.

## 7. Itens, lotes e participação

Dados oficiais (número, descrição, unidade, quantidade, valor de referência, identidade externa, lote, regra oficial de participação) ficam separados dos dados comerciais internos (interesse, produto, marca, modelo, custo, frete, tributos, margem, proposta, resultado). Nova consulta oficial nunca sobrescreve dado comercial. Lote integral obrigatório é respeitado na seleção; regra não comprovada vira pedido de conferência.

## 8. Roadmap

| Etapa | Entrega | Prioridade |
|---|---|---|
| R158 | Notificações financeiras | Publicada; recebimento real a confirmar |
| R159 | Correções financeiras e documentais | Publicada |
| R159C | Continuidade operacional integral do legado | **Máxima** (pronta para revisão independente) |
| R160 | Núcleo PNCP | Alta; pode avançar em paralelo |
| R161 | Radar de licitações | Alta |
| R162 | Importação comercial e documental — concluída por aceite do gestor | Evidências técnicas a reconciliar |
| R163 | Autenticação da extensão | Incremental |
| R164 | Cliente Chromium | PNCP e Compras.gov.br |
| R165 | Buscas salvas | Monitoramento comercial |
| R166 | Acompanhamento | Retificações, prazos e documentos |
| LUX | Reformulação integral do frontend | Após consolidação funcional |
| Gabi | IA | Congelada |

### Incremento ratificado R164B.1 / R164B.2
R164B.1: lista oficial, abertura do original, seleção individual/todos/nenhum, estado documental não verificado até comprovação da R162. R164B.2: importar somente escolhidos, independentemente da importação comercial quando vínculo autorizado existente; F8/Drive, deduplicação e versionamento, resultado por documento, retomada seletiva. Não conceder acesso Drive à extensão. Escrita bloqueada até reconciliar serviço R162, IAM/ACL, idempotência e homologação. Sem deploy nesta rodada.
