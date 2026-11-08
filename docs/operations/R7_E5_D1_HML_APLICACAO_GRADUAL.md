# R7 E5 — aplicação gradual das migrations no D1 HML (preparação e execução supervisionada)

**Banco de destino exclusivo:** `lunaris-licita-hml`, UUID observado no Overview em 07/11/2026: `27baeb94-1561-4737-85b0-96c86c92e4bd`. **Não confundir com Worker publicado `lunaris-licita` ou D1 de produção**. Repositório privado, PR #19 draft; `wrangler.jsonc` de produção permanece intacto.

## Evidências anteriores

- Console D1: `sqlite_master` sem objetos de aplicação e Overview com **0 tabelas**.
- Time Travel: bookmark pré-migração obtido; **não executar restore** enquanto não for expressamente necessário.
- Export: `lunaris-licita-hml-pre-migration.sql` remoto, **32 bytes**, conteúdo exato `PRAGMA defer_foreign_keys=TRUE;`; hash SHA-256 `309D1516F5D4F4F792B17106F7B761312F848C634E3028D70E6EB8ED39DF7398`. Esse dump é coerente com banco vazio, mas **não constitui prova de restauração efetiva**.
- GitHub Actions do código e das migrations locais aprovados. O arquivo inicial `0001_ddl_v1.sql` contém **40** declarações `CREATE TABLE`; com 13 migrations, espera-se **49** tabelas de aplicação ao final. O cabeçalho desatualizado da primeira migration que menciona 39 não é critério de aceite; a prova é a execução SQLite/D1 local na CI.

## Pré-condições para a primeira escrita remota

1. Preservar cópia adicional do dump de 32 bytes em armazenamento protegido fora do computador, se disponível; conferir hash após cópia. Ponto Time Travel continua como defesa complementar.
2. Confirmar no PowerShell que o diretório corrente é o **repositório privado certo na branch `fix/ddl-v1r-r7-worker-seguranca-20261107`**, sem mudanças nas migrations e com `git status --short` limpo. Se não possuir clone, obter a branch pelo GitHub e autenticar Git; não baixar SQL de fontes não verificadas.
3. Executar `node tools/d1-hml-preflight.mjs` e `node tools/d1-hml-first-stage.mjs`. Ambos **são offline**; o segundo apenas gera os comandos e fixa nome e UUID HML observado. Não possuem lógica de execução remota.
4. Executar as duas **verificações somente leitura**: `npx.cmd wrangler d1 info lunaris-licita-hml --json` para confirmar o UUID e `npx.cmd wrangler d1 execute lunaris-licita-hml --remote --command "SELECT COUNT(*) AS tabelas FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '_cf_%';" --json` para reconfirmar **0 tabelas**.
5. Comparar `Get-FileHash ".\migrations\0001_ddl_v1.sql" -Algorithm SHA256` com `firstMigrationSha256` emitido pelo plano. Se divergente ou banco não vazio, **PARAR**. Não usar `--yes` ou scripts que executem todos os arquivos automaticamente.

## PRIMEIRA migration — somente após validações acima e consentimento operacional

No PowerShell, no diretório do clone correto, executar **apenas**:

```powershell
npx.cmd wrangler d1 execute lunaris-licita-hml --remote --file ".\migrations\0001_ddl_v1.sql"
```

Wrangler solicitará confirmação se necessário; ler o nome do banco na saída antes de aceitar. **Esse comando escreve no banco remoto HML**, criando o esquema inicial. Não prosseguir para a segunda migration no mesmo bloco sem verificar a primeira.

### Prova pós-primeira migration (somente leitura)

```powershell
npx.cmd wrangler d1 execute lunaris-licita-hml --remote --command "SELECT COUNT(*) AS tabelas FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '_cf_%';" --json
npx.cmd wrangler d1 execute lunaris-licita-hml --remote --command "PRAGMA foreign_key_check;"
npx.cmd wrangler d1 execute lunaris-licita-hml --remote --command "PRAGMA quick_check;"
```

**Aceite local esperado para migração 0001: 40 tabelas de aplicação, foreign_key_check sem linhas, integrity_check = ok.** Esses valores foram extraídos do código e devem ser revalidados na CI; qualquer discrepância exige **PARAR**, capturar logs e abrir investigação. Caso o Wrangler falhe ou perca conexão durante a migration, **não repetir cegamente**: consulte `sqlite_master`, verifique o estado real e avalie bookmark/backup antes de nova tentativa.

## Seguintes

Migrar **uma migration de cada vez** na ordem `0002` ... `0013`, com logs, hash, contagem e `PRAGMA foreign_key_check / integrity_check` após cada bloco, e checkpoint documental. No fechamento, validar **49 tabelas de aplicação** sem dados reais e, antes de ligar qualquer Worker, reauditar integridade, quotas e recuperação.

Este runbook **não cria deploy, não publica Worker, não altera `main` e não migra informações históricas**. O laboratório só é homologável após R7 E5 externa e E6 auditoria independente. A própria ferramenta retorna `readyForRemoteD1=false` até provas remotas explícitas.

Documentação oficial: https://developers.cloudflare.com/d1/wrangler-commands/ .

## Marco de execução comprovado — 0001 no D1 HML (07/11/2026)

## R7 E5/D1 remoto — migration 0001 EXECUTADA pelo operador, 40 tabelas (07/11/2026)

Captura do PowerShell do responsável mostra execução remota **bem-sucedida** no banco identificado `lunaris-licita-hml` UUID `27baeb94-1561-4737-85b0-96c86c92e4bd`: Wrangler 4.158.0 confirmou **Processed/Executed 149 queries**, sem erro, e `SELECT COUNT(*) FROM sqlite_master` no D1 remoto retornou **40 tabelas de aplicação**. O novo bookmark pós-importação foi exibido, mas seu valor integral não foi versionado. O painel reporta `Rows written: 295` para a importação de DDL; **não interpretar como 295 registros comerciais legados**. O banco deixou de estar vazio: **NÃO reexecutar a migration 0001**. **Próximo gate imediato, somente leitura:** `PRAGMA foreign_key_check;` sem linhas e `PRAGMA quick_check;` com `ok`, além da confirmação de hash/documentação; **não aplicar 0002 até esses dois resultados**. Nenhum Worker publicado, `main` ou base de produção foi tocado; a R7 E5 HML continua em homologação e o gate geral `READY_PARA_D1_REMOTO=NO` permanece para outras operações.

Comandos somente leitura para validar o marco:

```powershell
npx.cmd wrangler d1 execute lunaris-licita-hml --remote --command "PRAGMA foreign_key_check;"
npx.cmd wrangler d1 execute lunaris-licita-hml --remote --command "PRAGMA quick_check;"
```

Não repetir 0001. A execução das migrations 0002–0013 continua suspensa até esses resultados e conferência de cada avanço. Bookmark de Time Travel não é backup completo e nenhum `/restore` deve ser executado por conta própria.

## Errata de verificação D1 remoto — `PRAGMA integrity_check` recusado em 07/11/2026

O responsável executou a migration 0001 com 40 tabelas, depois `PRAGMA foreign_key_check;` (Wrangler reportou 1 comando, sem linhas de erro visíveis no recorte) e `PRAGMA integrity_check;` remoto, recusado pela API D1 com `not authorized: SQLITE_AUTH [code: 7500]`. O erro corresponde ao comando **não autorizado**, não a uma falha comprovada na estrutura ou no conteúdo do banco. **Não tentar aumentar permissões, desativar foreign keys ou reexecutar 0001.**

A documentação oficial [Cloudflare SQL statements](https://developers.cloudflare.com/d1/sql-api/sql-statements/#pragma-quick_check) lista `PRAGMA quick_check` como verificação suportada em D1 e `PRAGMA foreign_key_check` separadamente. **Para o D1 remoto, substituir `integrity_check` por `quick_check`; nos testes SQLite descartáveis locais, `integrity_check` permanece apropriado**. A verificação quick_check é menos profunda que integrity_check; não afirmar equivalência absoluta.

Comando de leitura recomendado:

```powershell
npx.cmd wrangler d1 execute lunaris-licita-hml --remote --command "PRAGMA quick_check;"
```

**Gate:** resultado literal `ok` (sem erro) mais ausência de linhas no `foreign_key_check` e contagem 40; se o comando falhar, **PARAR**, não executar 0002 e investigar a permissão/compatibilidade. O código e o repositório não executam nenhum SQL D1 remoto.

## Gate 0001 confirmado pelo responsável: quick_check ok (07/11/2026)

## Checkpoint D1 HML — quick_check aprovado após 0001; próxima 0002 (07/11/2026)

O responsável confirmou textualmente que `PRAGMA quick_check;` no banco remoto `lunaris-licita-hml` retornou **`ok`** depois da migração `0001`, cuja execução no HML já produziu 40 tabelas. O `PRAGMA foreign_key_check;` apareceu na captura anterior como 1 comando executado, sem linhas de problema visíveis; se surgir erro ou linha, bloquear. **`PRAGMA integrity_check` permanece não autorizado pelo D1 (SQLITE_AUTH, código 7500), sem indicar corrupção**. Próxima migration prevista **`0002_ddl_v1r_r4.sql`** (novos triggers, nenhuma `CREATE TABLE`), após CI e conferência do hash local e branch. Esperado após 0002: **40 tabelas**, `PRAGMA quick_check=ok` e `PRAGMA foreign_key_check` sem linhas. **Não repetir 0001; não aplicar 0003 antes da validação da 0002.** PR #19 draft, produção intocada, gate geral `READY_PARA_D1_REMOTO=NO` para release.

Próxima migration **0002**, exclusivamente após CI verde do checkpoint e após verificar que a branch e o `git status --short` continuam corretos. O arquivo é `migrations/0002_ddl_v1r_r4.sql` e adiciona gatilhos de R4 (sem `CREATE TABLE`). **Não aplicar 0001 novamente.**

```powershell
npx.cmd wrangler d1 execute lunaris-licita-hml --remote --file ".\migrations\0002_ddl_v1r_r4.sql"
```

Se a execução retornar sucesso, validar em comandos separados (somente leitura):

```powershell
npx.cmd wrangler d1 execute lunaris-licita-hml --remote --command "SELECT COUNT(*) AS tabelas FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '_cf_%';"
npx.cmd wrangler d1 execute lunaris-licita-hml --remote --command "PRAGMA foreign_key_check;"
npx.cmd wrangler d1 execute lunaris-licita-hml --remote --command "PRAGMA quick_check;"
```

Esperado: 40 tabelas, FK sem linhas e `quick_check = ok`. Se houver timeout ou erro, **não repetir 0002** antes de inspecionar objetos `trg_r4_%` no D1 remoto e comparar com o arquivo. A única ação remota já observada neste checkpoint foi 0001, realizada pelo operador.

## Evidência da execução da 0002 no D1 HML (07/11/2026)

## R7 E5/D1 HML — migration 0002 executada; validação pós-migration pendente (07/11/2026)

Captura do responsável comprova que `0002_ddl_v1r_r4.sql` foi aplicada no D1 remoto **`lunaris-licita-hml`**, UUID `27baeb94-1561-4737-85b0-96c86c92e4bd`, via Wrangler 4.158.0. O Wrangler informou **116 consultas SQL processadas/executadas**, nenhuma falha e um novo bookmark. **116 rows written** é métrica operacional de DDL, não registros de negócios. A migration 0002 acrescenta gatilhos R4 sem `CREATE TABLE`, portanto o número esperado continua sendo **40 tabelas**; essa contagem posterior ainda deve ser consultada. **Não repetir 0001 nem 0002.** Próximo gate somente leitura: contagem de tabelas = 40, `PRAGMA foreign_key_check;` sem linhas e `PRAGMA quick_check;` = `ok`. Só então autorizar 0003. Nenhum Worker, `main` ou produção alterado; E5 HML ainda aberta, `READY_PARA_D1_REMOTO=NO` para release.

Somente leitura, executar separadamente no PowerShell:

```powershell
npx.cmd wrangler d1 execute lunaris-licita-hml --remote --command "SELECT COUNT(*) AS tabelas FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '_cf_%';"
npx.cmd wrangler d1 execute lunaris-licita-hml --remote --command "PRAGMA foreign_key_check;"
npx.cmd wrangler d1 execute lunaris-licita-hml --remote --command "PRAGMA quick_check;"
```

**PARAR e investigar** se houver erro ou timeout; não reenviar 0002 cegamente. Se todos os resultados forem conformes, planejar a 0003 em comando individual.

## Gate pós-0002 aprovado; etapa seguinte 0003 (07/11/2026)

## Checkpoint D1 HML — migration 0002 verificada; 0003 próxima (07/11/2026)

Captura enviada pelo responsável comprova no D1 remoto `lunaris-licita-hml` UUID `27baeb94-1561-4737-85b0-96c86c92e4bd` após a aplicação da migration 0002: consulta `sqlite_master` com **40 tabelas**, `PRAGMA foreign_key_check;` executado **sem linhas de violação visíveis**, e `PRAGMA quick_check;` com resultado literal **`ok`**. **0001 e 0002 concluídas e verificadas; não reexecutar.** Próxima migration `0003_ddl_v1r_r5.sql` (R5; altera views, cria 15 triggers; não cria tabelas), com próxima contagem esperada **40 tabelas**. Antes de 0003, confirmar checkout da mesma branch atualizada e `git status --short` limpo. Após 0003, reexecutar os três checks (40 tabelas; FK sem linhas; quick_check ok) antes de 0004. Se erro, parar sem repetir automaticamente. CI [execução 42424757559](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/42424757559) **SUCCESS** no checkpoint anterior. PR #19 draft, main/Worker publicado intocados, `READY_PARA_D1_REMOTO=NO` para release.

Comando exclusivo para a próxima etapa, depois de atualizar checkout e verificar que o SQL não foi alterado:

```powershell
npx.cmd wrangler d1 execute lunaris-licita-hml --remote --file ".\migrations\0003_ddl_v1r_r5.sql"
```

A 0003 faz `DROP VIEW`/`CREATE VIEW` e instala triggers; é alteração do esquema remoto **somente do banco HML**. Pós-migration: 40 tabelas, `PRAGMA foreign_key_check;` vazio e `PRAGMA quick_check;` igual a `ok`. **Não executar 0004 antes das provas**.

## D1 HML 0003 — falha de autenticação antes do upload (07/11/2026)

O operador tentou `0003_ddl_v1r_r5.sql` no D1 HML. Captura do Wrangler mostra **Authentication error [code: 10000]** no endpoint `/d1/database/lunaris-licita-hml` **antes de `Uploading`/`Starting import`**. O `wrangler whoami` feito na sequência identifica conta com perfil Super Administrator e escopo `d1 (write)`; **isso não demonstra que o token da requisição de D1 estava válido**. A causa pode ser sessão OAuth/API/IAM, não está estabelecida. Cloudflare documenta código 10000 como falha de autenticação/escopo, e existem incidentes públicos com `whoami` e `d1(write)` presentes. **A aplicação da 0003 NÃO está comprovada; não repetir sem verificar estado.**

Próximos passos **somente leitura**: `npx.cmd wrangler d1 info lunaris-licita-hml`; se houver 10000, executar `npx.cmd wrangler login` para renovar OAuth e repetir a consulta read-only; se continuar falhando, suspender e investigar Cloudflare. Após recuperar leitura, conferir `SELECT COUNT(*) AS r5_triggers FROM sqlite_master WHERE type='trigger' AND name='trg_r5_encerramento_insercao_temporal';` (esperado 0 se 0003 não começou), contagem 40 tabelas, e estado do objeto `v_titulos_situacao` se necessário. Não fazer nova escrita até provar que 0003 não foi aplicada, e sem esclarecer erros. **0001/0002 permanecem confirmadas.** PR #19 draft, PROD/main intocados, `READY_PARA_D1_REMOTO=NO`.


## D1 HML 0003 — consulta sentinela SEM resultados (07/11/2026)

O responsável consultou o banco `lunaris-licita-hml` (UUID `27baeb94-1561-4737-85b0-96c86c92e4bd`) após o erro `Authentication error [10000]` ocorrido **antes do upload** de `0003_ddl_v1r_r5.sql`. A consulta read-only `SELECT name FROM sqlite_master WHERE type='trigger' AND name='trg_r5_encerramento_insercao_temporal';` foi executada com sucesso e **não retornou linhas**. Isso é consistente com a migration 0003 NÃO iniciada, mas apenas um gatilho ausente não prova ausência de qualquer efeito parcial. **Gate adicional antes da reexecução supervisionada:** consultar `SELECT COUNT(*) AS gatilhos_r5 FROM sqlite_master WHERE type='trigger' AND name LIKE 'trg_r5_%';` e exigir `0`; se maior que zero ou se ocorrer erro, **parar e investigar**. As 0001 e 0002 estão confirmadas e verificadas; não repeti-las. Após verificar zero gatilhos e sem autenticação pendente, é permitido ao operador tentar **uma única vez a 0003** no D1 HML; se novo erro 10000, não entrar em loop: revalidar sessão e registrar erro. Gate geral `READY_PARA_D1_REMOTO=NO`, PR #19 draft, nenhum Worker/prod alterado.

## Marco 0003 aplicada com sucesso (07/11/2026)

## D1 HML — migration 0003 EXECUTADA, validação pós-aplicação pendente (07/11/2026)

Captura do PowerShell comprova que, após `SELECT COUNT(*) AS gatilhos_r5 FROM sqlite_master WHERE type='trigger' AND name LIKE 'trg_r5_%';` retornar **0**, o operador aplicou `0003_ddl_v1r_r5.sql` com sucesso no D1 remoto **`lunaris-licita-hml`**, UUID `27baeb94-1561-4737-85b0-96c86c92e4bd`. O Wrangler 4.158.0 confirmou **21 consultas SQL processadas e executadas**, nenhuma falha, 1.494 rows read e 19 rows written (métricas operacionais de DDL, não migração de dados históricos), além de novo bookmark. O erro de autenticação código 10000 da tentativa anterior foi ultrapassado; não presumir correção permanente da sessão.

**0001–0003 aplicadas; não repetir essas migrations.** A 0003 não cria tabelas; esperado continuar com **40 tabelas**. Inspeção do arquivo SQL versionado: **15 gatilhos criados**, dos quais **13** têm prefixo `trg_r5_`; os outros dois são `trg_baixa_uma_ativa` e `trg_versao_estado_evento`. Também são criadas/substituídas as views `v_titulos_situacao` e `v_contas_receber_saldos`. Antes da 0004, conferir via SQL read-only a presença dos 13 gatilhos com prefixo R5 e das duas views; `PRAGMA foreign_key_check;` sem violações e `PRAGMA quick_check;` retornando `ok`. **Se divergir ou houver erro, PARAR.** E5 homologação continua aberta, PR #19 draft, PROD/main/Worker público intocados, `READY_PARA_D1_REMOTO=NO` para liberação geral.

Consultas remotas de verificação (sem DDL):

```powershell
npx.cmd wrangler d1 execute lunaris-licita-hml --remote --command "SELECT (SELECT COUNT(*) FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '_cf_%') AS tabelas, (SELECT COUNT(*) FROM sqlite_master WHERE type='trigger' AND name LIKE 'trg_r5_%') AS r5, (SELECT COUNT(*) FROM sqlite_master WHERE type='view' AND name IN ('v_titulos_situacao','v_contas_receber_saldos')) AS views_r5;"
npx.cmd wrangler d1 execute lunaris-licita-hml --remote --command "PRAGMA foreign_key_check;"
npx.cmd wrangler d1 execute lunaris-licita-hml --remote --command "PRAGMA quick_check;"
```

Esperado: `tabelas=40`, `r5=13`, `views_r5=2`, FK sem linhas de erros e `quick_check=ok`. **Não executar 0004 nem repetir 0003** até confirmação.

## Gate pós-0003 aprovado, próxima 0004 (07/11/2026)

## D1 HML — 0003 VALIDADA, 0004 próxima (07/11/2026)

Duas capturas do responsável confirmaram o D1 remoto `lunaris-licita-hml` (UUID `27baeb94-1561-4737-85b0-96c86c92e4bd`) após a migration 0003: consulta `sqlite_master` retornou **40 tabelas**, **13 triggers com prefixo `trg_r5_`**, **2 views R5**; `PRAGMA foreign_key_check;` terminou com 1 comando sem violações retornadas; `PRAGMA quick_check;` retornou literalmente **`ok`**. **0001, 0002, 0003 aplicadas e validadas. Não repetir nenhuma.**

A próxima migration é `migrations/0004_ddl_v1r_r6.sql`, verificada no código da branch PR #19: aditiva, **3 CREATE TABLE**, **17 CREATE TRIGGER**, **5 CREATE INDEX**, **1 CREATE VIEW**. Após 0004 espera-se **43 tabelas de aplicação** no HML (40+3), verificadas junto de FK e quick_check. Rodar somente após `git pull --ff-only`/checkout limpo; instruir o operador a aplicar individualmente. **Ainda não foi aplicada 0004.** Não confundir migrações técnicas com homologação funcional: HML E5 aberta e `READY_PARA_D1_REMOTO=NO` para deploy/release, produção, Worker e main intocados. CI técnica anterior no SHA `fbe10f85621065af961cf8107e6dd18e454d2d68` concluída com sucesso (execução 42426462043); CI da documentação atual a conferir.

Aplicar **uma única vez**, apenas no D1 de homologação e depois de verificar a branch e o status do checkout:

```powershell
git pull --ff-only
git status --short
npx.cmd wrangler d1 execute lunaris-licita-hml --remote --file ".\migrations\0004_ddl_v1r_r6.sql"
```

O arquivo `0004` implementa estruturas de extensão futuras, **não integra PNCP/Órbita e não importa dados**. A execução remota modifica o esquema HML. Depois da execução, verificar:

```powershell
npx.cmd wrangler d1 execute lunaris-licita-hml --remote --command "SELECT COUNT(*) AS tabelas FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '_cf_%';"
npx.cmd wrangler d1 execute lunaris-licita-hml --remote --command "SELECT COUNT(*) AS tabelas_r6 FROM sqlite_master WHERE type='table' AND name IN ('licitacao_referencias_externas','licitacao_capturas_externas','documento_vinculos_extensao');"
npx.cmd wrangler d1 execute lunaris-licita-hml --remote --command "PRAGMA foreign_key_check;"
npx.cmd wrangler d1 execute lunaris-licita-hml --remote --command "PRAGMA quick_check;"
```

Esperado: `tabelas=43`, `tabelas_r6=3`, `foreign_key_check` sem linhas, `quick_check=ok`. Em qualquer erro: **não repetir automaticamente 0004**, consultar `sqlite_master` e registrar incidente. **Não executar 0005** sem validar e registrar o checkpoint.

## Evidência de execução da 0004 no D1 HML (07/11/2026)

## D1 HML — migration 0004 EXECUTADA, validação pós-migração PENDENTE (07/11/2026)

Captura do responsável mostra que `git pull --ff-only` ocorreu e `git status --short` não apresentou alterações. Em seguida, `0004_ddl_v1r_r6.sql` foi aplicada remotamente no banco **`lunaris-licita-hml`**, UUID `27baeb94-1561-4737-85b0-96c86c92e4bd`. Wrangler 4.158.0: **26 consultas SQL processadas e executadas com sucesso**, 14 rows read, 39 rows written (métricas DDL, não registros financeiros), novo bookmark. **Nenhum erro reportado na execução.** A `0004` adiciona 3 tabelas, 17 triggers, 5 índices e 1 view; esperamos **43 tabelas após a aplicação**, mas **a contagem posterior ainda não foi verificada**.

**0001–0004 foram executadas no D1 HML; não repetir.** Antes de `0005`, exigir evidência remota somente leitura: 43 tabelas; 3 tabelas R6 (`licitacao_referencias_externas`, `licitacao_capturas_externas`, `documento_vinculos_extensao`); `PRAGMA foreign_key_check;` sem violações; `PRAGMA quick_check;` igual a `ok`. Se falha, parar e investigar sem repetir 0004. PR #19 draft, nenhuma migração de dados históricos, main/Worker público/produção intocados. `READY_PARA_D1_REMOTO=NO` permanece para liberação geral.

Pós-validações somente leitura:

```powershell
npx.cmd wrangler d1 execute lunaris-licita-hml --remote --command "SELECT COUNT(*) AS tabelas FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '_cf_%';"
npx.cmd wrangler d1 execute lunaris-licita-hml --remote --command "SELECT COUNT(*) AS tabelas_r6 FROM sqlite_master WHERE type='table' AND name IN ('licitacao_referencias_externas','licitacao_capturas_externas','documento_vinculos_extensao');"
npx.cmd wrangler d1 execute lunaris-licita-hml --remote --command "PRAGMA foreign_key_check;"
npx.cmd wrangler d1 execute lunaris-licita-hml --remote --command "PRAGMA quick_check;"
```

Critérios: `tabelas=43`; `tabelas_r6=3`; FK sem violações; `quick_check=ok`. **0005 não autorizada sem estes resultados.**

## Gate pós-0004 aprovado; próxima 0005 (07/11/2026)

## D1 HML — 0004 VALIDADA, 0005 próxima (07/11/2026)

O responsável apresentou quatro capturas do D1 remoto `lunaris-licita-hml`, UUID `27baeb94-1561-4737-85b0-96c86c92e4bd`: após a `0004` (26 comandos SQL executados), o `sqlite_master` retornou **43 tabelas**; a consulta às três estruturas novas R6 retornou **3** (`licitacao_referencias_externas`, `licitacao_capturas_externas` e `documento_vinculos_extensao`); `PRAGMA foreign_key_check;` terminou sem linhas de violação; `PRAGMA quick_check;` retornou **`ok`**. Portanto **0001, 0002, 0003 e 0004 foram aplicadas e verificadas**; **NÃO repetir nenhuma**.

Próxima migration versionada: `0005_ddl_v1r_r7_w1.sql`, lida na branch PR #19; contém **2 CREATE TRIGGER** (`trg_r7_recebimento_referencia_nativa_valida` e `trg_r7_recebimento_referencia_ativa_unica`), sem novas tabelas. Implementa defesa de duplicidade de referência bancária NATIVA com conta de destino e estado de estorno. **Esperado após 0005: 43 tabelas e 2 triggers com esses nomes**, FK sem violações e quick_check=ok. Antes da execução no HML, verificar `git pull --ff-only`, `git status --short` limpo e destino correto. A `0005` **NÃO foi aplicada**; não executar `0006` até as provas. A CI do checkpoint `91a5113985f6f3623c7834a760130fe97365683f` (execução 42427535418) passou, CI do novo registro pendente. PR #19 draft, main/Worker público/D1 produção intocados, gate geral `READY_PARA_D1_REMOTO=NO` para release.

Executar **somente uma migration**, após atualizar checkout e conferir limpeza:

```powershell
git pull --ff-only
git status --short
npx.cmd wrangler d1 execute lunaris-licita-hml --remote --file ".\migrations\0005_ddl_v1r_r7_w1.sql"
```

Se a execução for concluída sem erros, consultar (somente leitura):

```powershell
npx.cmd wrangler d1 execute lunaris-licita-hml --remote --command "SELECT (SELECT COUNT(*) FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '_cf_%') AS tabelas, (SELECT COUNT(*) FROM sqlite_master WHERE type='trigger' AND name IN ('trg_r7_recebimento_referencia_nativa_valida','trg_r7_recebimento_referencia_ativa_unica')) AS gatilhos_w1;"
npx.cmd wrangler d1 execute lunaris-licita-hml --remote --command "PRAGMA foreign_key_check;"
npx.cmd wrangler d1 execute lunaris-licita-hml --remote --command "PRAGMA quick_check;"
```

**Esperado:** `tabelas=43`, `gatilhos_w1=2`, sem linhas FK, `quick_check=ok`. Se ocorrer erro, timeout ou token 10000, **PARAR; não repetir a 0005 até inspecionar schema e autenticação**. A 0005 não deve ser interpretada como validação de fluxo de recebimento real: ainda são exigidos testes E2E, sem dados de produção.
