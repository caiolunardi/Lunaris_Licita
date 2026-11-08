# F10 — contrato de Gabi read-only em Worker

Prefixo `/api/v1/companies/:companyId/gabi`. Na implantação visual pública, qualquer chamada a este prefixo recebe 503 `f10_not_enabled`; não existe segredo/modelo/banco remotos. Para laboratório autenticado, host local + flags F1/F10 test_local_only + DB D1 local + token Access RS256/JWKS + sessão ativa + membro da empresa com READ. POST exige Origin exata, application/json e body <=1200 bytes.

| Verbo | Rota | Contrato |
| --- | --- | --- |
| GET | /capabilities | `{mode:"local_read_only",readOnly:true,modelAvailable:boolean,actionsAllowed:false,documentsContentAllowed:false,historyStored:false}` |
| POST | /ask | `{question:string}` (3–400 caracteres), resposta `{reply,mode,topic,records,sources,readOnly:true,sentExternally,disclaimer}`. `mode`: refused, deterministic ou gemini_explanation |
| GET/POST | demais rotas | 405 em método incorreto; 404 para path não reconhecido; nunca expor SQL/dados privados |

**Ferramentas:** sem ferramentas externas acionadas pelo modelo. Domínio `bills`: títulos PAGAR ABERTOS, NATIVO/VALIDADO, com ACL individual e bloqueio de agregados; `tenders`: licitações da empresa permitidas; `quotes`: cotações VALIDADAS e autorizadas; `documents`: ajuda para abrir biblioteca, não ler bytes; `help`: texto padrão. Máximo cinco registros expostos; consulta interna examina até 200 e falha fechado acima. Fontes no servidor e URL em allowlist. Nenhuma gravação D1, R2, nenhum envio de e-mail, nenhuma ação sobre título, licença ou usuário.

**Gemini:** somente adaptação textual, secret `GEMINI_API_KEY` e `F10_GEMINI_ENABLED=test_local_only` em laboratório. Instrução do sistema limita às evidências estruturadas; timeout 5 segundos, maxOutputTokens 180, nenhum log do segredo. Se resposta inválida, fallback determinístico. Chave não significa prontidão de IA em produção nem permite ultrapassar Access/ACL.

[decisão](ADR_F10_GABI_READONLY_V1.md) · [testes](F10_TEST_MATRIX_V1.md) · [runbook](../operations/RELEASE_VISUAL_F10_V1.md).
