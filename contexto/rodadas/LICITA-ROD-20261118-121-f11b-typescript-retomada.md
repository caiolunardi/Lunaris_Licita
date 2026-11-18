# LICITA-ROD-20261118-121 — F11B: tipagem TSX da retomada e gate fail-fast

- **ID:** `LICITA-ROD-20261118-121`
- **Sistema:** `licita`
- **Protocolo:** `context/v1`
- **Estado da rodada:** `RELATORIO_RECEBIDO`
- **Corte:** `2026-11-18`
- **PR:** `#68`, branch `feat/f11-batches-m017-20261118`.
- **Base de correção:** `021b4b0c230055c09e502b4f9638d7649d3219fa`.

## Evidência operacional recebida — segundo gate do gestor

No Windows, `node tools/f11-batches-check.mjs` retornou:
- **4/4 Miniflare F11B/M017 PASS**: BEGIN protege empresa, ADMIN vinculada recupera empresa bloqueada, checkpoint de 16 INSERTs com replay abortado, FINISH reconcilia e mantém bloqueio;
- **25/25 Node F11B/F11 PASS**;
- **4/4 Miniflare F11 original PASS** com 470 registros/1.414 SQL em ensaio local;
- **3/3 regressão financeira M015 PASS**;
- **4/4 identidade multiempresa F1 PASS**.
- A compilação de frontend **FALHOU com 9 erros TypeScript** no único arquivo `web/ui/src/tools/LegacyMigrationPanel.tsx`, sobretudo `TS18047 current possibly null` e `TS7022 next implicitly any`. O script interrompeu antes do Vitest, build e validação Context; **não houve `F11_BATCHES_LOCAL_SCOPED_GATES_PASS`**.

## Diagnóstico

`const first = post<JobResponse>('begin')` retorna `job: Job|null`. Apesar da verificação de `if (!current)`, a variável `let current=first.job` era mutável e reatribuída dentro do loop de retomada. O TypeScript não conseguia provar sua não nulidade em cada iteração; `const next` também perdeu inferência explícita.

## Correção candidata

- Separar `const initialJob = first.job`, validar nulo, fingerprint e total, só então atribuir `let current: Job = initialJob` (não nulo por tipo).
- Declarar a resposta de cada passo `const response: JobResponse`; validar `const confirmed = response.job` antes de substituir o estado e manter fingerprint imutável.
- No FINISH, confirmar `confirmed.estado==='CONFERENCIA'` e fingerprint antes de atualizar o estado da tela.
- Acrescentar ao começo de `node tools/f11-batches-check.mjs` um **preflight de `npm --prefix web/ui run typecheck`**, evitando repetir minutos de D1 quando o frontend tiver erro. O gate integrado continua repetindo TypeScript e executando o Vitest/build completos.

O código foi inspecionado no repositório e alterado somente na branch candidata. **Não houve execução real do TypeScript no Windows após a correção neste momento**; a verificação de código não substitui o teste do operador.

## Próximo gate e restrições

Na branch F11B, `git pull --ff-only` seguido de `node tools/f11-batches-check.mjs`. Exigir frontend TypeScript PASS inicial, 4/4 D1/M017, 25/25 Node, 4/4 D1 original, 3/3 M015, 4/4 F1, 110/110 Vitest, build/budget e Context delta sem regressões, encerrando com `F11_BATCHES_LOCAL_SCOPED_GATES_PASS`.

Depois de passar ainda restam CPU Cloudflare/Workers Free, integração real HTTP/auth dos lotes, reconciliação dos anexos, backup e execução real autorizada. **M017 PROD não aplicada, flags OFF, nenhum deploy, merge, e-mail, Google Drive ou Sheets alterado.**
