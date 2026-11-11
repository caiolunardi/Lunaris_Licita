# LICITA-ROD-20261110-044 — D1 produtivo: configuração e primeiro ADMIN

- **Sistema:** `licita`
- **Protocolo:** `context/v1`
- **ID:** `LICITA-ROD-20261110-044`
- **Estado da rodada:** `EM_EXECUCAO`
- **Corte:** 2026-11-10, America/Sao_Paulo

## Mandato

O responsável autorizou a próxima etapa após confirmar que F0–F10 visuais estão concluídas. Objetivo: **ativar D1 próprio de produção, primeiro administrador e serviços existentes F1–F7**, sem refazer interfaces e sem antecipar auditoria ampla. Legado somente no encerramento.

## Código incorporado diretamente em main

1. `web/ui/worker/f1-identity.mjs`: `GET /api/v1/setup/identity`, disponível somente em modo `prod`, JWT Cloudflare Access RS256 validado, após consulta da lista de sessões revogadas. Retorna apenas `verified`, `issuer`, `subject`, `expiresAt`; não cria usuário, ADMIN ou empresa.
2. `tools/prod-bootstrap.mjs`: script interativo local gera `.wrangler/prod-bootstrap.sql` ignorado pelo Git, com uma empresa, um usuário real e vínculo ADMIN. Valida 13 migrations + SQL em SQLite em memória. Exige identidade verificada no endpoint acima; nunca executa SQL remoto.
3. `tools/prod-d1-bind.mjs`: prepara alteração do `wrangler.jsonc` produtivo a partir de UUID D1 real, bloqueando UUID HML/fictício, mantendo o Worker visual, `keep_vars` e habilitações F1–F7. Sem credenciais ou dados pessoais em código.
4. `web/tests/prod-d1-bootstrap.test.mjs`, `web/tests/prod-identity-setup.test.mjs`: contratos de exclusão HML/UUID falso, bootstrap SQL/FK offline e autenticação de endpoint. Estes testes **ainda não foram executados** nesta sessão.
5. [Procedimento objetivo](../../docs/operations/ATIVACAO_D1_PRODUCAO_V1.md), sem importar dados anteriores.

## Estado verdadeiro

- `PROD_D1_UUID=AINDA_NAO_OBTIDO`. Sem acesso operacional à sessão Cloudflare do usuário; a configuração versionada `wrangler.jsonc` **ainda não tem binding D1**.
- `REMOTE_MIGRATIONS=NAO_EXECUTADAS`, `BOOTSTRAP_REAL=NAO_EXECUTADO`, `PROD_F1_F7=NAO_ATIVADOS`.
- O único pedido técnico ao usuário é executar `npx wrangler d1 list` no Windows (após `git pull`), identificar `lunaris-licita-prod`; se não existir, criar uma vez com `npx wrangler d1 create lunaris-licita-prod` e informar **somente UUID**. A partir daí o agente pode integrar `wrangler.jsonc` real diretamente na main. Não pedir secrets, token, AUD, email ou subject no chat.
- Depois configurar secrets Access no Worker, migrations D1 novas 0001–0013, endpoint autenticado e primeiro ADMIN; somente então homologar primeira gravação real. Não reutilizar D1 HML nem importar o Apps Script antecipadamente.

## Próxima atividade

Aguardar o nome/UUID **real** do D1 produtivo fornecido pela saída Wrangler e finalizar binding versionado + ativação remota assistida. Prosseguir com F8/R2, F9/F10 em seguida. Não reabrir implementação visual F0–F10.
