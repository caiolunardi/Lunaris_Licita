# LICITA-ROD-20261108-023 — F1 identidade, empresa e sessão locais

- **Sistema:** `licita`.
- **Protocolo:** `context/v1`.
- **ID:** `LICITA-ROD-20261108-023`.
- **Corte/fuso:** 2026-11-08, America/Sao_Paulo.
- **Estado da rodada:** `EM_EXECUCAO` — código preparado e Workerd local validado, CI/aceite final pendentes.
- **Mandato:** responsável autorizou implementar F1 após F0, mantendo desempenho, identidade visual e isolamento da R7 E5/E6.
- **Branch:** `feat/frontend-f1-identity-shell-20261108`; PR #22 draft sobre F0 PR #21.
- **Âncora Git:** `Licita-Round: LICITA-ROD-20261108-023`.
- **Ready para Cloudflare remoto:** `NO`.
- **Worker PROD, HML, D1/R2 remotos, dados reais, migrations, main:** `NAO_ALTERADOS`.

## Entregas
- Backend `web/ui/worker/f1-identity.mjs`: autenticação `cf-access-jwt-assertion` RS256 via R7, JWT issuer/aud/exp, sujeito/usuário ativo, empresa ativa/papel e revogação de sessão com journal pela R7. API somente local, sem D1/flag por padrão.
- UI `web/ui/src/identity/`: perfil, seletor, estados 401/403/503, auto contexto em empresa única, 2 empresas e sem vínculo; fixtures explicitamente identificadas; troca de tenant em memória com cancelamento de fetch e reset de contexto; Gabi permanece visual/inativa.
- Testes Miniflare workerd com schema 0001–0013 e chaves RSA sintéticas, 13 cenários, todos passando na [execução local 42487287565](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/42487287565). CI React/Chromium (15 Vitest, 8 Chromium) e raiz aprovadas no SHA `7620316f`. Novo teste negativo de hostname remoto acrescentado e aprovado no SHA `a58ab5be`; conferir a CI do SHA final após documentação.
- Fontes: [ADR identidade](../../docs/frontend/ADR_F1_IDENTIDADE_SHELL_V1.md), [contrato API](../../docs/frontend/F1_API_CONTRACT_V1.md).

## Não concluído
Cloudflare Access real remoto, sessão SSO do provedor, E5/E6, banco HML/produtivo, auditoria independente, LCP/INP de campo e aceite humano. Nenhuma fonte fictícia autoriza API R7. PRs empilhadas não foram mescladas.

## Próxima ação
Conferir CI final da UI e de contexto, medir build e navegadores 390/768/1280, auditar segurança do fluxo JWT/CSRF e acessibilidade, obter aceite humano da F1 antes de F2. Não operar D1 remoto nem restaurar dados legados.
