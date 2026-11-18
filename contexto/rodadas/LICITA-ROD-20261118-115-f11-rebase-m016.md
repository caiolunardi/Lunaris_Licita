# LICITA-ROD-20261118-115 — F11 reconciliada à main e staging M016

- **ID:** `LICITA-ROD-20261118-115`
- **Sistema:** `licita`
- **Protocolo:** `context/v1`
- **Estado da rodada:** `PREPARADA`
- **Corte:** `2026-11-18`


**Estado:** CANDIDATO NÃO HOMOLOGADO, SEM DEPLOY OU SQL REMOTO.
**Main base:** `adbd583302395581d41ac14154883bd80920d82f`.
**Origem do código:** PR #51 draft, construída antes das PRs #61–#66.

## Escopo desta transposição
- Preserva a M015 já adotada para receitas e comprovantes e o painel F3/F7R. Nunca reaplicar M015.
- Transpõe o importador de 21 abas/350 campos, conversões, snapshot, API F11, vínculo interno Google Access e painel em Configurações.
- Staging renumerada para `migrations/0016_f11_legado_staging.sql` (**M016**); a versão antiga da F11 com nome 0015 não pode ser aplicada.
- Roteamento preserva accountManagement, independentIncome, financeEvidence, F8, F9 e demais módulos.
- Nenhuma alteração de variables, secrets, Cloudflare Access, banco remoto, planilha Google, Drive/anexos, cron ou e-mail. Flags F11 ausentes por padrão.
- Login apenas por Cloudflare Access Google. Operadora tem autorização condicionada ao JWT, e-mail exato e empresa D1 configurada. Empresa importada deve estar vazia; a empresa DEV com registros de teste possui registro financeiro.

## Gates ainda não realizados nesta sessão
- `node --test web/tests/f11-*.test.mjs`; `npm --prefix web/ui run check`; regressões F1–F9.
- Ensaio de migrations M001–M016 em SQLite/Miniflare e `db.batch` transacional com integridade de FKs/rollback, casos sintéticos em escala representativa de 470+ registros.
- Validar envio zero de avisos e que contas de baixa ambígua não sejam quitadas automaticamente.
- Backup testado de PROD; Google Access Allow restrito; escolher tenant novo/vazio; recapturar snapshot vivo da planilha e anexos; prévia e conciliação; fingerprint autorizado; importação em janela; conferência; cópia e hash dos anexos; somente então corte.

**NÃO FAZER MERGE, DEPLOY NEM APLICAR M016 sem testes e autorização operacional.**
