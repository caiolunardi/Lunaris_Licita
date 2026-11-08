# D1 HML — inventário seguro e preparação de migrations 0001–0013

**Estado: NÃO APLICADO NO REMOTO.** O banco `lunaris-licita-hml` foi criado anteriormente pelo responsável, mas seu estado **atual** ainda não foi comprovado. PR #19 é draft, `READY_PARA_D1_REMOTO=NO`. Não associar o banco ao Worker público `lunaris-licita`.

## Fase A — inspeção somente de leitura, sem executar migrations

No painel Cloudflare, abrir Storage & databases > D1 > **lunaris-licita-hml** e capturar Overview (nome, ambiente, contagem). No Console, a seguinte consulta **somente lê metadados** do schema e permite identificar tabelas, índices, views e triggers:

```sql
SELECT type, name FROM sqlite_master
WHERE type IN ('table','index','trigger','view')
  AND name NOT LIKE 'sqlite_%'
  AND name NOT LIKE '_cf_%'
ORDER BY type, name;
```

Não confundir a tabela interna `_cf_KV` com dado de negócio. Se o resultado tiver algum objeto não esperado, **PARAR**: investigar em vez de aplicar por cima. Se estiver vazio, registrar evidência e data, mas isso ainda **não autoriza** a execução remota.

Alternativa via Wrangler, **somente leitura**, na máquina do responsável e com login já autorizado:

```sh
npx wrangler d1 info lunaris-licita-hml
npx wrangler d1 execute lunaris-licita-hml --remote --command "SELECT type,name FROM sqlite_master WHERE type IN ('table','index','trigger','view') AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '_cf_%' ORDER BY type,name;" --json
```

**Não utilizar** `--file`, `migrations apply`, `time-travel restore`, `delete` ou qualquer comando com DDL neste estágio. Os comandos acima não precisam do UUID e não exigem alteração do `wrangler.jsonc` público.

## Fase B — plano reproduzível OFFLINE

No repositório (branch PR #19), executar:

```sh
node tools/d1-hml-preflight.mjs
```

O programa lista os **13 arquivos versionados** e produz hashes SHA-256 por migration e hash do conjunto. Nenhum comando de rede ou de banco é executado. Caso um arquivo mude, seja acrescentado ou removido, a execução bloqueia e requer nova auditoria.

Se a saída da consulta do Wrangler for salva **sem credenciais ou dados pessoais** em arquivo JSON fora do repositório, também é possível classificá-la localmente:

```sh
node tools/d1-hml-preflight.mjs --inventory-file arquivo-inventario-hml.json
```

Mesmo o resultado `EMPTY_SCHEMA_CANDIDATE` **nunca** retorna `readyForRemoteApply=true`, pois uma captura pode estar desatualizada e o backup não está comprovado.

## Fase C — precondições de uma autorização FUTURA

Somente após nova autorização expressa para preparar o D1 HML remoto:

1. Confirmar por consulta recente o nome/UUID e que o banco está isolado de produção e sem dados reais.
2. Registrar **bookmark** do D1 Time Travel no instante anterior à mudança (`wrangler d1 time-travel info lunaris-licita-hml`) **e** exportação SQL independente para pasta local protegida (com arquivo ignorado pelo Git). Time Travel é recuperação por ponto, não backup externo: **restaurar destrói o estado atual**.
3. Fazer implantação de esquema no **banco de homologação isolado**, um arquivo por vez, na ordem 0001→0013, com hash comparado ao manifesto. Não utilizar `--remote` na CI nem inserir credenciais no repositório.
4. Verificar `PRAGMA foreign_key_check;`, `PRAGMA integrity_check;` e inventário esperado (**49 tabelas** sem internas); conferir triggers, FKs, índices, views, integridade de auditoria, WAL/limites e comportamento em Workerd.
5. Validar plano de rollback executável **antes** de testes com escrita. Eventual restore via Time Travel exige decisão humana expressa.
6. Só depois avaliar um `wrangler.hml.jsonc` com nome/UUID do banco real e bindings HML separados; manter `wrangler.jsonc` do Worker publicado intacto.
7. Qualquer falha ou dado inesperado implica BLOQUEIO e investigação — não apagar nem sobrescrever estado.

Fonte oficial de comandos: https://developers.cloudflare.com/d1/wrangler-commands/ . Recuperação: https://developers.cloudflare.com/d1/reference/time-travel/ .

**Escopo desta rodada:** scripts de plano, testes e documentação, sem acesso ao console Cloudflare nem alteração do banco remoto. A migração de planilhas e anexos antigos continua como última etapa depois da homologação integral.

## Evidência de leitura visual recebida em 07/11/2026

O responsável forneceu captura do Console D1 com a consulta read-only de `sqlite_master` acima e resultado `This query returned no data`. **Não havia objetos de aplicação retornados no banco consultado naquele momento.** O nome do banco não está presente no recorte: confirmar por Overview que é `lunaris-licita-hml` antes de gravar. A consulta read-only **não** demonstra por si só existência de backup independente ou janela de recuperação. O próximo comando autorizado para verificação é **`/bookmark`**, que apenas obtém o ponto atual de Time Travel. **Não usar `/restore`**. Após o bookmark ainda falta export/recuperação e autorização explícita antes de migrar o D1 HML remoto.

## Evidência adicional — bookmark capturado em 07/11/2026

Captura fornecida pelo responsável comprova que o Console D1 respondeu a `/bookmark` após a consulta `sqlite_master` sem objetos. O identificador começa em `00000006-` e termina em `bb526`; o valor integral foi deixado apenas na captura do chat, não no repositório. **Não houve execução de `/restore` nem de DDL remoto.**

**Atenção à temporalidade:** Cloudflare D1 Time Travel é janela limitada, de até **7 dias no plano Workers Free** e **30 dias no Workers Paid**; não equivale a backup exportado e duradouro. Antes de migrações, conferir o nome real `lunaris-licita-hml` no Overview, registrar versão/identidade, exportar em ambiente seguro com `wrangler d1 export lunaris-licita-hml --remote --output=<caminho-local-protegido>` (somente leitura, mas pode bloquear outras requisições durante exportação), verificar integridade do arquivo e obter autorização humana específica. Não executar DDL nem publicar bindings. Referências oficiais: https://developers.cloudflare.com/d1/reference/time-travel/ e https://developers.cloudflare.com/d1/best-practices/import-export-data/.

## Evidência de identidade D1 HML — Overview (07/11/2026)

Nova captura do responsável confirmou **o banco exato `lunaris-licita-hml` no Cloudflare D1 Overview**, com **Number of Tables = 0**, **Rows written = 0 (painel no intervalo visível)** e armazenamento 12,29 KB (metadados SQLite/D1 não equivalem a dados de aplicação). Essa prova, combinada ao SELECT sobre `sqlite_master` sem resultados e ao `/bookmark` obtido no mesmo Console, fecha os gates de identificação, ausência de esquema de negócio e referência Time Travel **na data da captura**. Não comprova export SQL independente, recuperação do arquivo ou elegibilidade para escrita. **Nenhuma migration remota executada, `READY_PARA_D1_REMOTO=NO`.** Próximo gate: export SQL remoto **somente leitura** para diretório protegido fora do repositório (Wrangler CLI do responsável), validar arquivo e seu hash, depois receber autorização específica para aplicar 0001–0013 no HML.

Exemplo no terminal Windows PowerShell, a partir de ambiente autorizado e com Wrangler autenticado (sem enviar o arquivo ao Git):

```powershell
npx wrangler d1 export lunaris-licita-hml --remote --output="$env:USERPROFILE\Downloads\lunaris-licita-hml-pre-migration.sql"
Get-FileHash "$env:USERPROFILE\Downloads\lunaris-licita-hml-pre-migration.sql" -Algorithm SHA256
```

O `--remote` identifica **a origem de leitura** do export; **não** implanta migrations. Não executar comandos `d1 execute --file`, `migrations apply` nem `time-travel restore` ainda. A exportação pode bloquear temporariamente consultas em bancos maiores; neste banco sem tabelas de aplicação, o risco operacional é baixo mas não nulo.

## Export remoto realizado pelo responsável em 07/11/2026

Captura de terminal confirma `Downloaded ... successfully!` no arquivo local `lunaris-licita-hml-pre-migration.sql` após `npx.cmd wrangler d1 export lunaris-licita-hml --remote`. SHA-256: `309D1516F5D4F4F792B17106F7B761312F848C634E3028D70E6EB8ED39DF7398`. **A URL presigned temporária da exportação não foi copiada para o repositório.**

Antes de aplicar migrations, no mesmo PowerShell:

```powershell
$dump = Join-Path $env:USERPROFILE 'Downloads\lunaris-licita-hml-pre-migration.sql'
Get-Item $dump | Select-Object Name, Length
Get-FileHash $dump -Algorithm SHA256
```

O responsável deve preservar segunda cópia protegida em armazenamento independente do computador, comparar hash e **não** enviar dump nem URLs assinadas ao chat/GitHub. Se disponível, testar importação do dump apenas em SQLite local descartável e `PRAGMA integrity_check;` (**não** no D1 remoto). Um arquivo com SHA conhecido ainda não comprova restore testado. O banco HML segue inalterado, as 13 migrations seguem bloqueadas até validação e permissão expressa.

## D1 HML — tamanho do dump observado em 07/11/2026

Captura do PowerShell confirmou `Get-Item ... | Select Name,Length` com **32 bytes**, arquivo `lunaris-licita-hml-pre-migration.sql` e `Get-FileHash` repetindo SHA-256 `309D1516F5D4F4F792B17106F7B761312F848C634E3028D70E6EB8ED39DF7398`. Compatível com dump do banco sem tabelas, **não comprova por si só SQL válido nem restore**. Próxima ação permitida: apenas `Get-Content -Raw` local para conferir o texto exato do arquivo de 32 bytes; uma cópia separada do PC é recomendada. **Não executar SQL, /restore, DDL ou deploy remoto ainda. `READY_PARA_D1_REMOTO=NO`.**

Para verificar somente o conteúdo, sem executar a instrução SQL:

```powershell
Get-Content "$env:USERPROFILE\Downloads\lunaris-licita-hml-pre-migration.sql" -Raw
```

O arquivo de 32 bytes pode conter apenas cabeçalho/configuração SQL. Caso apareça conteúdo inesperado, bloquear e investigar. Não executar esse SQL no D1 remoto.

## Verificação do conteúdo do export (07/11/2026)

Em 07/11/2026 o responsável mostrou o conteúdo completo do export SQL pré-migração de `lunaris-licita-hml`, arquivo de 32 bytes: `PRAGMA defer_foreign_keys=TRUE;`. Isso é uma instrução SQLite válida, sem DDL nem dados, coerente com o banco sem tabelas de aplicação, confirmado anteriormente em Overview e `sqlite_master`. Export feito com sucesso; SHA-256 já conferido e registrado; bookmark Time Travel observado. **Restore independente não testado; uma segunda cópia protegida segue recomendada.** Nenhuma migration foi executada em D1 remoto. Próximo gate: confirmar cópia independente e autorização operacional de DDL restrita ao HML antes de aplicar `0001`–`0013` sequencialmente. `READY_PARA_D1_REMOTO=NO`, PR #19 draft.

Este dump representa o estado vazio, não contém instruções `CREATE TABLE` nem `INSERT`. Antes de executar migrations remotas, preservar outra cópia em local independente e confirmar autorização limitada ao banco HML correto. Não confundir o dump do estado vazio com prova de restauração completa de um sistema populado.
