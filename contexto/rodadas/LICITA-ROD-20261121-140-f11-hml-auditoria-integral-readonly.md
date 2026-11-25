- **ID:** `LICITA-ROD-20261121-140`
- **Sistema:** `licita`
- **Protocolo:** `context/v1`
- **Estado da rodada:** `RELATORIO_RECEBIDO`

# LICITA-ROD-20261121-140 — HML: contagem integral e integridade, exclusivamente leitura

- **Data:** 21/11/2026
- **Estado:** `ACEITO_FULL_READONLY_AUDIT` — Windows 10/10 PASS, 49 tabelas, 10 linhas, integridade OK no escopo
- **PR:** #71 draft, branch `feat/f11d-reconciliacao-anexos-20261120`
- **Escopo:** apenas D1 `lunaris-licita-hml`. Nenhum DDL/DML, migration, BEGIN, criação de recursos, deploy ou alteração PROD.

## Base factual

1. **F11D local aprovada:** 8/8 HTTP, 23/23 Node, 6/6 D1 e gates de build/contexto no SHA `9fc69de`.
2. **H0 inventário remoto:** 17/17 testes PASS, D1 PROD nome/UUID verificados e D1 HML com UUID distinto; HML já existe. Config Git da HML segue placeholder/503.
3. **R138:** schema HML lido: 49 tabelas de aplicação, 255 triggers, `empresas` e `operacoes` presentes, 0 de 4 tabelas F11; nenhum write.
4. **R139 — log Windows recebido e aprovado:** 8/8 testes, 6 contagens na HML: **empresas=3, usuarios=1, vinculos=3, operacoes=1, documentos=0, titulos_pagar=0**. `HML_SAMPLE_HAS_ROWS`, `completeDatabaseAudit=false`, `writes=false`. Portanto o D1 HML **NÃO está vazio**, sua origem e retenção precisam ser respeitadas. **Proibido reset/limpeza automática**.

## Implementação candidata R140

- `tools/f11-h1-hml-full-audit.mjs`: parser estrito de JSON Wrangler/D1; recebe lista `sqlite_master` de **exatamente 49 tabelas**, valida identificadores alfanuméricos/underscore (sem interpolação insegura) e produz **um SELECT com 49 COUNT(*)**. Resume somente nomes de tabelas já presentes no schema e quantidades, sem dados de negócio ou IDs; recusa schema drift, duplicidade, injeção, contagens inválidas ou retorno inesperado. `allApplicationTablesEmpty` nunca se refere às tabelas internas do SQLite.
- `tools/f11-h1-hml-full-audit.test.mjs`: **10 testes fictícios** para contagens completas/parciais, SQL injection/nomes malformados, schema drift, `quick_check`, `foreign_key_check` e confidencialidade. Lógica analisada com fixtures na execução JS isolada da ferramenta: **12 cenários avaliados PASS**, sem execução real do test-runner Windows nesta revisão.
- `tools/f11-h1-hml-full-audit-readonly.ps1`: antes de qualquer SQL, executa os testes, verifica novamente `wrangler d1 list --json` com o parser H0 (`HML_EXISTS_SEPARATE`, PROD nome/UUID corretos), então **quatro consultas read-only apenas na HML**: nomes de tabelas pelo `sqlite_master`, contagens de 49 tabelas, `PRAGMA quick_check;`, `PRAGMA foreign_key_check;`. A lista/SQL gerados ficam internos ao script; a saída exibe somente relatórios sanitizados. Se identidade, schema, SQL, integridade ou dados retornados divergirem, falha fechada, **sem escrita**.
- Nenhum script adicionado altera `wrangler.jsonc`, `wrangler.hml.jsonc`, SQL versionado, Worker ou Google Drive.

## Comando focalizado do operador

```powershell
cd D:\Projetos\Lunaris_Licita
git pull --ff-only
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\tools\f11-h1-hml-full-audit-readonly.ps1
```

**Resultados NÃO confirmados ainda:** contagens 49 tabelas, quantas não vazias, `quick_check` e `foreign_key_check`. Se houver erro do Wrangler/PRAGMA, isso é bloqueio de evidência, **não autorização para migrar**. A consistência entre consultas em momentos diferentes não é garantia de snapshot transacional; nada é alterado.

## Log Windows recebido — R140 ACEITA, ocupação integral e integridade (21/11/2026)

O operador executou `git pull --ff-only` até **`b1c7a309522c2a8c67594305ab812f835db26414`**, seguido de `powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\tools\f11-h1-hml-full-audit-readonly.ps1`. Evidências:

- **10/10 testes Node PASS**; `F11_HML_D1_SEPARATE_VERIFIED`; `F11_HML_49_TABLE_NAMES_VALIDATED`.
- `F11_H1_HML_ALL_TABLE_COUNTS`: `status=COUNTS_OK`, `checkedTables=49`, `nonEmptyTables=6`, `totalRowsAcrossTables=10`, `allApplicationTablesEmpty=false`.
- Únicas seis tabelas populadas: `empresas=3`, `usuarios_empresas=3`, `usuarios=1`, `operacoes=1`, `fornecedores=1`, `eventos_auditoria=1`. As outras **43 tabelas de aplicação** estavam sem linhas nas consultas executadas.
- `F11_H1_HML_QUICK_CHECK` = `QUICK_CHECK_OK`; `F11_H1_HML_FOREIGN_KEYS` = `FOREIGN_KEYS_OK` com 0 violações.
- `F11_HML_FULL_READONLY_AUDIT_PASS`, `F11_HML_NO_REMOTE_WRITE`; nenhuma DDL/DML, PROD, migration, deploy ou upload. **Verificações realizadas em chamadas distintas, não snapshot transacional.** `quick_check` e `foreign_key_check` passam em seus respectivos escopos; não são promessa de ausência de qualquer defeito na aplicação ou de restauração garantida.

**Veredito R140: `ACEITO_FULL_READONLY_AUDIT`.** Não declarar dados existentes descartáveis; não executar M016–M018 ou importação sintética sobre HML sem backup do estado de 10 registros e decisão explícita. R141 abre plano de export **da HML exclusivamente**, hash local e teste de restauração futuro **somente em D1 descartável e isolado**, que depende de autorização separada. A Cloudflare informa `wrangler d1 export <database> --remote --output=<arquivo>` e que exportações podem bloquear outros requests enquanto ocorrem: https://developers.cloudflare.com/d1/best-practices/import-export-data/. CPU Workers Paid 60 s efetivo, Access, Google Drive e H1 de carga continuam pendentes.

## Próxima decisão somente após este resultado

- Se ocupação de outras tabelas for encontrada, **preservar registros** e identificar sua função antes de aplicar M016–M018 na HML.
- Mesmo se as 49 tabelas estiverem zeradas, **não migrar sem** plano de backup/export e ensaio de restauração, CPU Workers Paid medido no ambiente real, Access/Drive isolados e autorização específica.
- Estado de CPU **60 s efetiva** continua desconhecido (`wrangler.jsonc` não declara `limits.cpu_ms`); o plano Paid informado pelo gestor não comprova a configuração publicada.
- HML e PROD **NO-GO** para alterações neste checkpoint; 486 registros e 17 PDFs reais preservados.
