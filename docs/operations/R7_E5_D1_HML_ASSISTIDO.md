## Checkpoint posterior — 0013 concluída; NÃO usar mais --apply (07/11/2026)

A captura fornecida pelo operador mostra `SUCESSO | 0013 | 49 tabelas | FK OK | quick_check OK` após aplicação supervisionada, com comprovante `...migration-0013.json` de 08/11/2026 01:24 UTC. O D1 `lunaris-licita-hml` alcançou **13/13 migrations aplicadas e autovalidadas**. **Proibido repetir 0001–0013**; para diagnóstico adicional, somente `node tools/d1-hml-assistido.mjs` **SEM `--apply`**. A saída do executor e a captura são a prova disponível; não houve inspeção remota independente nesta atualização.

Este marco encerra **apenas implantação de schema no D1 HML**, não E5 nem E6. A próxima atividade é [E5 homologação](R7_E5_HML_GATES.md): obter o erro literal do Cloudflare Workers Builds e conferir isolamento da produção. As instruções de aplicação abaixo permanecem como histórico de execução e **não autorizam novas migrations**.

# R7 E5 — assistente do D1 HML: uma migration por confirmação

O operador pediu menos comandos no ROG Ally. A ferramenta `tools/d1-hml-assistido.mjs` automatiza **as verificações**, mas **NÃO executa migrações em lote**: uma execução e confirmação humana só pode modificar **uma** migration, depois de conferir hash da árvore Git, banco e UUID, inventário exato de objetos, `foreign_key_check`, `quick_check` e ausência de dados comerciais. Ela interrompe em qualquer desvio e nunca repete SQL automaticamente.

**Alvo único:** `lunaris-licita-hml`, UUID `27baeb94-1561-4737-85b0-96c86c92e4bd`. O Worker público, `main`, R2 real, banco de produção e dados históricos não participam. As 0001–0004 foram executadas/validadas; **0005 aplicada** pelo responsável (2 comandos com sucesso), **pós-gates ainda pendentes**; **0006–0013 não executadas** até prova remota. `READY_PARA_D1_REMOTO=NO` permanece como gate de produção, e isto **não autoriza publicação de Worker**.

## Uso

No PowerShell dentro do clone do repositório, com Git limpo, autenticação Wrangler válida:

```powershell
git pull --ff-only
node tools/d1-hml-assistido.mjs
```

Sem `--apply`, a ferramenta **só consulta** o D1 e mostra o estado e a próxima migration. Se disser BLOQUEADO, **não executar comandos --file manualmente** e encaminhar a mensagem para investigação. O script confere `sqlite_master` (nomes de todas as tabelas, views, indexes e triggers esperados, derivados das 13 migrations, incluindo substituições e DROP), nome/UUID, chaves estrangeiras e integridade por quick_check; exige ausência de registros em `empresas`, `usuarios`, `operacoes`.

Quando o estado prévio estiver correto e o responsável concordar em aplicar **somente a próxima migration**:

```powershell
node tools/d1-hml-assistido.mjs --apply
```

Digitar o texto solicitado no terminal, por exemplo **`APLICAR 0006 HML`**. A ferramenta executará somente `0006` e, após o Wrangler terminar, fará todas as verificações novamente. Se aprovado, imprime `SUCESSO` e grava um pequeno comprovante **local, ignorado pelo Git** em `.wrangler/d1-hml-comprovantes/` (nunca salve credenciais no comprovante). Para a etapa seguinte, repetir **o mesmo comando**, com nova confirmação. Mesmo que o operador repita o comando por engano, o estado real no D1 é inspecionado e a migration já aplicada **não é repetida**.

**Não executar enquanto a CI do assistente não estiver verde.** Arquivos de migrations 0006–0013 ainda possuem notas antigas de fase "somente local": isso reflete o mandato original e não deve ser confundido com aprovação automática para produção. O comando `--apply` representa consentimento específico do operador **somente para uma etapa no D1 HML isolado**, jamais para produção.

## Critérios de parada

- Branch errada, checkout com alterações, origem Git inesperada ou ancestral do checkpoint indisponível;
- Falha de token OAuth/Cloudflare (`10000`), UUID diferente, resposta JSON inválida;
- Qualquer objeto SQL adicional, ausente ou parcialmente criado; substituição temporal da 0011 só parcialmente executada;
- `foreign_key_check` com qualquer linha, `quick_check` diferente de `ok`, ou registros comerciais na base;
- Qualquer falha de processo/migration ou pós-check: estado torna-se incerto, **não reexecutar** até inspecionar.

Ver [comandos oficiais Cloudflare](https://developers.cloudflare.com/d1/wrangler-commands/). `wrangler d1 execute --json` retorna resultados estruturados; nenhuma credencial é salva no repositório. O backup pré-schema e bookmark Time Travel registrados são apenas salvaguardas iniciais, não restauração independente comprovada. E5/E6 seguem abertas, sem merge/deploy/migração histórica.

**Limite:** esta automação valida esquema/integridade, não demonstra comportamento E2E com Cloudflare Access/Drive/R2 nem substitui auditoria independente. Também não dispara rollback automático — `time-travel restore` exige decisão humana separada.


## Diagnóstico Windows e errata (07/11/2026)

## D1 HML — executor assistido: erro Windows EINVALIDTAGNAME diagnosticado e corrigido (07/11/2026)

Captura do ROG Ally após `git pull --ff-only` e `node tools/d1-hml-assistido.mjs`: branch/checkout limpos, SHA local `590f8f6`, mas erro npm **EINVALIDTAGNAME** dizendo `Invalid tag name '"wrangler"'` antes de consulta ao D1. Causa comprovada na função `runWrangler` do commit original: `cmd.exe /c` recebeu `npx.cmd "wrangler" "d1" ...`, e o argumento de pacote incorretamente citado foi interpretado como parte do nome. **Nenhum SQL foi enviado ao Cloudflare por esta tentativa**; migrations `0001–0005` permanecem aplicadas, `0005` ainda não validada, `0006–0013` continuam NÃO aplicadas.

**Remediação:** `tools/d1-hml-assistido.mjs` agora localiza `node_modules/npm/bin/npx-cli.js` ao lado de `node.exe` e executa esse JS diretamente por `process.execPath`, preservando argumentos sem shell. Se CLI npm não estiver nesse diretório, fallback para `cmd.exe /d /s /c npx.cmd wrangler ...`, sem colocar aspas no token `wrangler`; SQL é quoted apenas quando necessário. `web/tests/r7-d1-hml-assistido.test.mjs` cobre ambos os caminhos e recusa metacaracteres. Alteração em `5307688a` + testes `d6e9a927`; CI da última versão a verificar. **Próximo gate:** no ROG Ally, após CI verde, `git pull --ff-only` e repetir somente `node tools/d1-hml-assistido.mjs` **sem --apply**. É o primeiro teste read-only da invocação Wrangler Windows; se falhar novamente, parar e mostrar erro, não gravar nada manualmente. PR #19 draft; `READY_PARA_D1_REMOTO=NO` para deploy/produção.

Não é necessário repetir os comandos SQL manuais para recuperar o estado: a ferramenta, quando funcionando, consultará e validará a 0005 de uma vez. **O argumento `--apply` só deve ser usado após o primeiro diagnóstico sem escrita ter confirmado o D1 HML correto**.

## Checkpoint operador: 0007 instalada e validada no HML (07/11/2026)

## D1 HML — 0007 concluída e autovalidada; próxima 0008 (07/11/2026)

O responsável apresentou captura do ROG Ally com `node tools/d1-hml-assistido.mjs --apply`, no checkout `dc6d302`, banco `lunaris-licita-hml` UUID `27baeb94-1561-4737-85b0-96c86c92e4bd`. A ferramenta identificou `0006` instalada, recebeu a confirmação exata `APLICAR 0007 HML`, aplicou exclusivamente `0007_ddl_v1r_r7_etapa1.sql` e confirmou `SUCESSO | 0007 | 45 tabelas | FK OK | quick_check OK`. Salvou comprovante local ignorado pelo Git. **0001–0007 aplicadas e verificadas; não repetir.**

A próxima `0008_ddl_v1r_r7_etapa2_guardas.sql`, inspecionada no repositório, acrescenta somente **dois gatilhos**: `trg_r8_fin05_comprovante_do_proprio_recebivel` (vinculação de comprovante à conta certa) e `trg_r8_q07_item_ganho_comprometido_imutavel` (imutabilidade econômica de item comprometido). **Não cria tabelas**. Esperado depois da 0008: **45 tabelas**, FK OK, quick_check OK e inventário exato comprovado pelo assistente. **0008 ainda não aplicada**; operador poderá executar `node tools/d1-hml-assistido.mjs --apply` e digitar `APLICAR 0008 HML` para autorizar uma única migration, sem repetir 0007, com parada imediata se houver erro. Restrições de cabeçalho antigas "apenas local" dizem respeito ao estágio de desenvolvimento; esta operação é limitada ao D1 HML explicitamente autorizado, não ao D1 produtivo. R7 E5 e E6 seguem abertas, `READY_PARA_D1_REMOTO=NO` para release, e Worker público/main/D1 PROD permanecem intocados.

Apenas após confirmar que o diagnóstico anterior corresponde ao banco homologação correto e que nenhuma outra ferramenta gravou no D1, o próximo comando é `node tools/d1-hml-assistido.mjs --apply`, confirmação exata `APLICAR 0008 HML`. O assistente refaz a validação integral automaticamente antes e depois; erro = parar sem repetição automática.

## Checkpoint 0008 aplicado e validado; 0009 próxima (07/11/2026)

## D1 HML — 0008 aplicada e autovalidada; próxima 0009 (07/11/2026)

Captura do responsável no ROG Ally mostra o assistente `node tools/d1-hml-assistido.mjs --apply` no checkout `dc6d302`, destino remoto exclusivo `lunaris-licita-hml` (UUID `27baeb94-1561-4737-85b0-96c86c92e4bd`), etapa anterior 0007 e confirmação `APLICAR 0008 HML`. Resposta do executor **`SUCESSO | 0008 | 45 tabelas | FK OK | quick_check OK`**, com comprovante local ignorado pelo Git. **0001–0008 aplicadas e verificadas no HML, não repetir.**

A próxima `migrations/0009_ddl_v1r_r7_etapa2_retificacoes.sql` foi examinada: **1 nova tabela** (`nf_retificacoes`), gatilhos de imutabilidade e operação de retificação, com **DROP+CREATE** de 2 triggers da NF selada (`trg_r7_nf_selada_header` e `trg_r7_nf_selada_parcela_update`). **Estado esperado após 0009: 46 tabelas**, inventário de objetos exato, FK/quick_check OK. A 0009 **ainda não está aplicada**; somente operador humano pode executar o assistente `--apply` e confirmar `APLICAR 0009 HML`. O executor aplica no máximo UMA migration e comprova esquema depois, sem repetição automática em erro. Não executar 0010 antes de confirmar 0009. PR #19 draft, E5/E6 abertas e `READY_PARA_D1_REMOTO=NO` para release/produção. Nenhum deploy, Worker publicado, D1 PROD, histórico ou `main` alterado.

Próxima operação exclusiva no banco HML: `node tools/d1-hml-assistido.mjs --apply`, confirmação literal `APLICAR 0009 HML`. Após a execução, a ferramenta deve validar 46 tabelas, inventário exato, foreign_key_check sem violações e quick_check=ok. Se falhar após DROP/CREATE de triggers, **não repetir** sem investigar objetos e efeitos remotos.

## Checkpoint remoto: 0009 aplicada e validada; 0010 a seguir (07/11/2026)

## D1 HML — 0009 aplicada e autovalidada; próxima 0010 (07/11/2026)

Captura do responsável no ROG Ally registra o assistente `node tools/d1-hml-assistido.mjs --apply` operando no checkout `dc6d302` e no D1 remoto `lunaris-licita-hml`, UUID `27baeb94-1561-4737-85b0-96c86c92e4bd`. Partindo da 0008 (45 tabelas), recebeu a confirmação `APLICAR 0009 HML`, aplicou `0009_ddl_v1r_r7_etapa2_retificacoes.sql` e confirmou **`SUCESSO | 0009 | 46 tabelas | FK OK | quick_check OK`**, gravando comprovante local não versionado no diretório `.wrangler/d1-hml-comprovantes`. **0001–0009 executadas e verificadas no banco HML; não repetir.**

Próxima migration inspecionada `migrations/0010_ddl_v1r_r7_etapa2_retencao_strict.sql`: remove o trigger antigo `trg_r7_retencao_recebimento_journal` e cria dois novos (`trg_r7_fin05_requer_atestado_em_todo_recebimento_nativo` e `trg_r7_fin05_recebimento_nativo_economico_imutavel`). Impõe atestado verificável para retenção de recebimentos NATIVOS e imutabilidade econômica; não altera dados existentes nem cria tabelas. **Resultado esperado pós-0010: 46 tabelas**, inventário SQL exato, FK OK e quick_check OK. **0010 ainda NÃO aplicada**, nem 0011–0013. Operador humano deve executar `node tools/d1-hml-assistido.mjs --apply` e confirmar literalmente `APLICAR 0010 HML`; se houver erro, parar sem repetir. As observações antigas 'apenas D1 local' nos SQL representam o histórico das fases técnicas, não permissão de deploy: operação permanece restrita ao D1 de HML, com `READY_PARA_D1_REMOTO=NO` para produção/release. R7 E5 e E6 seguem abertas, PR #19 draft, main/Worker público/D1 PROD/migração histórica intocados.

Próxima operação somente em `lunaris-licita-hml`: `node tools/d1-hml-assistido.mjs --apply`, confirmação exata `APLICAR 0010 HML`. Após a operação, o assistente deve verificar 46 tabelas, substituição correta dos triggers, `foreign_key_check` vazio e `quick_check=ok`. Se erro após DROP TRIGGER, não reexecutar; inspecionar SQL remoto e o estado antes de qualquer recuperação.

## Checkpoint: 0010 instalada e validada; 0011 próxima (07/11/2026)

## D1 HML — 0010 aplicada e autovalidada; próxima 0011 (07/11/2026)

Captura enviada pelo responsável no ROG Ally demonstra execução de `node tools/d1-hml-assistido.mjs --apply` no checkout `dc6d302`, destino remoto `lunaris-licita-hml` UUID `27baeb94-1561-4737-85b0-96c86c92e4bd`. Partindo de 0009/46 tabelas, o operador confirmou literalmente `APLICAR 0010 HML`, executou `0010_ddl_v1r_r7_etapa2_retencao_strict.sql` e recebeu **`SUCESSO | 0010 | 46 tabelas | FK OK | quick_check OK`**, com comprovante local JSON ignorado pelo Git. **0001–0010 aplicadas e verificadas; NÃO repetir.**

Próxima `0011_ddl_v1r_r7_etapa2_ciclos_workerd.sql`, inspecionada na branch PR #19, substitui exatamente **2 gatilhos de ciclo temporal R5**: `trg_r5_encerramento_insercao_temporal` e `trg_r5_reabertura_temporal`. O objetivo é reduzir padrões GLOB excessivamente longos para compatibilidade workerd/D1, preservando validação de horários UTC e ordenação dos ciclos; **não cria tabelas**. Após 0011, esperado: **46 tabelas**, ambos os gatilhos presentes com novo corpo, FK e quick_check OK, ausência de dados comerciais; o assistente possui detecção especial para diferenciar gatilhos temporais originais e os reescritos. A **0011 AINDA NÃO foi executada**, tampouco 0012–0013. Próximo comando humano (apenas quando autorizado): `node tools/d1-hml-assistido.mjs --apply`, confirmar `APLICAR 0011 HML` e acompanhar o pós-check. Se falhar ou houver estado parcial, PARAR; não repetir automaticamente SQL com DROP/CREATE. PR #19 draft, R7 E5 homologação e E6 auditoria abertas, `READY_PARA_D1_REMOTO=NO` para produção/release; main, Worker publicado, D1 PROD e histórico intocados.

Próxima operação exclusivamente no HML: `node tools/d1-hml-assistido.mjs --apply`, confirmação exata `APLICAR 0011 HML`. O script deve distinguir os dois triggers temporais R5 originais dos novos, rejeitando estado parcial ou qualquer drift. Pós-check esperado: 46 tabelas, FK sem violações, quick_check=ok e inventário completo. Se falha após DROP/CREATE de triggers, **não repetir** sem investigar o estado atual.

## Checkpoint HML 0011 instalada e validada; 0012 próxima (08/11/2026)

## D1 HML — 0011 aplicada e autovalidada; próxima 0012 (08/11/2026)

Captura do responsável no ROG Ally comprova `node tools/d1-hml-assistido.mjs --apply` no checkout `dc6d302`, banco remoto `lunaris-licita-hml` (UUID `27baeb94-1561-4737-85b0-96c86c92e4bd`). O executor detectou o estado 0010/46 tabelas, recebeu confirmação humana literal `APLICAR 0011 HML`, aplicou `0011_ddl_v1r_r7_etapa2_ciclos_workerd.sql` e retornou **`SUCESSO | 0011 | 46 tabelas | FK OK | quick_check OK`**, com comprovante local ignorado pelo Git. A ferramenta valida inventário exato e a nova versão de ambos os gatilhos temporais R5; **0001–0011 aplicadas e verificadas no D1 HML, não repetir**.

Próxima migration `0012_ddl_v1r_r7_etapa3_iam.sql` inspecionada na branch PR #19: **ALTER TABLE `usuarios_empresas` para adicionar `versao` (CAS), CREATE TABLE `r7_sessoes_revogadas` e `r7_acl_bloqueios`, 2 índices e 5 triggers**. Resultado esperado pós-0012: **48 tabelas** (46+2), inventário SQL exato, FK OK e quick_check OK, sem dados de negócio. `0012` ainda NÃO aplicada, nem `0013`. Próximo comando humano `node tools/d1-hml-assistido.mjs --apply` com confirmação literal `APLICAR 0012 HML`; o assistente deverá parar em qualquer anomalia, nunca repetir SQL automaticamente. Isto prepara esquema IAM para HML; **não significa que autenticação Cloudflare Access real, integrações E2E ou deploy estejam aprovados**. R7 E5 e E6 ainda abertas, `READY_PARA_D1_REMOTO=NO` para release/produção; D1 PROD, main, Worker publicado e histórico intocados.

Para aplicar uma única migration `0012`, exclusivamente no HML: `node tools/d1-hml-assistido.mjs --apply`, confirmação exata `APLICAR 0012 HML`. Depois o assistente deve comprovar 48 tabelas, inventário completo, FK sem violações e quick_check=ok. Se falhar após `ALTER TABLE` ou criação de trigger, interromper; **não repetir a 0012** sem investigar o estado remoto.

## D1 HML: 0012 validada, 0013 final pendente (08/11/2026)

## D1 HML — 0012 aplicada e autovalidada; 0013 é a última migration (08/11/2026)

Captura do operador no ROG Ally comprova `node tools/d1-hml-assistido.mjs --apply` no checkout `dc6d302`, banco `lunaris-licita-hml`, UUID `27baeb94-1561-4737-85b0-96c86c92e4bd`. O assistente detectou 0011, recebeu confirmação humana `APLICAR 0012 HML`, aplicou `0012_ddl_v1r_r7_etapa3_iam.sql`, e retornou **`SUCESSO | 0012 | 48 tabelas | FK OK | quick_check OK`**, salvando comprovante local em `.wrangler/d1-hml-comprovantes` ignorado pelo Git. **0001–0012 aplicadas e verificadas no banco HML; não repetir.**

A **última migration ainda pendente** é `migrations/0013_ddl_v1r_r7_etapa4_backup_ledger.sql`, inspecionada na branch PR #19: cria **1 tabela** `r7_e4_tentativas_copia`, **1 índice** `idx_r7_e4_por_estado` e **6 triggers** de segurança, estado e auditoria para reservas de cópia externa com verificação estrita de transferência e hashes. Não apaga dados, não cria conexão externa e não realiza nenhuma cópia real para Drive. Esperado após 0013: **49 tabelas**, inventário completo dos objetos SQL, foreign_key_check sem violações, quick_check=ok, zero dados de negócio. A `0013` **NÃO foi aplicada ainda**. Para a aplicação individual supervisionada, operador executará `node tools/d1-hml-assistido.mjs --apply` e confirmará `APLICAR 0013 HML`. Em qualquer falha: parar e não repetir automaticamente. Mesmo após 13/13, **E5 homologação funcional e E6 auditoria independente permanecem abertas**; o esquema do D1 de HML completo não aprova publicação nem prova backup/restore real. `READY_PARA_D1_REMOTO=NO` para produção/release, PR #19 draft, main/Worker público/D1 PROD/histórico intocados.

Para aplicar exclusivamente no `lunaris-licita-hml`, executar `node tools/d1-hml-assistido.mjs --apply` e digitar `APLICAR 0013 HML`. Após aplicação, o executor confere 49 tabelas, objeto `r7_e4_tentativas_copia`, inventário completo, FK, quick_check e ausência de dados. A execução não cria nenhum backup externo, não conecta ao Drive e não aprova produção. Se ocorrer erro, nenhuma repetição automática.
