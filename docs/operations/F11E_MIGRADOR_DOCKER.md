# F11E — Migrador histórico local orquestrado por Docker

Pipeline local, reproduzível e auditável que migra a planilha histórica real (rows.json + Boletos.xlsx
do snapshot F11 corrigido) para um D1 **local** (Miniflare/workerd, SQLite compatível com D1), usando
os mesmos handlers HTTP da F11/F11B/F11D, e gera relatório HTML + JSON e um pacote de promoção
verificável para a Cloudflare. **Nenhuma etapa deste pipeline altera a Cloudflare.**

## Comando único

```powershell
docker compose run --rm migrador validar
```

Outros modos:

| Comando | O que faz |
| --- | --- |
| `docker compose run --rm migrador consultar` | Mostra o último resultado sem reimportar. `--reauditar` reexecuta só o auditor no banco local. |
| `docker compose run --rm migrador preparar-promocao` | Gera o pacote verificável (manifesto, fingerprint, SQL de ocupação e pós-importação, plano de migrations conforme o ledger real de PROD; com `--backup-metadados`, empresa e estado de PRODUÇÃO + laudo BK1–BK9) e ensaia o mecanismo num D1 local descartável. Não executa nada remoto. |
| `docker compose run --rm migrador promover --alvo local-teste` | Ensaia a sequência COMPLETA (PREVIEW/BEGIN/NEXT/FINISH, anexos F11D, conferência documental, RELEASE, pós-RELEASE) contra D1 local que parte sem as tabelas F11 (como PROD). |
| `docker compose run --rm migrador verificar-backup --backup /privado/backup/<arquivo.sql> --backup-sha256 <sha> --backup-metadados /privado/backup/backup-metadados.json --empresa <ID>` | Prova local (sem rede) de que o export do D1 PROD é íntegro e restaurável: BK1–BK9. Laudo em `/dados/backups/laudos`. |
| `docker compose run --rm migrador testes [--suites a,b]` | Só as suítes (unit, h1a, f11d, legacy-d1, batches-d1, f11e, context-delta, context-full). |
| `docker compose run --rm migrador validar --substituir-banco` | Reimporta do zero: o banco anterior é **arquivado** em `/dados/arquivo/d1-real-<execução>`, nunca apagado. Sem a opção, um banco de outro snapshot faz o comando parar. |

`docker compose up` não inicia nada: os serviços só existem nos perfis `migracao` e `promocao-real`
(`docker compose config --services` sem perfil retorna vazio).

## Contêineres, volumes e montagens

- Imagem `lunaris-licita-f11e-migrador:1` (`docker/migrador/Dockerfile`): Node 24.18.0, Python 3 +
  openpyxl, git, miniflare 4.20260730.0 e wrangler 4.135.0 fixados em `docker/migrador/package-lock.json`.
  Executa como usuário `node`.
- Serviço `migrador`: `network_mode: none` (sem rede), repositório montado **somente leitura** em `/repo`.
  O bootstrap faz `git clone --shared` do HEAD para `/work/src` (finais LF, proveniência: commit, branch,
  árvore suja). `F11E_CODIGO=worktree` sobrepõe alterações locais não commitadas (desenvolvimento);
  o padrão `head` usa só o commit.
- Volume nomeado `lunaris-licita-f11e-dados` em `/dados`: D1 local persistente (`d1-real/atual`),
  relatórios, pacotes, logs, journal. Não use `docker compose down -v`.
- Fonte real (somente leitura) em `/privado/fonte`: padrão `%LOCALAPPDATA%\Lunaris\Licita\F11-corrigido`
  (`F11E_FONTE_DIR` sobrepõe).
- PDFs reais (somente leitura) em `/privado/anexos`: padrão `%LOCALAPPDATA%\Lunaris\Licita\F11E\anexos-entrada`
  (`F11E_ANEXOS_DIR`). `mapa.json` (lista de `{aba, idOrigem, campo, arquivo}`) é opcional: sem ele, o
  inventário documental gera `mapa.gerado.json` automaticamente, mas só para PDFs reais (`%PDF-`, ≤ 8 MiB)
  com associação única — regra R1: o nome do arquivo contém o ID do arquivo no Google Drive do
  localizador; regra R2: nome canônico `<Aba>__<IDOrigem>__<Campo>.pdf`. Mais de um candidato = `AMBIGUO`.
- Export do D1 PROD (somente leitura, opcional) em `/privado/backup`: padrão
  `%LOCALAPPDATA%\Lunaris\Licita\F11E\backup-entrada` (`F11E_BACKUP_DIR`).
- Saída privada em `/saida`: padrão `%LOCALAPPDATA%\Lunaris\Licita\F11E\saida` (`F11E_SAIDA_DIR`);
  contém `relatorio-ultimo.html`/`.json`, histórico e o pacote exportado. **Fora do Git.**
- Serviço `promotor` (perfil `promocao-real`): único com rede, entrypoint `promover`. Não é usado por
  nenhum comando acima. O disco inteiro do Windows e o socket do Docker **não** são montados.

## Etapas do `validar`

1. Ambiente (versões, rede isolada, montagens).
2. Suítes existentes dentro do contêiner. Desde a rodada R151 não há reclassificação de falhas: as 8
   falhas antes chamadas de preexistentes foram corrigidas na causa (expectativas obsoletas após M018 e
   a integração F11 travada). Qualquer teste reprovado torna a suíte `FAIL`; `context-full` é informativo.
3. Fonte: SHA-256 de rows.json e do XLSX conferidos com o manifesto; plano F11 (fingerprint, statements,
   NEXT, referências documentais).
4. Inventário documental PRIVADO (`tools/f11e/documentos.py`, após a importação): para cada referência
   oficial (`legado_anexos_pendentes`) registra origem (aba, linha, campo), tipo de localizador, ID do arquivo
   no Drive, suporte F11D e estado de recuperação; grava `inventario-documental.json/.csv` e
   `mapa.gerado.json` em `/dados/documentos/<execução>` e `/saida/documentos`. Nunca acessa rede ou Drive.
   Em seguida, cópia dos PDFs mapeados + SHA-256; sem PDF real o estado é `BLOQUEADA_POR_FONTE` (nunca simulado).
5. Resiliência R1–R14 com os dados reais num D1 descartável: falha antes/depois do commit do lote,
   reenvio duplicado, NEXT obsoleto, reinício do processo, erro SQL no meio do lote (rollback atômico),
   FINISH idempotente, RELEASE bloqueado com pendências.
6. Importação real persistente (`/dados/d1-real/atual`) e reexecução P1–P6 (digest antes/depois idêntico).
7. Auditor independente (`tools/f11e/auditor.py`, Python, lê uma cópia do SQLite incluindo WAL):
   B fonte, C registros/IDs, D domínio por aba, E financeiro em centavos, F datas, G/H integridade,
   I esquema vs migrations M001–M018 (comentários SQL normalizados), J isolamento por empresa,
   K checkpoints, M anexos por SHA-256, N estado da empresa.
8. Decisão e publicação (HTML autocontido sanitizado + JSON) com quatro pareceres independentes:
   aprovação de dados, aprovação documental, testes legados (unit + legacy-d1) e prontidão para produção
   (com a lista do que falta).

## Recuperação documental (R152)

- Fonte autorizada: somente os arquivos do inventário privado, lidos em modo somente leitura pelo
  Google Drive para desktop já autenticado na máquina do gestor, pelo caminho por ID
  `G:\.shortcut-targets-by-id\<ID>` (sem varrer o restante do Drive). Download direto por ID só serve
  para arquivos públicos; arquivos privados redirecionam para login e não são contornados.
- Cada arquivo é salvo como `<ID do Drive>.pdf` em `F11E\anexos-entrada`; a cópia é conferida por SHA-256
  contra a origem e o registro privado da recuperação fica em `F11E\saida\documentos` (fora do Git).
- O inventário valida por arquivo: associação única pelo ID no nome (R1), `%PDF-` real, estrutura
  (cabeçalho, `startxref` válido, `%%EOF`, ao menos uma página, sem `/Encrypt`), limite F11D de 8 MiB,
  SHA-256 e ausência de duplicidade (o mesmo arquivo não comprova duas referências). Só então entra no
  `mapa.gerado.json`. O Worker F11D remede o SHA-256 no ensaio.
- `preparar-promocao` ensaia a sequência completa com os PDFs reais num D1 descartável até `LIBERADO`
  (E7) e confirma que o banco persistente ficou byte a byte igual (E8, empresa em `CONFERENCIA`).

## Promoção real (não executada)

Sequência implementada em `tools/f11e/lib/sequence.mjs` (a mesma no ensaio local e no cliente
`lib/remote.mjs`), sempre relendo o estado do servidor:

| Etapa | Mecanismo oficial | Retomada / integridade |
| --- | --- | --- |
| S1 PROGRESS | PROGRESS F11B | aborta em `503 f11_production_release_locked` ou redirecionamento Access |
| S2–S4 | PREVIEW/BEGIN, NEXT (CAS por cursor), FINISH | retoma pelo checkpoint; 503 incerto → relê PROGRESS |
| S5 conferência dos dados | PROGRESS | CONFERENCIA, cursor = total = statements do pacote, registros do pacote |
| S6 anexos | `legacy-attachments/` list, upload, progress, recover | PDF local revalidado (`%PDF-`, tamanho, SHA-256); intenção determinística (reenvio = replay); intenção pendente → recover após os 5 min de assentamento |
| S7 conferência documental | `legacy-attachments/progress` | 0 restantes, 0 intenções; senão `BLOQUEADA_POR_FONTE` |
| S8 RELEASE | RELEASE F11B | só com `--liberar "LIBERAR <n> REGISTROS"`; 503 incerto → relê PROGRESS |
| S9 pós-RELEASE | PROGRESS | job `LIBERADO`; nova execução é idempotente |

O journal append-only fica em `/dados/promocoes/<pacote>.jsonl` (sem bytes de PDF nem credenciais).

**Backup (R153, formato `f11e-backup-d1-2`):** SHA-256 sozinho não é aceito. A coleta é feita NA MÁQUINA
DO GESTOR (Wrangler já autenticado; o contêiner não tem rede) por `tools/f11e/prod-readonly.mjs`:

| Fase | Comando | O que faz |
| --- | --- | --- |
| preflight | `node tools/f11e/prod-readonly.mjs preflight --saida <dir-privado>` | `whoami`, `d1 list/info`, identidade = `wrangler.jsonc`, isolamento (UUIDs distintos), operadora (vínculo ADMIN ativo), ocupação, `d1_migrations` por SELECT, esquema e inventário pré (contagem + impressão digital por tabela), versão ativa do Worker |
| export | `... export --saida <dir> --copia <dir-2>` | um único `wrangler d1 export lunaris-licita-prod --remote --output ...`; segunda cópia com SHA-256 conferido |
| pos | `... pos --saida <dir>` | inventário pós-export e `backup-metadados.json` com metadados vindos só das consultas reais |

Toda consulta remota passa por `assertReadOnly` (um único SELECT/WITH, sem palavras de escrita, DDL, PRAGMA
ou transação). Não usa `d1 migrations list` (executa `CREATE TABLE IF NOT EXISTS`) nem `execute --file`
(API de importação). Limites do D1 contornados por leitura: `pragma_table_info('<tabela>')` por tabela
(junção com `sqlite_master` toca `_cf_KV` → `SQLITE_AUTH`) e no máximo 5 termos por SELECT composto.

Impressão digital de conteúdo (`tools/f11e/lib/fingerprint.mjs`, idêntica em `backup_check.py`): linha =
`quote(c1)||char(31)||...` na ordem de `pragma_table_info`; SHA-256 das linhas em UTF-8 ordenadas por bytes,
com prefixo de tamanho. Detecta alteração de valor sem mudança de contagem.

`backup_check.py` (laudo `f11e-verificacao-backup-2`) exige:

| Check | Critério |
| --- | --- |
| BK1 | SHA-256 do arquivo = declarado = metadados; segunda cópia privada conferida |
| BK2 | dump SQL/SQLite sem `ATTACH`, `VACUUM INTO`, `load_extension`, `writable_schema` |
| BK3 | restauração completa em SQLite descartável local |
| BK4 | `integrity_check` = ok e `foreign_key_check` vazio |
| BK5 | `d1_migrations` restaurado = prefixo exato do repositório, estado admitido (M014/M015) e igual ao remoto pré e pós |
| BK6 | esquema restaurado = migrations do ledger (+ declaradas fora do ledger) e = esquema remoto pré e pós |
| BK7 | formato v2, nome/UUID do D1 PROD, comando de export, versão do Wrangler, saída 0, início ≤ fim, ≤ 24 h desde o fim, tamanho |
| BK8 | tabelas de aplicação restauradas = inventário remoto pré = pós (exclusões só `_cf_*` e `sqlite_*`, justificadas); contagem e impressão digital de TODAS iguais; pré ≠ pós ou impressão ausente → reprova |
| BK9 | empresa identificada no remoto presente, ATIVA, vazia nas tabelas do BEGIN e igual aos metadados |

`--migrations-fora-do-ledger <arquivo>` só é admitido com evidência: migration contígua ao ledger, ausente
dele e com esquema idêntico. Caso real (R153): M015 foi aplicada em PROD na R114 por `d1 execute --file`;
o esquema de PROD é M001–M015, mas `d1_migrations` registra M001–M014. Sem a declaração, BK6 reprova;
com ela, o pacote passa a exigir `reconciliar-ledger.sql` (registro de ledger, escrita remota com
autorização específica) antes de `migrations apply`, que, caso contrário, tentaria recriar M015 e falharia.

`preparar-promocao --backup ... --backup-sha256 ... --backup-metadados ... [--migrations-fora-do-ledger ...]`
gera o pacote da empresa de PRODUÇÃO: plano recalculado com o ID real (o fingerprint F11 é de conteúdo e
coincide entre tenants; o lote e os IDs determinísticos mudam e são conferidos), laudo embutido,
`reconciliacao-plano.json`, `pre-release.sql`, `reconciliar-ledger.sql`, rollback (versão ativa do Worker)
e validade do backup. Ensaio E1–E9 com a empresa de produção em D1 descartável (E1 parte do ledger real,
E2 prova que `apply` sem reconciliar falha, E6b confere `pre-release.sql` antes do RELEASE).

Exige ainda, simultaneamente: auditoria `APROVADO` (inclui documentos), `--fingerprint` igual ao do plano,
`--pacote` igual ao fingerprint do pacote, `--d1-id` igual ao `database_id` de `wrangler.jsonc`,
`--confirmar "PROMOVER <n> REGISTROS EM lunaris-licita-prod FINGERPRINT <fp12>"`, `--backup`,
`--backup-sha256`, `--backup-metadados`, `F11E_PROMOCAO_AUTORIZADA` igual ao fingerprint do pacote, ID da
empresa de produção, sessão Access da operadora, documentos do volume iguais aos do pacote e o serviço
`promotor`; com M015 fora do ledger, também `F11E_LEDGER_RECONCILIADO` igual ao fingerprint do pacote.
Estado R153: backup PROD aprovado (BK1–BK9, 56/56 tabelas), empresa de produção identificada, pacote
preparado; continua bloqueada por: ledger M015 a reconciliar, M016–M018 não aplicadas em PROD, trava de
código F11 (503) e flags no Worker, sessão Access da operadora e autorização expressa.

## R154 — preparação produtiva (`tools/f11e/prod-r154.mjs`)

Fases com gates, executadas na máquina do gestor com a sessão Wrangler autenticada; toda evidência vai
para `--saida` no diretório privado. `ledger` (B1–B10) registra somente M015 com o `reconciliar-ledger.sql`
do pacote (conferido byte a byte; SHA-256 sobre conteúdo com quebras LF). `migrar` (C1–C13) exige
exatamente as pendentes do pacote, executa `wrangler d1 migrations apply --remote` e compara esquema,
dados preexistentes, integridade e ocupação da empresa. `verificar` (F1–F6) é somente leitura. Comandos
de escrita nunca são repetidos às cegas: falha interrompe e relê o estado.

Trava de código (R154): `F11_PRODUCTION_WRITES_LOCKED=true` em `web/ui/worker/f11-prod-release-gate.mjs`
libera apenas `legacy-import/{preview,status}`, `legacy-import-batch/{preview,progress}` e
`legacy-attachments/{list,progress}`; todo o resto F11 responde 503 `f11_production_write_locked`. Só um
deploy autorizado na R155 pode removê-la. Flags F11 vão como secrets (`deploy --secrets-file` com arquivo
temporário privado), nunca no Git.

## R155 — migração para produção (`tools/f11e/prod-r155.mjs`, `r155_auditoria_pos.py`)

Allowlist F11 em código (`f11-prod-release-gate.mjs`): só PROGRESS/PREVIEW/BEGIN/NEXT/FINISH e
list/progress/upload/recover F11D chegam aos handlers; qualquer sub-rota `release` responde 503
`f11_production_release_locked` e o resto 503 `f11_production_write_locked`, sem bypass por env/JWT.
F11D usa `LICITA_PROD_F11_DRIVE_SCOPE=f11d_drive_only` (conexão Drive de produção, sem ligar o F8 geral).
Sequência: `prod-r155.mjs trava` (BEGIN inválido → 503, sem job) → backup + `verificar-backup` →
`preparar-promocao` → deploy → `prod-r155.mjs smoke` → `promotor ... --parar-apos-dados` (PREVIEW
comparado ao pacote antes do BEGIN) → `prod-r155.mjs conferir --fase pos` → `promotor ...` (F11D, para em
`AGUARDANDO_CONFIRMACAO_RELEASE`; `--liberar` recusado) → `conferir --fase pre-release` → export
pós-importação (somente leitura) → `r155_auditoria_pos.py` no Docker sem rede. Sessão Access só pelo
login oficial `cloudflared access login` da operadora; o token vai em `F11E_ACCESS_COOKIE` e nunca é impresso.

## R156 — RELEASE e encerramento (`tools/f11e/prod-r156.mjs`, `r156_*.py`)

Trava por modos em `f11-prod-release-gate.mjs` (`F11_GATE_MODE`): `R156_VERIFICACAO` (só GET progress,
anexos list/progress e `legacy-attachments/content/<ref>`), `R156_RELEASE` (o anterior + POST
`legacy-import-batch/release`) e `ENCERRADO` (todo F11 → 503 `f11_production_routes_locked`; modo
desconhecido = ENCERRADO). Estado atual em PROD: `ENCERRADO`. Sequência usada: `prod-r156.mjs estado` →
`pdfs` (leitura independente) → `r156_pdfs_verificar.py` → backup (`prod-readonly.mjs preflight --modo
pre-release`, `export`, `pos`) → `verificar-backup --modo-bk9 pre-release --pacote <fp>` →
`r156_reconciliacao.py` e `r155_auditoria_pos.py` (fonte = `snapshot/rows.json` + `manifest.json` +
`fonte/Boletos.xlsx` no mesmo diretório) → `ensaiar-release` → deploy `R156_RELEASE` + secret RELEASE →
`estado --modo release` → `release` (uma vez; journal recusa repetição) → remoção dos secrets F11 → deploy
`ENCERRADO` → `estado --modo encerrado` → `pos-release` → `smoke`.

### Procedimento obrigatório de deploy (evitar `main` desatualizada e Worker errado)

1. Publicar `lunaris-licita` somente da raiz do repositório com `wrangler deploy --config wrangler.jsonc`.
   `web/ui/wrangler.jsonc` é o Worker de laboratório `lunaris-licita-f0-laboratorio`: um deploy por engano
   ali na R156 criou esse Worker (sem bindings/rotas); nunca executar deploy em `web/ui`.
2. Antes de qualquer deploy: `git merge-base --is-ancestor aa99f5f HEAD` deve passar (o HEAD contém o
   encerramento F11); a `main` atual não contém o código F11E e não pode ser publicada até o merge.
3. `deploy --dry-run --outdir <tmp>` e conferir no bundle `F11_GATE_MODE = "ENCERRADO"` e a lista de
   bindings (`env.DB (lunaris-licita-prod)`); depois do deploy, `versions view` deve mostrar os 17
   bindings normais, CPU 60000 ms e nenhum secret `LICITA_PROD_F11_*`.
4. Rollback do Worker não reverte o banco; o RELEASE não pode ser repetido.
