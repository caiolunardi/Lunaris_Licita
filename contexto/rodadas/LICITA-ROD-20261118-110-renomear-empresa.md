# LICITA-ROD-20261118-110 — Renomear empresa existente (F1)

## Demanda / evidência
- Captura de tela PROD: gestor autenticado como ADMIN na **Lunaris DEV**. É possível mudar o nome pessoal e criar outra empresa, mas não renomear a empresa atual.
- A esposa usará `lunaris.licitacoes@gmail.com` em empresa operacional isolada; não adicionar vínculo à empresa DEV nem importar dados reais na empresa DEV.
- Identidade própria e cadastro multiempresa estão implantados em PROD (PR #61, release Cloudflare anterior). O conteúdo deste PR **não foi implantado**.

## Alterações propostas — PR #62
- Backend `web/ui/worker/f1-account-management.mjs`: `PATCH /api/v1/companies/:id/name`; requer JWT Cloudflare Access, sessão ativa não revogada, `ADMIN` da empresa de destino; valida corpo estrito `name`, `expectedName`, `intentId`; nomes novos 3–180 chars.
- Compara `expectedName` ao nome atual e usa CAS `WHERE id=? AND nome=?`; verifica membership ADMIN dentro da UPDATE; em batch SQL atômico grava `operacoes` somente quando `changes()=1`, seguida de auditoria `eventos_auditoria` com alteração anterior/novo. Em conflito: 409, sem apagar registros.
- UI `web/ui/src/identity/IdentityPage.tsx`: **Renomear empresa selecionada** visível apenas para ADMIN da empresa ativa; `Salvar nome da empresa`; hook de sessão preserva o contexto ativo e os demais vínculos após salvar.
- Testes Node `web/tests/f1-account-management.test.mjs`; Miniflare D1 local `web/integration/f1-account-d1.test.mjs`; Vitest de `IdentityPage` e `useIdentity`.
- Schema D1 sem mudança, **nenhuma migration**, sem nova variável ou alteração no Google Drive.

## Gates pendentes
- Rodar na branch PR #62: `node tools/f1-primeiro-acesso-check.mjs` (backend, integração D1 local, typecheck, Vitest e build).
- Conferir preservação do ID e dados existentes, negativa entre empresas, replay, auditoria e CAS.
- Só após PASS, merge por squash e deploy `npx wrangler deploy` controlado. Não executar SQL manual nem excluir dados fictícios.

## Situação nesta rodada
Código e testes preparados em PR #62, sintaxe JS verificada. Simulação SQLite offline do encadeamento `UPDATE -> op changes() -> auditoria` cobriu sucesso (1/1/1) e CAS obsoleto (0/0/0), mas não substitui teste Miniflare. Sem merge nem deploy.
