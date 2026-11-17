# LICITA-ROD-20261117-105 — Alinhar regressões F8/F9 à operação real

**Data:** 17/11/2026. **Escopo:** exclusivamente testes Vitest e documentação.

## Evidência operacional
`git pull --ff-only` atualizou `main` para `67cbed0`, e o `tsc --noEmit` passou após PR #54. A suíte `vitest run` executou 80 testes: 78 PASS, 2 FAIL:
1. `src/App.test.tsx` buscava botão "Abrir apresentação da Gabi". O botão/roteamento foram removidos por decisão do gestor de congelar Gemini.
2. `src/tools/types.test.ts` exigia que `providerConfigured=true,cronEnabled=false,dispatchEnabled=false` fosse inválido. O modelo F9 separa estado de preparo do provedor e agendamento: esse estado é válido e não envia e-mail.

## Correção
- O teste do App passa a exigir ausência do botão e diálogo da Gabi.
- O teste F9 valida estado pausado, estado sem provedor e negativas de `dispatchEnabled` sem todos os componentes (provedor + cron). Preserva verificação positiva quando ambos estão prontos.
- **Nenhuma alteração em `App.tsx`, `types.ts`, Worker, APIs, IAM, Cloudflare, D1 ou migrations.** A PR #51 F11 permanece não integrada.

## Aceite e continuidade
Este ajuste é fundamentado em inspeção dos contratos e na saída Windows fornecida. **Ainda falta** executar novamente Vitest completo, TypeScript e build Vite no HEAD corrigido. Se passar, executar deploy Wrangler e verificar versão ativa; sem ativar e-mails externos, OAuth Google Drive ou importador apenas pelo deploy.
