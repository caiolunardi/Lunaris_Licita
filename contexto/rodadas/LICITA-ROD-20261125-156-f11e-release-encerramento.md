# R156 — F11E: auditoria final, backup pré-RELEASE, RELEASE único e encerramento da F11

- **ID:** `LICITA-ROD-20261125-156`
- **Sistema:** `licita`
- **Protocolo:** `context/v1`
- **Estado da rodada:** `ENCERRADA`
- **Detalhe operacional do estado:** `RELEASE_EXECUTADO_JOB_LIBERADO_EMPRESA_ATIVA_F11_ENCERRADA`
- **Branch:** `feat/f11e-docker-migracao-20261124` (a partir de `5a96f55`; código `02f3a63`, `bb14539`, `aa99f5f` e o commit de smoke/contexto desta rodada)

## Mandato

Autorizado pelo gestor (25/11/2026): auditoria final independente, novo backup integral pré-RELEASE,
candidato que libere somente o RELEASE, deploy temporário, RELEASE único com `LIBERAR 486 REGISTROS`,
retirada das flags temporárias F11, trava total em código (`ENCERRADO`) e smoke autenticado não destrutivo.
Fora do escopo: nova importação, BEGIN/NEXT/FINISH, uploads, alteração de dados históricos, reativação por
SQL, migrations/ledger, deploy pela `main`, HML/R142/H1C, criar/excluir bancos ou Workers, apagar volume,
notificações históricas, cron/integrações desativadas, merge, force-push.

## Execução por gates (IDs reais e evidências só no diretório privado)

- **A — R156_PREFLIGHT_PASS:** `prod-r156.mjs estado --sem-sondas` 14/14 e `prod-readonly.mjs preflight
  --modo pre-release` G1–G6 (conta, identidade D1, isolamento, ADMIN único com empresa inativa, job único
  `CONFERENCIA` 1486/1486, 93 passos, 486 registros, 17 anexos verificados, 0 intenções, Worker ativo).
- **B — R156_FINAL_INDEPENDENT_AUDIT_PASS:**
  - B1: `r156_reconciliacao.py` (novo, com 6 testes negativos; auditor original intocado) classifica
    individualmente as 67 operações e 67 eventos: 49 `HISTORICO_LEGADO` (= fonte), 17 `GERADO_MIGRACAO`
    (F11D, um por documento) e 1 `PREEXISTENTE_NATIVO` (presente no backup pré-importação) — excedente
    18/18 explicado em cada tabela, 0 falhas. O resultado original do auditor permanece 29/30 (D1 é a
    ressalva, agora RECONCILIADA).
  - B2: os 17 PDFs foram baixados pela rota oficial Worker → Drive de produção
    (`legacy-attachments/content/<ref>`, somente leitura, só para anexos VERIFICADOS) para diretório privado
    descartável; SHA-256/tamanho calculados de forma independente = cópias R152 do volume, originais do
    gestor (17/17), `verificados.json` e pacote; associação 1:1. Hash do banco não foi usado como substituto.
  - B3: 39 títulos / 5.443.628 centavos; 11 baixas / 2.285.448 centavos; divergência 0.
  - B4: `r155_auditoria_pos.py` (inalterado) sobre o backup R156: P1 preservação, I1–I4 integridade/FK/
    ledger/esquema, S1–S4 estado, D1–D5 documentos, A0–A2 auditor; 0 notificações não-legado, 0 intenções,
    0 anexos pendentes, 0 falhas críticas.
- **C — R156_POST_IMPORT_BACKUP_PASS:** inventário pré, export único `20261126T011157Z` (segunda cópia com
  SHA igual), inventário pós idêntico (0 tabelas alteradas); `verificar-backup --modo-bk9 pre-release`
  BK1–BK9 9/9, cobertura 60/60. BK9 pré-RELEASE é um modo adicional (os modos existentes não foram
  afrouxados; testes cobrem os dois). O export é byte a byte igual ao export pós-importação da R155.
  Preservados separadamente: backup pré-importação R155, export pós-importação R155, backup R156 e cópia
  privada dos 17 PDFs com manifesto de hashes.
- **D — R156_RELEASE_CANDIDATE_PASS:** trava por modos (`F11_GATE_MODE`): `R156_VERIFICACAO`,
  `R156_RELEASE` (somente RELEASE + progress/anexos/conteúdo) e `ENCERRADO` (todo F11 → 503
  `f11_production_routes_locked`; modo desconhecido = ENCERRADO). RELEASE exige também fingerprint aprovado
  = job. Docker: unit 329/329, h1a 1/1, f11d 41/41, legacy-d1 4/4, batches-d1 6/6, f11e 18/18,
  context-delta PASS, typecheck, build/F0, dry-run. Ensaio local do RELEASE a partir do backup R156 (D1
  descartável; volume e backup intactos) R1–R9 PASS.
- **E — R156_PRODUCTION_RELEASE_PASS:** deploys temporários `6d2b2671` (verificação) e `dda3c9b7` (trava
  `R156_RELEASE`), secret `LICITA_PROD_F11_RELEASE_ENABLED` → versão `5953a227`. Bindings, D1, assets,
  variáveis, secrets, CPU 60000 ms, domínio e Access preservados; sem crons na configuração. E1 recheque
  15/15; E2 RELEASE único (25/11 22:22 BRT) → 200, job `LIBERADO`, lote `APROVADO`, empresa ativa; E3
  `pos-release` 6/6 (somente `empresas`, `f11_migracao_jobs` e `lotes_migracao` mudaram; contagens e
  esquema idênticos; job único).
- **F — R156_MIGRATION_CLOSED_PASS:** removidos 9 secrets temporários F11 (`LICITA_PROD_F11_RELEASE_ENABLED`,
  `..._IMPORT_APPLY_ENABLED`, `..._IMPORT_APPROVED_FINGERPRINT`, `..._ATTACHMENT_RECONCILE_ENABLED`,
  `..._DRIVE_SCOPE`, `..._BATCHED_ENABLED`, `..._IMPORT_PREVIEW_ENABLED`, `LICITA_SINGLE_OPERATOR_COMPANY_ID`,
  `LICITA_SINGLE_OPERATOR_EMAIL`; usados só pelos módulos F11). Versão definitiva `a6c3c1fe` (100%, código
  `ENCERRADO`, 17 bindings normais preservados). `estado --modo encerrado` 17/17: todas as rotas F11 503,
  job `LIBERADO`, empresa ativa, financeiro e anexos preservados. Código migrador, tabelas de controle e
  evidências mantidos.
- **G — R156_OPERATIONAL_READINESS_PASS:** smoke autenticado somente leitura 38/38 (302 sem sessão; login
  da operadora; empresa/ADMIN; dashboard de caixa, licitações, órgãos, fornecedores, títulos, recorrências,
  mensal, recebíveis, comercial, remessas, notas, receitas, histórico, configurações, notificações, gestão
  de acessos, restrições, orçamentos, armazenamento). Listagens completas pela API = banco (licitações,
  órgãos, fornecedores 3/3; títulos 39/39 com 5.443.628; recorrências 2/2); detalhe dos 39 títulos com
  baixas 11 / 2.285.448. Banco inalterado durante o smoke.

## Resultados

Backup pós-importação APROVADO 9/9; ressalva RECONCILIADA; registros 486/486; PDFs independentes 17/17;
divergência financeira 0; falhas críticas 0; RELEASE EXECUTADO; job LIBERADO; empresa ATIVA; flags
REMOVIDAS; rotas F11 BLOQUEADAS; deploy definitivo APROVADO; banco Docker PRESERVADO; gates 7/7.

## Limites e pendências

- Documentos migrados: a listagem/download do app usa o F8 Drive geral, não configurado em PROD
  (`/files` → 503 `f8_not_enabled`). Os 17 PDFs estão no Drive e verificados, mas abri-los pelo app exige
  autorização própria para configurar o F8 (não habilitado nesta rodada).
- Chave do Drive Picker: limitação mantida (exposta em log na R154; 403 em APIs não prova segurança;
  restrições no console GCP não lidas; não rotacionada).
- Incidente operacional: um `wrangler deploy` executado por engano em `web/ui` (config de laboratório)
  criou o Worker `lunaris-licita-f0-laboratorio` (versão `303a127e`, sem bindings, sem rotas, workers.dev
  e preview desligados). Produção não foi afetada. Excluí-lo exige autorização do gestor.
- Homologação humana pendente: navegação visual das telas, abertura de documentos (após F8), fluxos de
  escrita legítimos e notificações.
- Rollback do Worker não reverte o banco; não repetir RELEASE.
