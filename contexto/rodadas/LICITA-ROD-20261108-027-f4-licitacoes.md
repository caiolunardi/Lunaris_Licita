# LICITA-ROD-20261108-027 — F4 licitações, itens e resultados por item

- **Sistema:** `licita`.
- **Protocolo:** `context/v1`.
- **ID:** `LICITA-ROD-20261108-027`.
- **Corte/fuso:** 2026-11-08, America/Sao_Paulo.
- **Estado da rodada:** `EM_EXECUCAO` — UI, Worker, suíte local e documentação em PR #25; fechar somente após provas verdes no HEAD.
- **Mandato:** desenvolver F4 após F3 e **documentar integralmente** para retomada independente de conversas.
- **PR:** [#25](https://github.com/caiolunardi/Lunaris_Licita/pull/25) draft, branch `feat/frontend-f4-licitacoes-20261108`, base F3 PR #24.
- **Âncora Git:** `Licita-Round: LICITA-ROD-20261108-027`.
- **Sem merge/deploy:** `YES`; `main`, PROD, HML, D1/R2 remotos, migrations 0001–0013 e legado `NAO_ALTERADOS`.
- **Gates:** `R7_E5_FUNCIONAL=OPEN`; `R7_E6=OPEN`; `F4_REMOTO=BLOCKED`; `F4_AUDITORIA_INDEPENDENTE=PENDING`.

## Escopo implementado
- `web/ui/worker/f4-tenders.mjs`: JWT Access/R7 session, membership/role, ACL negativa por LICITACAO/LICITACAO_ITEM/DOCUMENTO/EMPENHO; GET lista keyset e ficha integral (até 500 itens/100 outros vínculos); POST create tender, POST create item, PATCH CAS para metadados e item pendente; reutilização dos R7 `decideAwardItem`, `closeCommercialCycle` e `reopenCommercialCycle`; vinculação de metadado documental preexistente (sem bytes). Criação/edição F4 em D1.batch entidade+journal+auditoria; sem DELETE.
- `web/ui/src/tenders`: `TenderPage.tsx` lazy, telas `/licitacoes`, filtros por ano, estado e nome, ficha, criação/edição, itens, decisão com ganho parcial, documentos existentes/compromissos relacionados e histórico de ciclo; demo fictícia segregada por empresa, responsividade 390/768/1280.
- `web/integration/f4-miniflare.test.mjs` e `.github/workflows/f4-licitacoes.yml`: JWT RSA sintético, 13 migrations, proibição de produção, tenant/ACL, duas linhas com resultados diferentes, nenhuma geração automática de empenho/recebível; suites de UI/TS e browser.
- Contexto: decisão arquitetural, contrato de API, matriz de testes, pendências P110–P113, índice, STATUS e handoff para F5.

## Limites
- **Resultado ganho por item não cria empenho, nota ou conta a receber.** F5 é responsável por empenho e compras. F6 notas/entrega e F7 recebimentos.
- Documentos apenas metadados tipados e vinculação autorizada de documento **já existente**; sem upload, download, R2, Drive, bytes SHA ou importação de edital. R7 E5/E6 e F8 ainda devem provar integralmente a camada documental.
- Sem alteração de schema, migração de legado, acesso remoto Cloudflare, credenciais ou cron. Regras granularizadas de segurança dependem de auditoria independente antes de publicar.

## Próxima etapa
Concluir CI no SHA final, obter evidência do status correto, registrar encerramento técnico local **sem inventar auditoria independente**. Depois seguir F5 (empenhos e compras) a partir da PR #25, nova branch + PR draft, com D1/testes por fatia. Não integrar as PRs empilhadas nem publicar sem consentimento.
