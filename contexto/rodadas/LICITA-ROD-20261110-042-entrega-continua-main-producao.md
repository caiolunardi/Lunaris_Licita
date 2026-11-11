# LICITA-ROD-20261110-042 — Mandato de entrega contínua main/produção

- **Sistema:** `licita`
- **Protocolo:** `context/v1`
- **ID:** `LICITA-ROD-20261110-042`
- **Estado da rodada:** `ENCERRADA`
- **Corte:** 2026-11-10, America/Sao_Paulo

## Decisão expressa do responsável

Todas as implementações visuais do Lunaris Licita devem entrar progressivamente na **`main` e na produção**, como acontece nos projetos `Lunaris_Acervo` e `Lunaris_Site`. O objetivo prioritário é **entregar todas as funcionalidades**, e não prolongar a cadeia de homologações, gates e auditorias. As auditorias abrangentes, revisões de segurança independentes e consolidação de pendências ficam para a fase final.

## Alteração do fluxo

- Em 10/11, PR privado #41 integrou a cadeia A0–A2 na `main`, SHA `9d44137db38ca612f57fa6860614bb112c2b44e8`.
- A configuração `wrangler.jsonc` de produção permanece no Worker `./web/ui/worker/index.mjs`, ainda sem bindings D1/R2; código na `main` não implica backend financeiro produtivo. Não afirmar que as APIs A2 HML foram publicadas em produção.
- Diretriz operacional nova: [entrega contínua main/produção](../../docs/operations/POLITICA_ENTREGA_CONTINUA_MAIN_PRODUCAO.md).
- Desenvolvimento visual: implementar, efetuar build/smoke breve, integrar na `main`, publicar e conferir o site. Laboratório público e auditoria independente não são gate para UI.
- Desenvolvimento funcional: integrar frontend + backend conforme recurso pronto, preservando autenticação, segregação por empresa e integridade das operações reais. Migração real do legado ao final.

## Estado da entrega deste registro

**Decisão e documentação incorporadas ao GitHub privado.** Não há alteração de código da aplicação nem evidência de deploy Cloudflare por esta rodada; apenas a política de continuidade foi atualizada. O histórico anterior permanece preservado para rastreabilidade. Auditoria E5/E6 e migração continuam pendentes.
