# Integração funcional F1–F7 na main — próximo passo operacional

**Corte:** 10/11/2026 (São Paulo). **Estado:** código de runtime produtivo integrado à `main`; infraestrutura produtiva não configurada pelo assistente.

## Código já implementado
- `web/ui/worker/a1-runtime-gate.mjs`: libera F1/F2 em `https://licita.lunaris.dev.br` somente com `env.DB`, `APP_ORIGIN`, `LICITA_PROD_F1F2_ENABLED=f1_f2_live`, sem parâmetros HML e sem pin JWKS.
- `web/ui/worker/a2-runtime-gate.mjs`: libera F3–F7 no mesmo origin somente depois de F1/F2 produtiva e `LICITA_PROD_F3F7_ENABLED=f3_f7_live`, sem parâmetros HML. Handlers F1–F7 existentes continuam exigindo JWT Cloudflare Access assinado, sessão não revogada, vínculo ativo e autorização por empresa; mutações exigem Origin correto, integridade e journal conforme módulo.
- Páginas de identidade, cadastros e financeiro adaptadas para não chamar dados produtivos de "laboratório D1 local".
- Testes novos `web/tests/f1f2-production-gate.test.mjs` e `web/tests/f3f7-production-gate.test.mjs`. Ainda não há execução automatizada dos novos testes no SHA privado; não afirmar PASS.

## Para ativar a funcionalidade de verdade

1. **D1 separado de produção**: criar/selecionar `lunaris-licita-prod`, associar a binding `DB` em `wrangler.jsonc` com UUID real; não reutilizar `lunaris-licita-hml` nem a base do Apps Script.
2. Aplicar as 13 migrations em ordem ao D1 novo, uma vez só; não importar histórico ainda. Um cadastro inicial de usuário administrador e vínculo de empresa depende de identidade `access_issuer/access_subject` efetiva e procedimento controlado; nunca promover usuário anônimo a ADMIN por padrão.
3. Configurar `APP_ORIGIN=https://licita.lunaris.dev.br`, `ACCESS_TEAM_DOMAIN`, `ACCESS_AUD` e as duas flags acima no Worker de produção. JWKS é validado remotamente, não usar pin HML temporário.
4. Implantar Worker `lunaris-licita` a partir da `main` e conferir UI→API→D1 para uma empresa autorizada. Não é preciso refazer telas.
5. Em seguida, conectar F8 documentos ao R2 produtivo, F9 administração e F10 Gabi com Gemini se configurada. **Migração dos dados legados segue prevista somente na etapa final.**

O bloqueio por ausência de configuração não é uma etapa de auditoria: impede que o sistema afirme ter gravado finanças sem possuir banco. O mandato vigente continua ser **entregar todas as funcionalidades primeiro**, concentrando auditoria ampla e revisões independentes no fechamento do projeto.
