# Handoff canônico — F10 → inspeção visual → auditorias R7 E5/E6

Data 08/11/2026. F10 [PR #31](https://github.com/caiolunardi/Lunaris_Licita/pull/31) stack F0–F10, rodada [033](rodadas/LICITA-ROD-20261108-033-f10-gabi-visual.md). Base final F9 `80c7bf58a0633e86af46ad1b041e037530746136`. Acompanhar SHA FINAL F10 em PR e 13/13 Actions.

## Regras da transição
1. O responsável autorizou merge de todas as etapas para **apenas testar telas em ambiente protegido**. Não habilitar D1/R2 financeiro real nem GEMINI_API_KEY, OAuth Drive ou e-mail. O nome do Worker é `lunaris-licita` e o Cloudflare Access deve proteger todo o hostname, inclusive assets.
2. Antes/depois do merge consolidado main, obter SHA do commit e CI. O build externo depende do painel Cloudflare: branch main, root /, Build `npm run build:visual`, Deploy `npx wrangler deploy`. Sem acesso/log externo, status **DEPLOY_NAO_VERIFICADO**, não inventar data de publicação.
3. Concluir inspeção visual humana nos três breakpoints, visita a cada tela e estados vazios/erros. Gabi demo não é IA real; leitura de empresa e dados real continua fechada até auditoria.
4. Rodadas seguintes: (a) R7 E5 homologação funcional ponta a ponta, incluindo moeda, D1/R2, JWT/tenant/ACL, backup/retencão, Cloudflare, OAuth Drive e outbox; (b) R7 E6 revisão adversarial independente, incl. Gabi prompt-injection, quotas e consentimento do Gemini; (c) testes reais de usuário/a11y; (d) só então gate de produção de dados.
5. Antes de conectar Gemini, configurar secret `GEMINI_API_KEY` em runtime Cloudflare, nunca no Git; falta prova de privacidade, custo, quota e rate limiting. A F10 usa restrição test_local_only, não promove para produção por definição. Nenhuma tool de escrita.
6. Se alguma tela não puder ser exibida, revisar logs Cloudflare, não liberar API real nem desfazer proteção Access. Rollback Worker Versions.

## Documentos
[decisão](../docs/frontend/ADR_F10_GABI_READONLY_V1.md) · [API](../docs/frontend/F10_API_CONTRACT_V1.md) · [matriz](../docs/frontend/F10_TEST_MATRIX_V1.md) · [runbook](../docs/operations/RELEASE_VISUAL_F10_V1.md) · [rodada](rodadas/LICITA-ROD-20261108-033-f10-gabi-visual.md).

## Atenção
Main não substitui os contratos de auditoria. Não marcar E5/E6 como homologadas. Não afirmar "já publicado" sem Cloudflare Build success e smoke. Código de F10 funciona em laboratório e foi preparado para demonstrar UX com dados fictícios.
