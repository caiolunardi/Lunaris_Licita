# R154 — F11E: preparação produtiva (ledger M015, M016–M018, deploy com escritas F11 travadas)

- **ID:** `LICITA-ROD-20261125-154`
- **Sistema:** `licita`
- **Protocolo:** `context/v1`
- **Estado da rodada:** `ENCERRADA`
- **Detalhe operacional do estado:** `PRODUCAO_PREPARADA_PARA_R155_ESCRITAS_F11_TRAVADAS_VERIFICACAO_AUTENTICADA_PENDENTE`
- **Branch:** `feat/f11e-docker-migracao-20261124` (a partir de `ab36563`)

## Mandato

Autorizado pelo gestor (25/11/2026), na máquina original da R153 e com o volume Docker preservado:
(1) registrar M015 em `d1_migrations` via `reconciliar-ledger.sql`; (2) aplicar M016–M018 com
`wrangler d1 migrations apply`; (3) deploy do Worker existente `lunaris-licita` e somente as flags F11
necessárias, mantendo BEGIN, NEXT, FINISH, upload e RELEASE bloqueados por controle efetivo de servidor.
Fora do escopo: importação dos 486 registros, envio dos 17 PDFs, RELEASE, HML/R142/H1C, criação ou
exclusão de recursos Cloudflare, Google Drive, merge na `main`. A autorização termina na preparação
produtiva; a importação real depende da R155.

## Execução por gates (IDs reais e evidências só no diretório privado)

- **A — R154_PREFLIGHT_PASS:** HEAD `ab36563` = origin; backup R153 com as duas cópias de SHA-256 igual
  aos metadados e reverificado BK1–BK9 9/9 (56/56); válido até 26/11/2026 00:18 (BRT). Estado remoto
  idêntico ao da R153 (56 tabelas, contagens e impressões digitais, esquema = referência M001–M015 com 389
  objetos, ledger com 14 entradas, empresa ativa e vazia, versão ativa do Worker igual).
- **B — R154_LEDGER_M015_RECONCILED_PASS:** `tools/f11e/prod-r154.mjs ledger` (B1–B10): SQL do pacote
  conferido byte a byte com `ledgerReconciliationSQL` (um único INSERT, só M015, SHA-256 canônico LF),
  identidade do D1, backup válido com margem. Execução única; ledger 14 → 15; dados e esquema inalterados.
- **C — R154_M016_M018_APPLIED_PASS:** `prod-r154.mjs migrar` (C1–C13): exatamente 3 pendentes com SHA-256
  do pacote; `wrangler d1 migrations apply lunaris-licita-prod --remote` saída 0; ledger 15 → 18; esquema
  = referência M001–M018 (400 objetos); tabelas preexistentes e seus dados preservados; 4 tabelas novas
  vazias; `quick_check` ok e `foreign_key_check` vazio; empresa ativa com ocupação 0 em 25 tabelas.
- **D — R154_RELEASE_CANDIDATE_PASS:** nova trava de código em `web/ui/worker/f11-prod-release-gate.mjs`
  (`F11_PRODUCTION_ROUTES_LOCKED=false`, `F11_PRODUCTION_WRITES_LOCKED=true`): apenas
  `legacy-import/{preview,status}`, `legacy-import-batch/{preview,progress}` e
  `legacy-attachments/{list,progress}` chegam aos handlers (que mantêm Access/JWT, sessão, ACL e flags);
  qualquer outra rota F11 (apply, begin, next, finish, release, upload, recover ou sub-rota desconhecida),
  em qualquer método, responde 503 `f11_production_write_locked` antes de env/JWT/D1. Docker (modo head,
  `c406b66`): unit 326/326, h1a 1/1, f11d 37/37 (typecheck, build, orçamento F0, HTTP Workerd local),
  legacy-d1 4/4, batches-d1 6/6, f11e 13/13, context-delta PASS. Bundle do `deploy --dry-run` conferido
  (trava presente, gate primeiro no `fetch`, sem Gabi).
- **E — R154_PRODUCTION_DEPLOY (APROVADO; verificação autenticada pendente):** antes: identidade do
  Worker, binding D1 = `wrangler.jsonc`, sem R2, 5 secrets, CPU 60000 ms, handlers `scheduled,fetch`,
  versão de rollback `5ca17c57…`. Deploy `wrangler deploy --secrets-file`
  (arquivo temporário privado, removido) → versão ativa `6eee057a…` (100%).
  Depois: 10 variáveis em texto preservadas (hash igual), 5 secrets anteriores preservados, 4 flags F11
  novas como secrets (`LICITA_SINGLE_OPERATOR_COMPANY_ID`, `LICITA_SINGLE_OPERATOR_EMAIL`,
  `LICITA_PROD_F11_IMPORT_PREVIEW_ENABLED`, `LICITA_PROD_F11_BATCHED_ENABLED`); NÃO configuradas:
  APPLY, APPROVED_FINGERPRINT, RELEASE, ATTACHMENT_RECONCILE, SINGLE_OPERATOR_ACCESS, EMAIL_CRON. Sem
  rotas/crons na configuração: o deploy não envia PUT de schedules (código do Wrangler 4.135.0) e não
  altera domínio. Sondas sem autenticação: todas as rotas (inclusive F11 de escrita, GET/POST) → 302 para
  o Cloudflare Access. Verificação autenticada (rotas F11 de leitura, 503 nas escritas, isolamento,
  smoke F1–F9) exige sessão Access da operadora: pendente do responsável.
- **F — R154_READY_FOR_REAL_IMPORT_PASS (somente leitura):** `prod-r154.mjs verificar` F1–F6: ledger
  M001–M018, esquema homologado, sem alteração desde a Fase C (inclusive após o deploy), nenhum job,
  checkpoint, registro importado ou documento, empresa ativa e vazia, sem LEGADO nem notificação
  histórica. Banco Docker persistente preservado (`CONFERENCIA` 1486/1486, 486 linhas, 39 títulos /
  5.443.628 centavos, 11 baixas / 2.285.448 centavos, 17 anexos `PENDENTE`, empresa local inativa);
  pacote `1590b012…` íntegro (SHA256SUMS 10/10) e documentos = 17 PDFs do volume. Backup reverificado
  BK1–BK9 9/9.

## Resultados

Ledger M015 RECONCILIADO; migrations APLICADAS; deploy APROVADO; flags CONFIGURADAS (somente leitura);
dados preexistentes PRESERVADOS; empresa ATIVA E VAZIA; importação real NÃO INICIADA; RELEASE NÃO
EXECUTADO. Gates 5/6 completos e E aprovado com verificação autenticada pendente.

## Pendências para a R155 (cada passo com autorização própria)

1. Verificação autenticada da R154 pela operadora (sessão Access): PROGRESS 200 sem job, PREVIEW sem
   gravar, escritas 503 `f11_production_write_locked`, F1–F9 inalterados.
2. Backup R153 vence em 26/11/2026 00:18 (BRT): novo export + laudo BK1–BK9 (pós-R154, ledger 18) antes
   de qualquer escrita da R155.
3. Deploy que defina `F11_PRODUCTION_WRITES_LOCKED=false` + flags APPLY/APPROVED_FINGERPRINT (e depois
   ATTACHMENT_RECONCILE/RELEASE), PREVIEW, BEGIN, NEXT×93, FINISH, anexos F11D, `pre-release.sql`,
   RELEASE com confirmação própria; retirar flags temporárias.
4. Risco: deploy a partir da `main` (sem código F11) removeria as rotas F11 do Worker; o merge continua
   fora do escopo. Rollback do Worker (`5ca17c57…`) não reverte o banco.
