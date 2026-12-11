# R163A — Contrato de adaptação da extensão Órbita

Data: 10/12/2026. Estado: CANDIDATA_DOCUMENTAL, sem implementação ou publicação.
Gestor: Caio Lunardi. Autorização: reaproveitar a extensão antiga e iniciar R163A.
Baseline Licita: `860f870cc89c0e356f6cc46f1354ca457ec261f0`.
Origem Órbita: `caiolunardi/Licita@7fd0d5864c0631874336d730260aefc2d8af3ca7`.
Referências: [R158](R158_ORBITA_EXTENSION_RECUPERACAO.md), [plano ratificado](../planejamento/R160_R166_PNCP_RADAR_EXTENSAO.md).

## 1. Constatações e limite da rodada

Inspeção estática pelo GitHub: árvore completa da main, Worker index, security, iam, F1, F4, Radar, endpoints/service PNCP, M004/M012 e configuração Wrangler; no Órbita: docs de extensão, PKCE, redirect, tokens, exchange, autorização, escopos, membership, parser e nomes dos testes. R158 já preservou o backend; cliente MV3 não localizado. Não repetir investigação histórica.
R162 permanece aceita pelo gestor. Nesta baseline não há handler de importação PNCP no dispatcher, nem migration posterior à M022, nem arquivo identificado como R162; Radar expõe consulta oficial, não importação comercial. Isso não prova que a entrega do Claude inexista em outro ambiente. Exigir localização do código e contrato reais antes de R163C import/status com escrita. Não reconstruir R162 nem confundir com F11E. R163B pode avançar independentemente em ambiente local.
R161D publicada segundo gestor; ledger e versão produtivos não consultados. Nenhum número de migration reservado.

## 2. Matriz de portabilidade

| Origem antiga (lib/extensao/) | Decisão |
|---|---|
| pkce.ts | Portar semântica para Web Crypto; verifier 43–128 caracteres RFC 7636; challenge S256 exatamente 43 caracteres base64url canônicos; rejeitar plain |
| redirect-uri.ts, solicitacao.ts | Reaproveitar validações/testes, restringir URI à correspondência exata com lista por ambiente; sem normalizar entrada ambígua; state aleatório e conferido no cliente |
| bearer.ts, scopes.ts | Adaptar parsing estrito e allowlist de escopos; nenhum privilégio implícito |
| tokens.ts, exchange | Não portar JWT stateless, Math.random para jti ou TTL de sete dias como padrão; substituir por códigos/tokens opacos CSPRNG com hash e revogação |
| autenticar-requisicao.ts, membership-live.ts | Reaproveitar princípio fail-closed; usar IAM R7, sem service role Supabase |
| pncp-id.ts | Reusar diretamente canonicalIdentity/parseControlNumber/identityKey de web/src/pncp/endpoints.mjs, não duplicar parser |
| pncp-status.ts, pncp-importar.ts | Portar contratos, não RPC, impersonação generateLink/verifyOtp ou regra de selecionar todos |
| extensao-auth.test.ts, extensao-pncp-import.test.ts | Portar cenários como testes nativos; acrescentar corridas, ACL, revogação e isolamento |
| Next/Vercel/Supabase e UI antiga | Não transplantar dependências; aproveitar fluxo e textos |

Achado confirmado por leitura: exchange antigo verifica JWT/PKCE/membership, mas não consome jti de forma persistente. Replay com verifier válido pode emitir outra credencial durante TTL. Token antigo não possui revogação individual. Não são resultados de teste executado.

## 3. R163B — contrato de identidade, navegação e autorização

Primeira via (ratificada): extensão abre página interna proposta /extensao/receber com identidade PNCP validada; Access/Google existente autentica; backend reconsulta fonte; GET não cria registro de negócio, autorização ou credencial; a operadora revisa e confirma via POST. Sem token no URL. Navegação funciona mesmo sem API Bearer ativada.

Via integrada futura, desabilitada por padrão:
1. Cliente gera state e verifier via CSPRNG, calcula S256, guarda temporariamente no contexto confiável; abre autorização com chrome.identity.launchWebAuthFlow.
2. GET /extensao/autorizar (atrás do Access) valida parâmetros, apresenta empresa, conta e escopos; POST exige sessão Access válida, assertSessionActive, proteção CSRF/origem e consentimento expresso. Empresa selecionada entre vínculos ativos, jamais confiada ao cliente.
3. Emite código opaco aleatório de 256 bits, TTL proposto 90 segundos, armazena somente SHA-256, challenge, redirect exato, usuário, empresa, extensão, escopos, emissão e expiração. Callback transmite code/state, sem token; no-store, no-referrer, sem logs de query. Cliente verifica state e URI.
4. POST /api/v1/extension/auth/exchange recebe code, code_verifier, redirect_uri; valida tudo, revalida IAM e consome código exatamente uma vez. D1 batch transacional com guarda de consumo e inserção vinculada ao identificador único da tentativa vencedora; rollback integral em falha, concorrentes não recebem token. Provar com teste concorrente real no D1 local; não usar SELECT seguido de UPDATE incondicional.
5. Retorna Bearer opaco CSPRNG 256 bits, hash SHA-256 no D1; TTL inicial proposto 8 horas, sem refresh automático. Credencial vinculada a instalação lógica, usuário e empresa; ID da extensão não é prova criptográfica de instalação. Não guardar JWT Access, cookies, segredo de serviço ou Drive no cliente. Emissão e revogação auditadas, sem segredo.
6. Logout da extensão e painel autenticado permitem revogar credencial individual; saída da empresa, usuário/empresa inativos ou perda de papel bloqueiam imediatamente. Revogar credenciais derivadas quando sessão de origem for explicitamente revogada no app, mediante hash da sessão de origem e política documentada; logout externo do IdP não equivale a revogação instantânea. Expiração do JWT web não amplia TTL do token da extensão nem implica equivalência entre sessões.
7. Token apenas no service worker, storage restrito a contextos confiáveis (preferir storage.session, reconectar após reinício); content script envia mensagens tipadas, sem acesso ao token. Validar sender, origem e esquema; sem aceitar URLs arbitrárias.

Escopos propostos: extension:identify, pncp:status, pncp:preview (read); pncp:import (write). CONSULTA nunca recebe import; ADMIN/OPERADOR sujeitos a IAM/ACL atuais. Escopos não substituem autorização.
IAM atual resolve identidade por access_issuer/access_subject em requireCompanyRole e ACL negativa em requireEntityPermission. Criar adaptador de principal interno somente após validação da credencial, resolvendo identidade pelo usuário persistido; não fabricar JWT Access nem usar tokenSha256 da extensão como se fosse sessão web em assertSessionActive. Separar autenticação Access/extension e compartilhar avaliação de usuário, empresa, papel e ACL; não afrouxar o caminho web. Revalidar direitos na transação de escrita quando aplicável.

## 4. Persistência e concorrência propostas (não DDL)

extensao_autorizacoes: id, hash único do código, usuário/empresa (FKs e vínculo), extension_id, redirect_uri, challenge S256, scopes, hash da sessão de origem, emitido/expira/consumido, identificador único de consumo. Estados emitido/consumido/expirado/revogado; sem reativação.
extensao_credenciais: id, hash único do token, autorização única, usuário/empresa, instalação lógica, scopes, emissão/expiração/revogação e motivo. Índices por hash e usuário/empresa; retenção e descarte de expirados separados de auditoria. Nenhum segredo bruto.
Guardas de tenant, campos imutáveis e consistência temporal; revogação monotônica; evento de auditoria sem token/code/verifier/state; evitar logs de identificadores desnecessários. R163B define DDL após conferir ledger e contratos de auditoria atuais. Nenhuma migration nesta rodada.

## 5. R163C — API candidata (não implementada)

| Método/rota | Escopo | Contrato |
|---|---|---|
| POST /api/v1/extension/auth/exchange | code + PKCE | troca única; no-store |
| GET /api/v1/extension/me | extension:identify | conta, empresa e escopos mínimos |
| POST /api/v1/extension/pncp/status | pncp:status | até 50 IDs, dedup, apenas D1 e ACL |
| POST /api/v1/extension/pncp/preview | pncp:preview | consulta oficial via fetchContract; sem escrita comercial |
| POST /api/v1/extension/pncp/import | pncp:import | somente após confirmação explícita e R162 comprovada; delega serviço compartilhado |
| POST /api/v1/extension/auth/revoke | credencial própria | revogação idempotente |

Status não deve revelar existência ou ID de licitação bloqueada; para desconhecido/sem visibilidade usar estado indistinguível e não afirmar que é seguro criar. Importação revalida dedup e ACL, não cria duplicata nem divulga referência bloqueada. R6 referencia externa única por empresa/provedor; reconciliar formato de identidade persistido com identityKey, sem inventar migração ou associação. Não expor IDs de outros tenants. Prévia confirma identidade oficial, não confia em DOM. Import exige intentId estável, confirmação, itens oficiais completos, seleção separada e documentos explícitos; não aceitar URLs do navegador. Repetição idempotente, conflito 409, falha parcial conforme diário real R162. Sem engine paralelo.
Erros mínimos: 400 schema/ID inválido, 401 credencial/código inválido ou expirado, 403 scope/papel, 404 indisponível sem vazamento, 409 conflito, 429 limite, 503 gate/fonte indisponível. Limite inicial proposto: exchange 4 KiB, status 8 KiB, demais corpos definidos pelo contrato real R162; limites de taxa por operação/instalação/usuário/empresa e IP quando apropriado, com teste de concorrência; parâmetros finais em R163B/C.

## 6. Cloudflare Access e limites

Sem mudar Access nesta rodada. Navegação autenticada é caminho inicial e fallback. Para API Bearer, estudar política dedicada apenas para métodos/paths indispensáveis (Access pode operar por path, método é imposto no Worker), deny-by-default no Worker, gates independentes e separados HML/PROD, sem wildcard bypass, sem serviço token no cliente, sem relaxar F1–F11. Validar precedência Access, host aliases, workers.dev/preview desligados, método, path canônico, headers, CORS restrito, preflight sem dados e rejeição de credenciais alternativas. Nenhum Access bypass amplo. Não habilitar enquanto topologia e testes de isolamento não forem aprovados pelo gestor. R163B pode usar fixtures locais; qualquer alteração remota exige autorização própria.

## 7. Critérios verificáveis para próximas rodadas

- B: navegação sem escrita; Access JWT inválido/ausente/revogado, CSRF, state incorreto, redirects enganosos, PKCE plain/verifier errado, replay concorrente, expiração, revogação, token adulterado, scopes desconhecidos, usuário/empresa desativados, papel rebaixado; persistência só hash; logs e cache sem segredos; migração local reversibilidade operacional/backup.
- C: vínculo e ACL negativa inclusive ADMIN, cross-tenant sem oráculo de existência, status 0/50/51 IDs e repetidos, parser oficial, fonte indisponível sem criação, conflito concorrente, confirmação explícita, importação pelo mesmo serviço R162, preservação comercial/documental; regressão Radar/F4/F8.
- D: auditoria independente de B/C e testes de Access em ambiente isolado, regressões gerais, teste de origem maliciosa e mensagens MV3 quando cliente disponível. Nenhuma aprovação global por suíte parcial. Publicação protegida em rodada autorizada; não usar wrangler deploy direto.

## 8. Sequência aceita e gates

R163A: este contrato documental candidato; R163B: implementação navegação e autenticação local; R163C: endpoints comerciais, condicionada à reconciliação do código R162; R163D: auditoria de comunicação; R164A: MV3; R164B: PNCP; R164C: descoberta e integração Compras.gov.br se viável; R164D: homologação. Valores de TTL, nomes de rotas/tabelas e limites são decisões técnicas propostas, sujeitos a confirmação por testes; não são configuração ativa.
Sem Gabi/Gemini, submissão automática, alteração de produção, secrets, migration ou código executável. R163A não prova segurança em runtime. 
