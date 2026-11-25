# R153 — F11E: backup produtivo e preparação da promoção

- **ID:** `LICITA-ROD-20261125-153`
- **Sistema:** `licita`
- **Protocolo:** `context/v1`
- **Estado da rodada:** `BLOQUEADA`
- **Detalhe operacional do estado:** `BACKUP_PROD_APROVADO_PACOTE_PREPARADO_PRODUCAO_BLOQUEADA_POR_PENDENCIA_TECNICA`
- **Branch:** `feat/f11e-docker-migracao-20261124` (a partir de `282f8e6`)

## Mandato

Backup produtivo e preparação da promoção (24–25/11/2026), autorizado pelo gestor: consultas somente
leitura no D1 `lunaris-licita-prod` com a sessão Wrangler já autenticada, UM export integral com segunda
cópia privada, restauração apenas em SQLite descartável sem rede, correção do `backup_check.py` e pacote
da empresa de produção. Sem SQL remoto de escrita, migrations remotas, deploy, flags, secrets,
permissões, importação, BEGIN/RELEASE produtivo, Drive ou alteração do volume Docker. A R153 não autoriza
alterações na produção.

## Execução (na máquina do gestor; IDs reais só no diretório privado)

- `tools/f11e/prod-readonly.mjs` (novo): toda consulta passa por `assertReadOnly` (um SELECT/WITH, sem
  escrita/DDL/PRAGMA/transação); não usa `d1 migrations list` nem `execute --file`.
- Preflight G1–G6 PASS: uma conta; identidade do D1 PROD confere com `wrangler.jsonc`; 6 UUIDs distintos
  (PROD isolado de HML/R142/H1C, só identificados); vínculo ADMIN ativo único da operadora; ocupação 0 em
  25 verificações; versão ativa do Worker registrada para rollback.
- Achado de configuração (não bloqueante): UUIDs de HML e H1C em `wrangler.hml.jsonc` e
  `wrangler.f11-h1c.lab.jsonc` não correspondem aos bancos atuais.
- Export único `wrangler d1 export lunaris-licita-prod --remote` (Wrangler 4.135.0): 253.668 bytes,
  2.756 ms, saída 0; segunda cópia com SHA-256 igual. Inventário pré = pós (56 tabelas, 0 alteradas).
- Achado de ledger: PROD registra M001–M014 em `d1_migrations`, mas o esquema é exatamente M001–M015
  (M015 aplicada na R114 por `d1 execute --file`, fora do ledger). `migrations apply` tentaria recriar M015.

## Correções de código

- `backup_check.py` (laudo `f11e-verificacao-backup-2`, metadados `f11e-backup-d1-2`): BK8 cobre TODAS as
  tabelas de aplicação (conjunto restaurado = inventário remoto pré = pós; exclusões só `_cf_*`/`sqlite_*`,
  justificadas), contagem e impressão digital de conteúdo por tabela, pré ≠ pós reprova; BK5/BK6 comparam
  com o histórico e o esquema remotos; BK7 exige comando, versão do Wrangler, saída 0, janela e tamanho;
  BK1 confere a segunda cópia; BK9 confere a empresa identificada. Migration fora do ledger só declarada
  (`--migrations-fora-do-ledger`), contígua e com esquema idêntico. Modelo v1 de contagens parciais removido.
- `lib/fingerprint.mjs` (definição única JS/Python). Pacote de produção: plano recalculado com a empresa
  real, reconciliação, `pre-release.sql`, `reconciliar-ledger.sql`, rollback, validade do backup; ensaio
  E1–E9 parte do ledger real; promoção exige `F11E_LEDGER_RECONCILIADO`.
- Testes f11e 13/13 (equivalência JS×Python, `assertReadOnly`, negativos BK1–BK9, ledger, pacote).

## Resultados

- Backup PROD: APROVADO, BK1–BK9 9/9 com M015 declarada fora do ledger (sem a declaração BK6 reprova, como
  esperado); cobertura 56/56 tabelas; válido até 26/11/2026 00:18 (BRT).
- Empresa de produção: IDENTIFICADA (vínculo ADMIN ativo, ativa e vazia). Pacote: PREPARADO; fingerprint
  F11 de conteúdo igual ao local (por definição); lote e IDs determinísticos recalculados para a empresa
  real; 486 registros, 1.486 statements, 93 NEXT, 17 anexos; 39 títulos / 5.443.628 centavos; 11 baixas /
  2.285.448 centavos. Ensaio E1–E9 PASS em D1 descartável com o ID real; banco Docker persistente
  PRESERVADO (E8; `CONFERENCIA` 1486/1486, empresa local inativa).
- Produção: BLOQUEADA POR PENDÊNCIA TÉCNICA (ledger M015) e aguardando autorizações. Nenhuma escrita remota.

## Ordem futura (cada passo com autorização própria)

1. Novo preflight + export + laudo se o backup vencer. 2. `reconciliar-ledger.sql` (registro de M015).
3. `migrations apply` (M016–M018, SHA-256 do pacote). 4. Deploy que destrave a trava F11 + flags F11.
5. `ocupacao.sql`. 6. PREVIEW/BEGIN/NEXT/FINISH; `pos-importacao.sql`. 7. Anexos F11D; `pre-release.sql`.
8. RELEASE com confirmação própria; PROGRESS `LIBERADO`. 9. Retirar flags temporárias. Rollback do Worker
pela versão registrada no pacote.
