# LICITA-ROD-20261108-033 — F10 Gabi consultiva e release visual

- **Sistema:** `licita`
- **Protocolo:** `context/v1`
- **ID:** `LICITA-ROD-20261108-033`
- **Estado da rodada:** `ENCERRADA` — exclusivamente entrega local da F10 e preparação de release visual, SEM aceite E5/E6/produção financeira ou modelo real.
- **Corte:** 08/11/2026, America/Sao_Paulo.
- **Âncora:** Licita-Round: LICITA-ROD-20261108-033.
- **Base:** F9 final `80c7bf58a0633e86af46ad1b041e037530746136`, PR draft #30.
- **PR F10:** [#31](https://github.com/caiolunardi/Lunaris_Licita/pull/31), branch feat/frontend-f10-gabi-readonly-20261108.
- **Mandato novo:** desenvolver F10 e enviar F0–F10 para main, com publicação SOMENTE visual protegida pelo Access; auditorias R7 E5 funcional e E6 independente logo após o check-up humano visual.
- **Gates:** R7_E5_FUNCIONAL=OPEN, R7_E6=OPEN, LLM_PROD=NO, D1/R2_PROD=NO, SMTP=NO, MIGRACAO_LEGADO=NO, VISUAL_MAIN=AUTORIZADO, DEPLOY_CLOUDFLARE=NAO_VERIFICADO.

## Implementação F10
- `web/ui/src/components/GabiPanel.tsx` responsivo, acessível, conversa limitada em memória; exemplos/links internos e rótulo de dados fictícios, sem rede na demo.
- `web/ui/worker/f10-gabi.mjs` somente leitura, JWT Access RS256/sessão, permissionamento por empresa e negativo R7 em fonte e agregado; respostas com URLs predefinidas, sem conteúdo de documentos ou D1 write.
- `web/ui/worker/f10-gemini.mjs`: adaptador API Gemini 2.5 Flash seguro por `GEMINI_API_KEY` secreto, limite de 5 fatos estruturados, sem documentos/PII em texto livre, timeout e tokens/custo limitados por requisição; **desabilitado** sem flags locais.
- Testes `web/integration/f10-gemini.test.mjs`, `f10-miniflare.test.mjs`, `web/ui/src/gabi/client.test.ts`, `web/ui/tests/e2e/f10.spec.ts`; CI F10 e visual-release, regressões F0–F9 e raiz.
- Production `wrangler.jsonc` raiz preparado para assets React `web/ui/dist/client`, somente /api e /health pelo Worker; sem bindings reais. `npm run build:visual` e workflow CI de dry-run; comando Build da Cloudflare precisa ser alterado no painel antes de a UI entrar no domínio.
- [decisão](../../docs/frontend/ADR_F10_GABI_READONLY_V1.md) · [contrato](../../docs/frontend/F10_API_CONTRACT_V1.md) · [matriz](../../docs/frontend/F10_TEST_MATRIX_V1.md) · [runbook](../../docs/operations/RELEASE_VISUAL_F10_V1.md) · [handoff auditorias](../HANDOFF_F10_AUDITORIAS_20261108.md).

## Prova e continuidade
- Critério local: **13/13 CIs SUCCESS no mesmo HEAD final da PR F10**, F0 testes React/Chromium 390/768/1280, F10 JWT+ACL+Gemini secret, root Node/D1/SQL, teste de bundle root visual e verificador context/v1 31 rodadas com 0 erros. Números e hashes exatos só podem ser afirmados depois de vistos no Actions.
- **Release Cloudflare:** merge autorizado deve ser realizado após os gates locais e registrado por SHA. Nenhuma conclusão sobre deploy real/Access pode ser emitida sem observação externa; se impossível, registrar DEPLOY_NAO_VERIFICADO.
- **Pendências:** configurar Build command Cloudflare, conferir domínio/Access, testes de usuário leigo, auditoria E5/E6, IAM/admin quorum, quotas de Gemini, OAuth Drive, backup independente, SMTP, D1/R2 real, importação de legado e homologação financeira.
