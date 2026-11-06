# LICITA-ROD-20261106-010 — DDL física V1 e validação exclusivamente local

- **Sistema:** `licita`
- **ID:** `LICITA-ROD-20261106-010`
- **Protocolo:** `context/v1`
- **Corte/fuso:** 2026-11-06, America/Sao_Paulo
- **Estado da rodada:** `PREPARADA` — artefato SQL e testes entregues; **sem auditoria adversarial independente nem aceite de D1 remoto**.
- **Mandato humano:** responsável aprovou prosseguir com "DDL V1 — Estrutura física e validação local" após a revisão do modelo relacional.
- **Branch:** `feat/ddl-v1-validacao-local-20261106` (parte da PR #7, baseada na branch de desenho da PR #6).
- **Âncora de commit:** `Licita-Round: LICITA-ROD-20261106-010`.
- **Verificação SQL local:** `APROVADA_NO_ESCOPO`.
- **Revisão independente:** `NAO_VERIFICADO`.
- **Autorização para executar no D1 remoto / deploy:** `NAO_CONCEDIDA_NESTA_RODADA`.

## Produtos e rastreabilidade

- [Migration física](../../migrations/0001_ddl_v1.sql): **39 tabelas** em SQLite STRICT, **47 índices explícitos**, **17 triggers**, **3 views**; 11 FKs tipadas de propriedade documental e FKs compostas de escopo.
- [Documentação e limites](../../docs/architecture/DDL_V1_VALIDACAO_LOCAL.md): especificação dos gates, preservação do legado e fronteiras da prova.
- [Matriz de campos conciliada](../../docs/architecture/MATRIZ_COBERTURA_LEGADO_V1.md): 350/350 campos do código de origem com destino relacional/documental verificado.
- [Testes físicos](../../tests/test_ddl_v1.py), [guardas complementares](../../tests/test_ddl_v1_guardas.py) e [spike anterior](../../tests/test_modelo_sqlite_v1.py): **61+15+8 = 84 casos SQLite locais**, todos aprovados.
- [Config D1 de teste](../../tests/wrangler-d1-local.jsonc): ID fictício e banco descartável, sem modificar a configuração de produção.
- [CI de comprovação](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/42302094733): sucesso em npm/contexto, três suítes SQLite, `wrangler d1 execute --local`, `PRAGMA foreign_key_check` e contagem de **39 tabelas de usuário** (a tabela `_cf_KV` é interna e foi excluída do assert).

## Revisão crítica: o que está e o que não está demonstrado

**Demonstrado:** criação relacional no SQLite e runtime D1 local; integridade de FK simples e composta; exclusividade de competência, parcela, estorno e anexo ativo; limites de tipo/coluna; preservação de ausência histórica; checks de valor, guardas SQL de excesso de recebimento, estorno espelhado e baixa administrativa; vinculação de 350 nomes a colunas ou módulo documental.

**Ainda não demonstrado:** integridade das linhas **reais** de Sheets/Drive; autorização JWT; o cálculo de quantidade em transações de várias tabelas; 58 contratos funcionais completos; concorrência real de requisições D1; comprovação de bytes em R2/Drive e política automática 24 meses + 30 dias; restore e cutover. A CI **não é certificação** para operar com dados financeiros em produção.

## Limites e próxima ação

1. Manter as PRs #6 e #7 em **draft**, sem merge não revisado e sem deploy.
2. Solicitar auditoria independente adversarial da migration, especialmente triggers, D1 STRICT, FK composta, dados históricos incompletos e backend transacional.
3. Só depois planejar implementação de transações do backend, testes fim-a-fim e eventual aplicação **autorizada** ao D1 `lunaris-licita-hml` isolado. **Nunca ligar o banco de HML ao Worker de produção.**
4. A migração integral de planilhas e anexos **permanece última fase**, quando o app completo estiver homologado e houver backup/reconciliação 100%.
