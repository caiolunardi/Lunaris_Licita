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
| `docker compose run --rm migrador preparar-promocao` | Gera o pacote verificável (manifesto, fingerprint, SQL de ocupação e pós-importação, plano M016–M018) e ensaia o mecanismo num D1 local descartável. Não executa nada remoto. |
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

**Backup:** SHA-256 sozinho não é aceito. `promover --alvo cloudflare` executa `backup_check.py` na hora e
exige o laudo `f11e-verificacao-backup-1` aprovado para o mesmo arquivo, D1 e empresa: BK1 SHA-256
(declarado e metadados), BK2 formato sem comandos perigosos, BK3 restauração completa em SQLite
descartável, BK4 `integrity_check`/`foreign_key_check`, BK5 `d1_migrations` = prefixo exato M001–M015,
BK6 esquema idêntico ao das migrations, BK7 identidade (nome/UUID do D1 PROD, idade ≤ 24 h, comando
`wrangler d1 export lunaris-licita-prod --remote`), BK8 contagens iguais às lidas no export
(`contagens-backup.sql`, `backup-metadados.modelo.json` no pacote), BK9 empresa de destino ativa e vazia.

Exige ainda, simultaneamente: auditoria `APROVADO` (inclui documentos), `--fingerprint` igual ao do plano,
`--pacote` igual ao fingerprint do pacote, `--d1-id` igual ao `database_id` de `wrangler.jsonc`,
`--confirmar "PROMOVER <n> REGISTROS EM lunaris-licita-prod FINGERPRINT <fp12>"`, `--backup`,
`--backup-sha256`, `--backup-metadados`, `F11E_PROMOCAO_AUTORIZADA` igual ao fingerprint do pacote, ID da
empresa de produção, sessão Access da operadora, documentos do volume iguais aos do pacote e o serviço
`promotor`. Hoje continua bloqueada por: trava de código F11 (503) no Worker, M016–M018 não aplicadas em
PROD, backup PROD com laudo ausente e PDFs reais ausentes.
