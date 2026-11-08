# Brief para reauditoria externa da remediação DDL V1-R

**Revisor exigido:** segunda IA ou pessoa diferente do autor da correção. **Não aceitar autoauditoria do autor do patch como independente.**

## Escopo congelado

- Repo: `caiolunardi/Lunaris_Licita`; PR de correção [#9](https://github.com/caiolunardi/Lunaris_Licita/pull/9) em `fix/ddl-v1-auditoria-regras-boletos-20261106`.
- **Commit de implementação/testes a auditar:** `0808b8d4195ddce194c7cb976530240c2fc5c43f`. Commits editoriais posteriores não mudaram `migrations/0001_ddl_v1.sql` nem os testes; confirmar com diff antes de começar.
- Original com falhas: `81212c206d0c6b4d8f05f005b8dc4424f3b963f9`.
- Não executar `--remote`, não editar DDL ou documentos de implementação; não migrar arquivos ou dados.
- Leia **primeiro às cegas** `migrations/0001_ddl_v1.sql`, `docs/architecture/CONTRATO_NEGOCIO_V1_R.md`, código do Apps Script legado em `historico/apps-script-v0.7.0/appsscript/`, e `tests/test_ddl_v1_regressoes_auditoria.py`. Só **depois** leia `docs/architecture/REMEDIACAO_AUDITORIA_DDL_V1_R.md` e o parecer da PR #8.

## Perguntas de auditoria (sem pressupor respostas)

1. **Compatibilidade:** boleto FORNECEDOR pode ser avulso com `compra_id=NULL` e fornecedor por ID ou nome? Conta DIVERSO avulsa/recorrente pode existir **sem PDF**, e pode receber boleto posteriormente? Quando compra existe, compra e fornecedor precisam existir e coincidir, compra CONFIRMADA. Nenhuma compra fictícia pode ser exigida.
2. **FK/NULL:** valide campo a campo todas as FKs compostas (incluindo `NULL` parcial), escopo `empresa_id` e estado dos pais. Procure cadeias quebradas.
3. **Financeiro:** status cancelado/pago, baixa administrativa e desfazimento, estorno espelhado, retenções, confere e saldos legados, transição posterior de NF/empenho/licitacao, concorrência e idempotência. Diferencie defeito atual no SQL e obrigação futura do Worker.
4. **Documentos:** upload pending→verificado sem modificar bytes, auditoria da verificação, papéis tipados, transferência R2→Drive apenas com cópias com SHA/tamanho conferidos e política 24 meses +30 dias. Explique quais partes **não podem** ser verificadas pelo SQL sem um backend real.
5. **Dados históricos:** não inventar valores ausentes nem perder linhas/anexos. Matriz 350/350 é do código de origem, não das planilhas reais.
6. **Regressões e testes negativos:** a PR #8 tinha testes que **passavam ao reproduzir defeitos**. A PR #9 precisa ter testes que **rejeitam** os estados inválidos e **aceitam** os legítimos. Conteos e justificativas devem estar corretos.
7. **Operacional:** migration `0001` foi alterada enquanto nenhuma base remota tinha esse schema. Analisar idempotência, compatibilidade com SQLite e Wrangler local, limites D1 e ausência de `--remote`.

## Saída obrigatória

- Relatório com SHA validado, identidade do revisor/versão, comandos/logs de provas e novos defeitos classificados por gravidade.
- Tabela A01–A12 com `CONFIRMADO_CORRIGIDO`, `CORRIGIDO_PARCIAL`, `AINDA_FALHA` ou `NAO_VERIFICADO`.
- Separar `DDL_APTA_NO_ESCOPO` de `WORKER_PENDENTE`; nunca dar `READY_PARA_D1_REMOTO` só com CI verde.
- Sem correções automáticas, merge, deploy, migração ou alterações da branch, a menos que o responsável autorize em etapa própria.
