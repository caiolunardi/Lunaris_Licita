# LICITA-ROD-20261116-088 — F5 integrada e F6 iniciada na main: checkpoint final do chat

- **ID:** `LICITA-ROD-20261116-088`
- **Sistema:** `licita`
- **Protocolo:** `context/v1`
- **Estado da rodada:** `EM_EXECUCAO`


- Data: 16/11/2026 (America/Sao_Paulo).
- Fonte canônica: `caiolunardi/Lunaris_Licita`, repositório privado.
- Evento Git: PR #44 integrada em `ca4087f9039ff73e730c82d126d76cf9c35c208b`; PR #45 integrada em `8c6beb69332733ae67bf3b36077ee14e5d0b9cf6`.
- Estado: **F5 CORREÇÃO INTEGRADA / HOMOLOGAÇÃO DO NOVO HEAD PENDENTE; F6 TRANSIÇÃO INTEGRADA / HOMOLOGAÇÃO REMOTA PENDENTE**.
- Sem D1 remoto, migração, escrita financeira, R2, secrets, bindings, Access ou deploy Cloudflare nesta rodada.

## F5 (rodada 085 / PR #44)

O formulário de compras começa sem preço de custo, exigindo custo unitário de aquisição informado pelo operador, separado do preço de venda do empenho. A ficha detalha custo de compra e preço de venda; análise F4 não atualiza automaticamente documentos F5. Regressões Vitest e Playwright foram atualizadas. A integração ocorreu sem mudança do backend financeiro, schema ou D1.

A compra `534534543`, empenho `908080` e fornecedor `Anagato Informática` constituem **dados fictícios de ensaio** declarados pelo responsável, embora persistidos na base PROD. Os valores de R$ 2.000,00 na precificação F4 e R$ 3.200,00 na compra também foram fictícios. Não tentar “corrigir custo real” dessa fixture nem gerar atos F6, recebíveis, remessas, notas ou previsões reais dela. Identificação/saneamento histórico auditável pendente (P244). Retificação auditável de custos em futuras compras reais é backlog P243, não bloqueia a prevenção do PR #44.

## F6 (rodadas 086/087 / PR #45)

A UI de Envios/Notas, o Worker F6 e o motor R7 já existiam. A PR #45 integra os ajustes da entrada operacional: rótulo de preço de venda ao órgão em notas internas, aviso inequívoco de que registro e conciliação não comprovam **emissão de NF-e na SEFAZ**, nomes/mensagens adequados e teste Playwright ajustado para renderização posterior à seleção da origem. A branch da F6 foi reconciliada por merge com a main F5 preservando pendências, rodadas e docs de ambas, sem escrita D1.

## Provas efetivamente disponíveis

- PR #44 e PR #45: ambos **merged**, confirmado via GitHub; main após PR #45: `8c6beb6` (antes desta rodada documental).
- F5: 11 verificações estáticas do código aprovadas; F6: verificação estrutural de preço, avisos, ordem da asserção E2E e ausência de mudanças em backend/migrations aprovada.
- **Não executados neste chat:** Vitest, TypeScript/Vite/build, Node/Workerd/Miniflare, Playwright/Chromium, `verify-context`, GitHub CI privada ou Wrangler.
- **Não comprovados:** deploy automático ou manual do novo HEAD, versão Cloudflare ativa, comportamento produtivo após publicação, nem F6 funcional escrita/read remote. Histórico de testes anteriores não valida automaticamente os commits novos.

## Comandos de validação após atualizar o clone Windows

Preservar `web/ui/package-lock.json` alterado localmente; não executar `npm ci` que descarte a cópia sem decisão explícita.

```powershell
cd D:\Projetos\Lunaris_Licita
git switch main
git pull --ff-only
npm --prefix web/ui test
npm --prefix web/ui run build
$env:LICITA_PYTHON = (& py -3 -c "import sys; print(sys.executable)").Trim()
node --test web/integration/f5-miniflare.test.mjs web/integration/f6-miniflare.test.mjs
node tools/verify-context.mjs . context.config.json
```

Miniflare pode exigir dependência previamente instalada na raiz. Playwright `npm --prefix web/ui run test:e2e -- --project=chromium --grep "F5:|F6 "` é opcional se Chromium disponível.

Se as provas acima estiverem verdes, publicar com o build existente via `npx wrangler deploy --config wrangler.jsonc` (sem migrations, D1 remoto, secrets, R2 ou bootstrap) **somente em ambiente do responsável** e conferir versão do Worker. O merge em `main` não prova publicação.

## Próxima etapa de homologação no navegador

1. F5 `/compras`: abrir `Registrar compra`, selecionar empenho com saldo e verificar que **custo do fornecedor começa em branco**, sem submeter formulário fictício. Validar lista/ficha da compra antiga como registro de teste, não como dívida.
2. F6 `/envios`, `/notas-fiscais`: verificar sessão, empresa, listas e formulário em **leitura**. Não gerar remessa, NF interna, parcela ou crédito na PROD usando a compra fictícia.
3. Exercitar ciclos quantitativos e financeiros F6 com JWT/tenancy/ACL/idempotência em D1 local ou HML e depois planejar homologação com operação legítima.
4. R7 E5/E6, migração do Apps Script, backup/restore, documentos R2/Drive, saneamento de fixtures e auditoria final permanecem separados.

Esta rodada registra a integração Git, não declara F5 totalmente homologada em produção nem F6 funcionalmente aceita.
