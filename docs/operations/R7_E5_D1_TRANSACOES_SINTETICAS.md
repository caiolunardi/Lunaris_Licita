# R7 E5 — ensaio de transações D1 sem persistência (canário HML)

**Estado inicial: preparado apenas no Git e na CI; não publicado.** Esta prova não substitui operações financeiras R7 end-to-end, JWT interno por empresa, concorrência e contratos.

## Objetivo seguro

No **Worker `lunaris-licita-hml`**, sob `Cloudflare Access: All traffic`, exercitar duas transações `D1.batch` com **identificadores aleatórios e dados 100% fictícios**:

1. Criar duas empresas temporárias A/B, usuário fictício e título de A na mesma transação; tentar uma quitação associada à empresa B para o título de A. **O FK composto deve rejeitar e a transação deve reverter tudo**.
2. Criar novamente os mesmos objetos temporários em nova transação e tentar inserir o título de id duplicado. **A proteção R4 anti-REPLACE ou a restrição UNIQUE deve rejeitar e a transação deve reverter tudo**.

O Worker lê antes e depois as contagens de empresas, usuários, títulos, baixas e operações; **recusa executar se HML não estiver vazia**, se faltar integridade de FK, se o batch inesperadamente confirmar, se falhar a consulta posterior ou se qualquer linha sintética persistir. Não há DELETE/UPDATE, integração R2/Drive ou migration. **Erro exige inspeção e parada, nunca repetição automática.**

## Pré-condições

- CI do SHA da PR #19 aprovada, incluindo Python SQLite 13 migrations e 49 tabelas, testes negativos Node e Wrangler dry-run com UUID D1 fictício.
- Cloudflare Worker exato `lunaris-licita-hml` (não o Worker `lunaris-licita`), com Access `All traffic`, política `Administradores HML`, apenas Google; bindings `DB -> lunaris-licita-hml` e `R2 -> lunaris-licita-hml-anexos`. Provas anteriores existem; conferir em tela antes do deploy manual.
- Ter cópia do entrypoint original [`web/src/hml/index.mjs`](../../web/src/hml/index.mjs), que deve voltar a **503** após o ensaio. Jamais executar `wrangler deploy` com `tests/wrangler-hml-transaction-canary.jsonc` (UUID fictício).
- Nenhuma conta, nota fiscal, boleto ou anexo real. Não desativar Access, não configurar domínio novo e não executar migrations novamente.

## Procedimento supervisionado

1. No Worker HML, copiar integralmente o código de [`web/src/hml/d1-transaction-canary.mjs`](../../web/src/hml/d1-transaction-canary.mjs) para **Edit code**, conferir nome e Access e publicar temporariamente.
2. Em navegador Google autorizado, abrir `https://lunaris-licita-hml.lunarisgestaodetrafego.workers.dev/__hml/d1-transacoes`; GET deve exibir um botão sem consultar ou gravar no D1.
3. Clicar **uma única vez** para executar POST `same-origin`; resultado de sucesso:
   `{"database":"lunaris-licita-hml","mode":"synthetic_rollback_only","tenant_fk":"rejected","duplicate_key":"rejected","atomic_rollback":"verified","business_data":"empty"}` (HTTP 200). Sem registros restantes.
4. Se qualquer erro 503, **não repetir**. Verificar eventual resíduo por identificadores no logs do Cloudflare, mas não executar exclusão indiscriminada, nem ampliar Access. Resultado inesperado obriga investigação/backup.
5. Restaurar no Worker HML o [entrypoint original 503](../../web/src/hml/index.mjs), publicar e conferir que `/__hml/d1-transacoes` e `/` respondem **503 `hml_not_ready`**. Conferir que Access e os bindings permaneceram inalterados.

**Aceite limitado:** `D1_HML_SYNTHETIC_TX_ROLLBACK=PASS` apenas após as capturas de retorno e rollback. **Não declarar E5 operacional aprovada** por essa prova; a API real continua restrita a `test_local_only`. As operações reais de R7, Drive/backup e auditoria E6 precisam de processos separados e provas externas.


## Precisão da classificação de falhas

O canário só aceita como prova da FK erro do D1 contendo `FOREIGN KEY`, e só aceita como prova de duplicação a guarda R4 `REPLACE nao pode substituir historico` ou `UNIQUE constraint`. **Erros genéricos/timeout/indisponibilidade não são classificados como PASS**, mesmo que o rollback tenha ocorrido e deixado zero resíduos. As mensagens internas não aparecem no JSON; o erro de prova permanece genérico/503. Testes adversariais cobrem falha genérica para evitar falso positivo.

## Verificação prévia da CI (08/11/2026)

A [CI do canário D1 transacional](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/42447902839) está **verde**, com dois ensaios SQL sobre todas as 13 migrations SQLite locais, os testes adversariais Node e o Wrangler dry-run. O canário rejeita erro genérico de batch e exige texto de causa FK ou duplicidade R4/UNIQUE, além de verificar zero resíduos; esse tratamento evita passar indevidamente em caso de indisponibilidade. **A aprovação NÃO autoriza declarar `D1_HML_SYNTHETIC_TX_ROLLBACK=PASS` sem o ensaio remoto e rollback HTTP 503**, que dependem da intervenção no painel do Worker HML.

## Resultado remoto positivo; reversão obrigatória ainda pendente (08/11/2026)

Captura fornecida da URL da prova no Worker `lunaris-licita-hml` mostra o JSON `database=lunaris-licita-hml`, `mode=synthetic_rollback_only`, `tenant_fk=rejected`, `duplicate_key=rejected`, `atomic_rollback=verified`, `business_data=empty`. Esse é o resultado de sucesso do canário de testes sintéticos, não de endpoints financeiros do aplicativo; código HTTP 200 não demonstrado diretamente na imagem.

**Antes de prosseguir:** substituir o código temporário pelo conteúdo íntegro de `web/src/hml/index.mjs` no Worker HML, publicar somente lá e conferir `/__hml/d1-transacoes` devolvendo **HTTP 503** e `hml_not_ready`, além da rota `/`. Conferir Access All traffic e bindings `DB`/`R2` após o rollback. **Não repetir POST.** Apenas após evidência do rollback marcar `D1_HML_SYNTHETIC_TX_ROLLBACK=PASS`. O aceite permanecerá limitado às constraints e atomicidade do banco; E5 funcional completa ainda aberta.

## Fechamento com evidências de rollback (08/11/2026)

**`D1_HML_SYNTHETIC_TX_ROLLBACK=PASS`.** A captura do POST do canário no Worker HML mostrou `tenant_fk=rejected`, `duplicate_key=rejected`, `atomic_rollback=verified`, `business_data=empty`. Após reinstalação do código original `web/src/hml/index.mjs`, a mesma rota `/__hml/d1-transacoes` mostrou **HTTP 503 (DevTools Console)** e `{"error":"hml_not_ready"}`. Dessa maneira, a prova remota transacional e a retirada de serviço do canário estão documentadas. O sucesso HTTP 200 do POST é inferido do único ramo de sucesso do código, não da aba Network da captura anterior. O gate **não** autoriza publicar a API financeira R7 (ainda restrita a `test_local_only`) nem marca E5 funcional completa, Drive/backup ou E6 como concluídos. Não repetir POST e preservar HML bloqueado até a próxima prova autorizada.
