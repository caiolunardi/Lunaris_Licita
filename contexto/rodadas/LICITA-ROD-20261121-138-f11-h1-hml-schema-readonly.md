- **ID:** `LICITA-ROD-20261121-138`
- **Sistema:** `licita`
- **Protocolo:** `context/v1`
- **Estado da rodada:** `RELATORIO_RECEBIDO`

# LICITA-ROD-20261121-138 — H1 pré-check HML: leitura estrutural controlada

- **Rodada:** `LICITA-ROD-20261121-138`
- **Data:** 21/11/2026
- **Estado:** `ACEITO_SCHEMA_READ_ONLY`, com log Windows; demais gates em aberto
- **Branch:** `feat/f11d-reconciliacao-anexos-20261120` / PR #71 draft
- **Pré-requisito comprovado:** H0 read-only no Windows, 7/7 + 10/10 testes PASS, D1 PROD confirmado por nome/UUID e D1 HML na mesma conta com UUID **DISTINTO** (`HML_EXISTS_SEPARATE`, 3 bancos listados). Nenhuma escrita remota.

## Motivação e limites

O banco `lunaris-licita-hml` **já existe na Cloudflare**. O `wrangler.hml.jsonc` versionado permanece propositalmente inerte, com D1 UUID dummy, R2 placeholder, nenhum endpoint e Worker 503. Existência/segregação do D1 HML **não prova** que seu schema esteja atualizado, vazio, acessível à aplicação ou seguro para dados sintéticos. O plano do operador é **Workers Paid US$ 5/mês**, mas os 60 segundos de CPU continuam **sem evidência no deploy**, e `wrangler.jsonc` não declara `limits.cpu_ms`. A F11D mantém aceite **37/37 local** no SHA `9fc69de`.

## Escopo técnico deste incremento (sem código de produção)

- `tools/f11-h1-hml-schema-diagnostic.mjs`: parser para saída estruturada de `wrangler d1 execute --json`, devolve apenas contagens de tabelas, existência de `empresas`/`operacoes`, quantidade de quatro tabelas F11 e de gatilhos; não imprime UUID, JSON completo, SQL, registros, nomes de outras tabelas ou PII. Distingue ausência de schema, schema existente e resultado inesperado.
- `tools/f11-h1-hml-schema-diagnostic.test.mjs`: **8 casos fictícios** de saída D1 (schema anterior, base sem tabelas de aplicação, 4 tabelas F11, falha, formato inválido e confidencialidade). Os oito casos foram avaliados pela lógica do código obtida via GitHub e passaram; **não foram executados ainda no PowerShell do operador**.
- `tools/f11-h1-hml-readonly.ps1`: primeiro executa somente esses oito testes; depois consulta `wrangler d1 list --json`, passando pelo parser H0 para exigir `HML_EXISTS_SEPARATE` e UUID PROD correto. **Somente então** executa **uma consulta SELECT sobre `sqlite_master` no banco nominal `lunaris-licita-hml`**, retornando contagens sem conteúdo de negócio. Usa `--remote --json` documentados pelo Wrangler. Nenhum acesso SQL ao banco PROD, DDL, UPDATE, INSERT, DELETE, PRAGMA mutável, backup/export, mudança de flags, deploy, criação de D1/R2, Access ou Drive.

A documentação oficial do comando D1 confirma `d1 execute <DATABASE> --remote --command --json`: <https://developers.cloudflare.com/d1/wrangler-commands/>. O parser registra `businessRowsChecked=false` e `writes=false`; este gate **não declara a HML vazia** nem autoriza migrations. Se HML mudou de conta/UUID, a consulta aborta.

## Próxima prova focalizada no Windows (somente leitura)

```powershell
cd D:\Projetos\Lunaris_Licita
git pull --ff-only
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\tools\f11-h1-hml-readonly.ps1
```

**Saídas esperadas, ainda não observadas:** oito testes PASS, `F11_H1_HML_D1_SEPARATE_VERIFIED`, `F11_H1_HML_SCHEMA_DIAG` com contagens e `F11_H1_HML_SCHEMA_READ_ONLY_PASS`. Se a HML estiver com schema antigo, preparar migração exclusivamente sintética **após autorização explícita** e comprovação de backup/restore da HML; se estiver sem schema, avaliar inicialização isolada. Não presumir resultado.

## Log Windows recebido — schema HML PASS (21/11/2026)

O gestor executou `git pull --ff-only` até SHA **`9be039676ef5545796f1f8908f1b39e6cb355835`**, seguido de `powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\tools\f11-h1-hml-readonly.ps1`. Evidência: **8/8 testes Node PASS**, `F11_H1_HML_D1_SEPARATE_VERIFIED`, `F11_H1_HML_SCHEMA_DIAG {"status":"HML_APP_SCHEMA_PRESENT","readOnly":true,"appTables":49,"f11Tables":0,"hasEmpresas":true,"hasOperacoes":true,"triggers":255,"businessRowsChecked":false,"migrationsApplied":false,"writes":false}`, `F11_H1_HML_SCHEMA_READ_ONLY_PASS`, `F11_H1_NO_REMOTE_WRITE`.

**Veredito:** `ACEITO_SCHEMA_READ_ONLY`, restrito a contagens de `sqlite_master`. **Nenhum SELECT de linhas de negócio**, nem prova de banco inteiro vazio, nem CPU/Access/Drive/backups, nem migrations/alterações remotas. A HML possui 49 tabelas, 255 triggers, ambas entidades básicas e nenhuma das quatro tabelas F11. A D1 HML isolada deve ser reutilizada, sem criar outra. Próxima frente: inventário de ocupação read-only (rodada 139), depois auditoria/backup e autorização específica antes de qualquer DML.

## Critérios de saída e restrições

- **Esta rodada só pode declarar PASS para leitura de schema remoto**, nunca para CPU real, ocupação de registros, migração HML, Access ou Google Drive.
- **CPU 60 s**: conferir em Cloudflare Dashboard `Workers & Pages > lunaris-licita > Settings > CPU Limits` no deployment efetivo, sem modificar. Documentação Paid: 30 s default, até 300 s configurável.
- Futuras verificações (separadas): ocupação HML (somente contagens, se tabelas existirem), estado do Worker HML e Access/rotas, CPU real com 93 NEXT e PDF sintético, recuperação/Drive, backup/restauração. Não reutilizar planilha ou PDFs históricos no laboratório.
- **NO-GO** M016–M018 remotas, BEGIN, flags/deploy/merge, novos D1/R2, Google Drive real, 486 registros e 17 PDFs da esposa. F11D original permanece aprovado localmente.
