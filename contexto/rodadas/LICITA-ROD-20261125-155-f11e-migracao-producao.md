# R155 — F11E: migração integral para produção (486 registros + 17 PDFs), RELEASE travado

- **ID:** `LICITA-ROD-20261125-155`
- **Sistema:** `licita`
- **Protocolo:** `context/v1`
- **Estado da rodada:** `ENCERRADA`
- **Detalhe operacional do estado:** `PRODUCAO_PRONTA_PARA_RELEASE_JOB_CONFERENCIA_EMPRESA_INATIVA_RELEASE_BLOQUEADO`
- **Branch:** `feat/f11e-docker-migracao-20261124` (a partir de `815cdb9`; código `8cb6bb1`, `68dc161`, `e79ea9c`)

## Mandato

Autorizado pelo gestor (25/11/2026), que confirmou os seis itens da homologação autenticada da R154:
novo backup integral do D1 PROD, deploy com habilitação controlada das escritas F11, importação dos 486
registros pelo promotor F11E/handlers F11B e migração dos 17 PDFs pelo F11D. RELEASE produtivo
expressamente proibido; a rodada termina com job em `CONFERENCIA`, empresa inativa e RELEASE bloqueado.
Fora do escopo: RELEASE, flag RELEASE, reativação manual da empresa, migrations/ledger, `main`,
HML/R142/H1C, criação/exclusão de recursos, SQL direto, notificações históricas, Drive original.

## Execução por gates (IDs reais e evidências só no diretório privado)

- **A — R155_PREFLIGHT_PASS:** `prod-readonly.mjs preflight` G1–G6 OK (60 tabelas, ledger 18, empresa
  ADMIN única, ativa e vazia, Worker `6eee057a`); esquema/inventário idênticos ao pós-R154; 17 PDFs do
  volume = pacote. Login Access oficial (`cloudflared access login`, interativo do gestor) como a
  operadora: `/me` 200 operadora, PROGRESS 200 sem job, BEGIN autenticado e inválido → 503
  `f11_production_write_locked`, 0 job antes/depois, empresa ativa (`prod-r155.mjs trava`).
- **B — R155_BACKUP_POST_M018_PASS:** inventário pré, export único (`lunaris-licita-prod-20261125T233916Z.sql`,
  segunda cópia de SHA-256 igual), inventário pós idêntico; `verificar-backup` BK1–BK9 9/9, cobertura
  60/60. `backup_check.py` passou a admitir o estado de ledger 18 somente com ledger completo = repositório
  (mais estrito). Ensaio E1/E2 adequado ao ledger completo (sem pendentes; prefixo exato). Pacote
  `4e8f46cf…` (ledger 18, 0 pendentes, sem reconciliação, Worker `6eee057a`, empresa de produção),
  fingerprint de conteúdo preservado `bd74c587…`; ensaio E1–E9 PASS, auditoria APROVADO. Revalidado antes
  do deploy: estado remoto = backup (60/60 tabelas, esquema, ledger, Worker).
- **C — R155_RELEASE_CANDIDATE_PASS:** `f11-prod-release-gate.mjs` com allowlist explícita rota+método
  (`legacy-import-batch` GET progress, POST preview/begin/next/finish; `legacy-attachments` GET
  list/progress, POST upload/recover). Qualquer sub-rota `release` (todos os métodos, caixa, aninhada) →
  503 `f11_production_release_locked`; importação atômica e o resto → 503 `f11_production_write_locked`,
  sem bypass por env/JWT/ADMIN. F11D com escopo Drive próprio (`LICITA_PROD_F11_DRIVE_SCOPE=f11d_drive_only`)
  sem ligar o fluxo F8 geral. Promotor: PREVIEW comparado ao pacote antes do BEGIN (divergência bloqueia),
  S2b pós-BEGIN, `--parar-apos-dados`, `--liberar` recusado. Docker (head): unit 327/327, h1a 1/1, f11d
  38/38 (typecheck, build, F0), legacy-d1 4/4, batches-d1 6/6, f11e 14/14, context-delta PASS; dry-run ok.
  Chave Picker: APIs do Google negam uso direto (403), sem exposição relevante; não rotacionada.
- **D — R155_PRODUCTION_IMPORT_ENABLED_PASS:** rollback `6eee057a`; `wrangler deploy --secrets-file`
  (arquivo privado temporário, removido) → `a298ee9c` 100%. Preservados: D1, assets, 10 variáveis em
  texto, secrets anteriores, CPU 60000 ms, sem R2/crons na configuração, domínio/Access. Novas flags
  (secrets): `LICITA_PROD_F11_IMPORT_APPLY_ENABLED`, `LICITA_PROD_F11_IMPORT_APPROVED_FINGERPRINT`,
  `LICITA_PROD_F11_ATTACHMENT_RECONCILE_ENABLED`, `LICITA_PROD_F11_DRIVE_SCOPE`; não configuradas:
  RELEASE, EMAIL_CRON, F8_DRIVE. Smoke 22/22 (302 sem sessão; F1–F9 leitura 200; rotas F11 disponíveis;
  RELEASE 503; atômica 503; nenhum job criado).
- **E — R155_STRUCTURED_DATA_IMPORTED_PASS:** promotor `--parar-apos-dados`: PREVIEW = pacote
  (0 divergências), BEGIN único 201 (cursor 0/1486), S2b ok, 93 NEXT (≈0,9–1,2 s cada, 0 falhas, 0
  retomadas), FINISH: `CONFERENCIA` 1486/1486, 486 registros. `pos-importacao.sql` 8/8 (39 / 5.443.628,
  11 / 2.285.448, 17 anexos, 93 passos, empresa 0).
- **F — R155_DOCUMENTS_RECONCILED_PASS:** promotor (sem RELEASE): S6 17 enviados, 0 replay/recover,
  S7 17/17 verificados, 0 restantes, 0 intenções; parou em `AGUARDANDO_CONFIRMACAO_RELEASE`.
  `pre-release.sql` 6/6.
- **G — R155_PRE_RELEASE_AUDIT_PASS:** export pós-importação (somente leitura, diretório separado; backup
  pré preservado) auditado no Docker sem rede por `r155_auditoria_pos.py`: P1 preservação (60 tabelas,
  0 divergências fora da empresa), I1–I4 (integridade, FK 0, ledger 18 = repositório, esquema = pré),
  S1–S4 (job único `CONFERENCIA`, 93 passos, empresa inativa, sem RELEASE, 0 notificação não-legado),
  D1–D5 (17/17 documentos com SHA-256, tamanho, PDF, versão corrente, localização Drive verificada e
  vínculo; 0 pendentes, 0 intenções abertas, 0 duplicidades), auditor independente 30 checks no recorte
  da empresa (29 PASS; D1 excedente explicado e provado: 17 operações + 17 eventos F11D e 1+1 nativos
  preexistentes). Financeiro: 39 / 5.443.628 e 11 / 2.285.448, divergência 0. Estado final pela API:
  `CONFERENCIA` 1486/1486, anexos 17/17, RELEASE e atômica 503. Volume Docker preservado (`74a402b9`).

## Resultados

Backup APROVADO 9/9; deploy APROVADO; registros 486/486; lotes 93/93; cursor 1486/1486; PDFs 17/17;
divergência financeira 0; falhas críticas 0; dados preexistentes PRESERVADOS; banco Docker PRESERVADO;
job `CONFERENCIA`; empresa INATIVA; RELEASE NÃO EXECUTADO; gates 7/7. Produção PRONTA PARA RELEASE.

## Limites de evidência

- Auditor independente executado no recorte da empresa alvo (cópia descartável); a preservação das demais
  empresas é provada sobre o banco inteiro (P1).
- PDFs no Google Drive não baixados na auditoria: SHA-256/tamanho são os verificados pelo servidor F11D e
  conferidos contra o pacote. Restrições da chave Picker no console GCP não lidas (sem credencial GCP).

## Pendências para a R156 (autorização própria)

1. RELEASE: deploy que libere somente a rota RELEASE (mantendo o resto) e flag RELEASE; confirmação
   `LIBERAR 486 REGISTROS`; conferir empresa ativa e job `LIBERADO`.
2. Depois do RELEASE: retirar as flags temporárias de importação/F11D e voltar a trava total F11.
3. Backup `20261125T233916Z` (pré-importação) preservado; o laudo vence 26/11/2026 20:39 (BRT) — novo
   export antes de qualquer escrita da R156. Rollback do Worker (`6eee057a`) não reverte o banco.
