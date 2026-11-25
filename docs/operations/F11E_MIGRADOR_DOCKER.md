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
| `docker compose run --rm migrador promover --alvo local-teste` | Ensaia o protocolo PREVIEW/BEGIN/NEXT/FINISH/RELEASE contra D1 local que parte sem as tabelas F11 (como PROD). |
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
  (`F11E_ANEXOS_DIR`), com `mapa.json` = lista de `{aba, idOrigem, campo, arquivo}`.
- Saída privada em `/saida`: padrão `%LOCALAPPDATA%\Lunaris\Licita\F11E\saida` (`F11E_SAIDA_DIR`);
  contém `relatorio-ultimo.html`/`.json`, histórico e o pacote exportado. **Fora do Git.**
- Serviço `promotor` (perfil `promocao-real`): único com rede, entrypoint `promover`. Não é usado por
  nenhum comando acima. O disco inteiro do Windows e o socket do Docker **não** são montados.

## Etapas do `validar`

1. Ambiente (versões, rede isolada, montagens).
2. Suítes existentes dentro do contêiner. Falhas cujo conjunto de nomes é exatamente o reproduzido no
   commit-base `e76832d` sem nenhum arquivo F11E são classificadas `FAIL_PREEXISTENTE` (continuam
   bloqueando o resultado geral, mas são separadas de regressões).
3. Fonte: SHA-256 de rows.json e do XLSX conferidos com o manifesto; plano F11 (fingerprint, statements,
   NEXT, referências documentais).
4. Anexos: `mapa.json` + SHA-256 de cada PDF; sem PDF real o estado é `BLOQUEADA_POR_FONTE` (nunca simulado).
5. Resiliência R1–R14 com os dados reais num D1 descartável: falha antes/depois do commit do lote,
   reenvio duplicado, NEXT obsoleto, reinício do processo, erro SQL no meio do lote (rollback atômico),
   FINISH idempotente, RELEASE bloqueado com pendências.
6. Importação real persistente (`/dados/d1-real/atual`) e reexecução P1–P6 (digest antes/depois idêntico).
7. Auditor independente (`tools/f11e/auditor.py`, Python, lê uma cópia do SQLite incluindo WAL):
   B fonte, C registros/IDs, D domínio por aba, E financeiro em centavos, F datas, G/H integridade,
   I esquema vs migrations M001–M018 (comentários SQL normalizados), J isolamento por empresa,
   K checkpoints, M anexos por SHA-256, N estado da empresa.
8. Decisão e publicação (HTML autocontido sanitizado + JSON).

## Promoção real (não executada)

Exige, simultaneamente: auditoria `APROVADO` (inclui documentos), `--fingerprint` igual ao do plano,
`--pacote` igual ao fingerprint do pacote, `--d1-id` igual ao `database_id` de `wrangler.jsonc`,
`--confirmar "PROMOVER <n> REGISTROS EM lunaris-licita-prod FINGERPRINT <fp12>"`, `--backup` +
`--backup-sha256` de backup PROD conferido, `F11E_PROMOCAO_AUTORIZADA` igual ao fingerprint do pacote, ID da empresa de produção,
sessão Access da operadora e o serviço `promotor`. O cliente aborta se o Worker responder
`503 f11_production_release_locked`. Hoje continua bloqueada por: trava de código F11 (503) no Worker,
M016–M018 não aplicadas em PROD, backup PROD ausente e PDFs reais ausentes.
