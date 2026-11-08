# F10 — matriz de provas

| Área | Arquivo/prova | Resultado exigido |
| --- | --- | --- |
| Gemini | `web/integration/f10-gemini.test.mjs` | Sem key/flag não chama rede; fake REST não recebe secret no body nem texto livre de documentos; resposta maliciosa usa fallback |
| Worker/D1 | `web/integration/f10-miniflare.test.mjs` | JWT RS256 válido, forjado, expirado, empresas distintas, 403 em ACL agregado, leitura permitida com fonte, zero operação D1 mutável, recusa prompt injection |
| Interface | `web/ui/src/gabi/client.test.ts` e `web/ui/tests/e2e/f10.spec.ts` | 390/768/1280, demo sem IA externa, prompts recusados, fonte allowlist, troca de empresa descarta conversa, API remota sempre 503 |
| Release | `tools/check-visual-release.mjs` e `.github/workflows/visual-release.yml` | raiz aponta React, assets build e Wrangler dry-run sem token, sem D1/R2/vars, sem segredo ou flag, workers.dev e preview desligados |
| Regressão | 13 workflows GitHub Actions (F0–F10, qualidade raiz e gate visual) | mesmos HEAD, SUCCESS; contexto 31 rodadas e zero erros |
| Cloudflare | checagem externa distinta após merge | build do painel/Access/domínio e URL testadas; mera CI GitHub não comprova deploy |
| Usuários | pesquisa futura com leigos e auditoria independente | ainda pendente; exigir compreensão de demo x dados e resposta modelo x fonte |

Para produção de IA real faltam R7 E5/E6, rate limiting/custos, D1 remoto autorizado, egress/privacy, testes de carga, prompt injection adversarial e consentimento. A F10 não finaliza nenhum desses gates.

[decisão](ADR_F10_GABI_READONLY_V1.md) · [API](F10_API_CONTRACT_V1.md) · [runbook](../operations/RELEASE_VISUAL_F10_V1.md).
