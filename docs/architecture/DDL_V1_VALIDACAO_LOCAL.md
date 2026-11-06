# DDL V1 — estrutura física SQLite e evidências de validação local

**Sistema:** Lunaris Licita · **Rodada:** `LICITA-ROD-20261106-010` · **Estado:** `DDL_LOCAL_TESTADA_COM_RESSALVAS`.

> **Fronteira de segurança:** migration criada e testada **em SQLite local e no emulador D1 local do Wrangler na CI do GitHub**. O D1 Cloudflare `lunaris-licita-hml` permanece **sem tabelas confirmadas** após esta etapa; nenhuma conexão à conta Cloudflare, binding, arquivo R2, Google Drive ou planilha real foi usada. Esta PR **não autoriza deploy** nem importação.
>
> [Modelo V1](MODELO_RELACIONAL_CANDIDATO_V1.md) · [Matriz origem→físico (350 campos)](MATRIZ_COBERTURA_LEGADO_V1.md) · [Contratos adversariais ainda pendentes no backend](CONTRATOS_TESTES_RELACIONAIS_V1.md) · [Migração integral final](../migration/PLANO_MIGRACAO_INTEGRAL_LEGADO_V0_1.md).

## Artefatos

| Caminho | Conteúdo |
| --- | --- |
| `migrations/0001_ddl_v1.sql` | Migration versionada para SQLite `STRICT`; 39 tabelas, 47 índices explícitos, 17 triggers e 3 views |
| `tests/test_ddl_v1.py` | 61 testes de estrutura, relacionamentos, documentos, financeiro, governança e índices |
| `tests/test_ddl_v1_guardas.py` | 15 verificações: 350 campos físicos, limites, guardas financeiras, unicidade, atomicidade local |
| `tests/test_modelo_sqlite_v1.py` | 8 ensaios preliminares de FK e unicidade em subconjunto de tabelas |
| `.github/workflows/quality.yml` | CI executa Node/contexto, três suítes SQLite e smoke do Wrangler D1 local. Sem credenciais de Cloudflare, sem `--remote` |
| `tests/wrangler-d1-local.jsonc` | Config de teste com ID D1 fictício, nunca usado no Worker de produção |

A migration é deliberadamente **não idempotente** em nível DDL: `CREATE TABLE` sem `IF NOT EXISTS` detecta reaplicação inesperada. No futuro, o histórico de migrations do Wrangler controlará quais arquivos já foram aplicados. Nunca executar duas vezes o mesmo arquivo em um banco existente. Não versionar dados reais ou SQLite preenchido.

## Como testar localmente

A partir da raiz do repositório, com Python 3.11+ e SQLite 3.37+:

```bash
python3 -m unittest discover -s tests -p 'test_modelo_sqlite_v1.py' -v
python3 -m unittest discover -s tests -p 'test_ddl_v1.py' -v
python3 -m unittest discover -s tests -p 'test_ddl_v1_guardas.py' -v
npm run check
```

Os testes usam `:memory:` — criam bancos descartáveis, sem banco de produção e sem chamadas de rede; `PRAGMA foreign_keys=ON`, `foreign_key_check` e `integrity_check`. A CI da PR executou as três suítes em 06/11/2026 com 8+61+15 = **84 casos aprovados** e uma aplicação completa da migration no Wrangler D1 **local**, resultando em **39 tabelas do Licita** (o D1 cria também a tabela interna `_cf_KV`, não contada): <https://github.com/caiolunardi/Lunaris_Licita/actions/runs/42302094733>.

O uso do modo **STRICT** segue recomendação do [Cloudflare D1 Workers Binding API](https://developers.cloudflare.com/d1/worker-api/). Os [limites oficiais](https://developers.cloudflare.com/d1/platform/limits/) incluem no máximo 100 colunas por tabela e 100 KB por instrução; a suíte verifica número de colunas das 39 tabelas. A compatibilidade **no runtime Wrangler local** foi comprovada no escopo de aplicação do esquema e contagem de tabelas. A integração com o Worker, os tempos de consulta e as regras transacionais ainda não foram demonstrados. Python SQLite não substitui 100% o comportamento operacional do D1.

## Garantias implementadas no SQLite

- **Escopo empresarial:** `empresa_id` e FK composta nos vínculos pai-filho, impedindo ligar compra, item, envio, NF, recebimento, boleto e documento a outra empresa ou a outro empenho quando os IDs escopados estão presentes.
- **Dinheiro e quantidade:** `INTEGER` de centavos e milésimos; limites seguros para JavaScript; valores negativos proibidos quando não fazem sentido; `NULL` distinto de zero; estados enumerados. Lucro negativo permanece válido no snapshot da calculadora.
- **Pagamentos de fornecedor:** um título admite apenas uma quitação administrativa ativa; desfazimento somente da quitação original do **mesmo título**; não é movimentação bancária negativa.
- **Recebimentos do órgão:** estorno obrigatoriamente espelha data civil, valores e retenção do recebimento original, no máximo uma vez; novo crédito validado não ultrapassa saldo bruto considerando créditos não estornados; valor bruto/retencao prevista/numero da parcela não podem ser reescritos após haver movimento.
- **Recorrências:** `(recorrencia_id, competencia)` único mesmo depois de cancelar/pagar; `YYYY-MM` validado quanto ao formato e intervalo do mês; beneficiário/categoria exigidos para conta DIVERSO validada.
- **Documentos:** 11 FKs tipadas com exatamente um dono por vínculo, chave R2 exclusiva por empresa, versão imutável, verificações básicas de localização e metadados antes de marcar como `VERIFICADO`. Arquivamento não pode ser registrado como concluído sem destino e carimbo de verificação.
- **Histórico:** triggers que impedem `UPDATE/DELETE` em recebimentos, baixas, cotações, revisões, versões de arquivo e eventos de auditoria.
- **Migração:** unicidade de lote/snapshot e de mapeamento do mesmo ID de origem; campos legados com `NULL` e estados `PENDENTE` para preservar ausência sem fabricar fatos.
- **Consultas:** views derivadas para créditos ativos, saldos de contas a receber e situação de títulos a pagar; sem materializar totais financeiros conflitantes.

## Proteções que a DDL **não** consegue comprovar sozinha

**Falhas ainda bloqueantes para considerar o aplicativo pronto:**

1. **Validação de domínio no Worker:** datas civis reais (fevereiro e dias inexistentes), normalização confiável de CNPJ/números/nomes, cálculo de dia recorrente 29–31, campos obrigatórios condicionais, mudanças de estado, cancelamentos e autorização de usuário; o SQL faz apenas verificações que cabem numa linha, salvo triggers específicas. Em especial, formato `YYYY-MM-DD` não garante data do calendário.
2. **Somatórios comerciais e concorrência:** `Σ empenhado ≤ ganho`, `Σ comprado ≤ empenhado`, `Σ enviado ≤ comprado`, `Σ faturado ≤ empenhado`, total NF=itens=parcelas, preservando status e versões. O backend deverá implementar guardas atômicas, `db.batch` ou abordagem equivalente testada no D1; não usar leituras isoladas em outra requisição para validar novas escritas.
3. **Transação externa R2/Drive:** upload com hash/tamanho de bytes, outbox, confirmação de leitura, restauração após falhas, 24 meses desde último encerramento válido e 30 dias de sobreposição. Status/sha informados ao SQL **não são prova de bytes**; só o job pode atestar.
4. **Migração real de produção:** a cobertura de 350 campos é cobertura do **código do legado**, não da base real. Ainda faltarão inventário de abas adicionais, URLs, IDs ausentes, fórmulas e arquivos efetivos; todos requerem preservação/reconciliação final 100%. Dados incompatíveis devem permanecer em snapshot/quarentena com referência e pendência visível — não ser descartados.
5. **Observabilidade/segurança:** JWT/audience do Cloudflare Access, autorização por papel e empresa, proteção de segredos fora do SQL e trilha de auditoria sem permitir gravação pelo cliente. As duas FKs de `titulo_pagar.compra_id/fornecedor_id` só validam fornecedor compatível quando ambas são preenchidas; para novas contas vinculadas, o serviço deve exigir os dois campos e o vínculo correto.
6. **Perfis e performance:** medir `EXPLAIN QUERY PLAN` das consultas de produção, avaliar grandes cargas/reporte, limites de duração/custo D1, e verificar restauração antes de habilitar banco operacional.

## Gates da próxima fase

| Gate | Condição para avanço |
| --- | --- |
| G1 — SQL local | **Aprovado no escopo da CI**: 39 tabelas, 84 casos automatizados, 350/350 nomes físicos, integridade SQLite |
| G2 — Auditoria adversarial | **Pendente:** análise independente das 39 tabelas, triggers, FKs, modelos de dados reais esperados, concorrência e casos que dependem do Worker |
| G3 — Wrangler D1 local | **Aprovado no escopo de smoke:** SQL aplicado em base descartável, `PRAGMA foreign_key_check` executado e 39 tabelas de usuário confirmadas; [CI 42302094733](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/42302094733) |
| G4 — Aplicação no D1 HML | **Não autorizada nesta etapa:** exige aceite de G2/G3, backups e plano de rollback |
| G5 — App homologado | **Futuro:** interface e APIs completas, permissões/fluxos/documentos |
| G6 — Migração integral | **Última fase obrigatória:** todos os registros, vínculos, saldos e anexos do legado, com reconciliação e cutover controlado |

**Veredito:** a DDL V1 está **localmente executável e passou os testes implementados**; não equivale à homologação adversarial completa, nem à aprovação para criar tabelas no D1 Cloudflare. Não dar `READY=YES` automático a uma CI verde.
