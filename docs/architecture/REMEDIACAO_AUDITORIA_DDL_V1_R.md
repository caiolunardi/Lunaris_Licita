# Remediação DDL V1-R — Auditoria transversal e boletos avulsos

**Rodada:** `LICITA-ROD-20261106-011` · **PR:** [#9](https://github.com/caiolunardi/Lunaris_Licita/pull/9) (draft, base PR #7) · **Estado:** `REMEDIACAO_LOCAL_TESTADA_COM_RESSALVAS`.

> **Limite:** esta branch modifica a migration **antes de qualquer aplicação remota**. Nenhuma tabela foi criada no D1 `lunaris-licita-hml` e nenhum dado Sheets/Drive/R2 foi tocado. Não combinar migration modificada com banco previamente criado; ela ainda é bootstrap `0001` exclusivamente local. Não integrar em `main` sem reauditoria e aceite.

## Decisão de negócio que motivou a correção

O aplicativo original era um **gerenciador de boletos independente de compras e licitações**. Um fornecedor pode gerar uma obrigação financeira antes de qualquer compra cadastrada. Isso não deve ser visto como erro ou disparar criação fictícia de compra.

- **Boleto FORNECEDOR avulso:** `compra_id=NULL`, fornecedor por ID ou texto histórico, documento opcional.
- **Boleto FORNECEDOR ligado a compra:** `compra_id` existe, `fornecedor_id` corresponde exatamente ao fornecedor da compra, compra `CONFIRMADA`.
- **Conta DIVERSO:** avulsa ou decorrente de recorrência, sem compra/fornecedor; boleto não é obrigatório e pode ser anexado posteriormente; uma regra recorrente não duplica seu valor nos totais.
- **Compromisso pago/cancelado:** eventos de baixa e desfazimento preservados; nunca reinterpretar **desfazimento administrativo** como estorno financeiro bancário. Nome e data/valor legados não conhecidos ficam `NULL`, sem inventar informação.
- **Compatibilidade de dados:** identificar 100% dos registros e anexos reais permanece requisito da **última fase**; dados incompletos legados precisam de quarentena rastreável, não conversão silenciosa.

Contrato detalhado: [CONTRATO_NEGOCIO_V1_R.md](CONTRATO_NEGOCIO_V1_R.md).

## Mapeamento dos 12 achados — mitigação local

| ID | Antes | Correção aplicada na migration `0001_ddl_v1.sql` | Limite |
| --- | --- | --- | --- |
| A01 | FK da compra ignorada quando fornecedor NULL | FK independente `compra_id,empresa_id` + CHECK de par + trigger de compra confirmada; **compra NULL continua válida** | Registros legados órfãos reais precisam reconciliação |
| A02 | Cotação apontava item de outra licitação | FK composta `(item_licitacao_id,licitacao_id,empresa_id)` e CHECK do par | Revisões/edições simultâneas cabem ao Worker |
| A03 | Versão documental PENDENTE não conseguia evoluir | Identidade/bytes imutáveis; estado pode progredir com `versao+1`, localização verificada e evento de auditoria | O Worker deve autenticar quem verificou bytes reais |
| A04 | Cancelamento ocultava título pago | Trigger impede cancelar com quitação ativa ou estado legado `SIM` | Ajustes reais exigem evento de desfazimento/revisão |
| A05 | Título cancelado podia receber quitação | Trigger rejeita QUITACAO de cancelado | Backend mantém CAS e autorização |
| A06 | ARQUIVADO com destino PENDENTE | Transições PENDENTE→COPIANDO→VALIDANDO→SOBREPOSICAO→ARQUIVADO, destino DRIVE VERIFICADO, hash/tamanho/versão iguais ao R2, bloqueio e período de 30 dias; exclusão lógica R2 condicionada | 24 meses e pendências comerciais/verificação de bytes no Drive e backup restaurável **ainda dependem do job**, não estão implementados |
| A07 | Legado pendente gerava saldo consolidado negativo | View inclui `estado_saldo=PENDENTE_CONFERENCIA/INCONSISTENTE` e `saldo_cent=NULL`, sem mostrar saldo não confiável como real | Precisa tratar UI/relatórios de estados e prova de reconciliação |
| A08 | Crédito nativo em NF rascunho | Trigger de recebimento exige NF EMITIDA/APRESENTADA, empenho CONFIRMADO, licitação aberta e parcela ativa | Transições posteriores dos pais também precisam ser guardadas; regras de negócio Worker pendentes |
| A09 | `2026-02-31` aceitava formato inválido | 22 CHECKs de datas civis com mês, ano, dias e regra de bissexto; `2024-02-29` continua válido | Instantes ISO com timezone e calendários de vencimento também passam pelo Worker |
| A10 | `hash_pedido` mudava após operação concluída | Trigger congela ID/empresa/tipo/hash/ator e resultado de operação CONCLUIDA | Idempotência reentrante e integração externa ainda requerem backend |
| A11 | NF_VENDA_PDF vinculava compra | CHECK compatível `papel` + dono dos 12 papéis conhecidos; desconhecido legado somente INATIVO/PENDENTE | Tipos novos exigem alteração governada do catálogo |
| A12 | Reabertura deixava data antiga em licitações | Triggers de ciclo atualizam a projeção, zeram no reabrir e proíbem editar a projeção por fora | Job deve usar o último encerramento válido e checar 24 meses/pendências |

**Importante:** “corrigido” nesta tabela significa **invariante SQL ou sinalização corrigida no escopo dos testes**, não aplicativo pronto, segurança de API, nem auditoria independente concluída.

## Evidência e regressão

| Evidência | Resultado |
| --- | --- |
| `tests/test_modelo_sqlite_v1.py` | 8/8 ensaios estruturais |
| `tests/test_ddl_v1.py` | 61/61 testes físicos |
| `tests/test_ddl_v1_guardas.py` | 15/15 guardas e mapeamento físico dos 350 nomes |
| `tests/test_ddl_v1_regressoes_auditoria.py` | 17/17 testes: 12 defeitos, boletos avulsos positivos, recorrências e retenção R2 |
| Total SQLite local | **101/101** |
| Wrangler D1 `--local` | Migration aplicada; 39 tabelas do aplicativo, sem `--remote` |
| CI | [Execução 42311006484](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/42311006484), aprovada antes da atualização editorial |
| Auditado originalmente | PR #8 / [parecer adversarial](https://github.com/caiolunardi/Lunaris_Licita/blob/audit/ddl-v1-transversal-20261106/docs/auditorias/PARECER_TRANSVERSAL_DDL_V1_20261106.md) e 12 provas de falha na migration anterior |

**Interpretar os resultados corretamente:** os 12 testes da PR #8 passam quando **reproduzem defeitos da DDL antiga**. Os 17 da PR #9 passam quando **rejeitam as operações inválidas e permitem as legítimas**. Não combinar os testes como se todos devessem ser verdes no mesmo código.

## Pendências reais, não ocultas pela CI

1. **Revisão independente por outra IA/pessoa:** ainda não executada; comparar SHA original e remediado, verificar as 12 regressões, procurar novas falhas e emitir parecer rastreável. O autor do patch não é auditor independente do próprio patch.
2. **Transações de negócio Worker:** somatórios de quantidade empenhada/comprada/enviada/faturada, versão CAS, permissões por empresa, limites sob concorrência, evitar alterar NF/empenho com recebimentos ativos, cobrança de referências externas duplicadas e dados legados incompletos. Os **58 cenários funcionais** originais não foram executados integralmente.
3. **Arquivamento R2→Drive:** nenhum byte foi realmente copiado; implementar prova de hash/size/download, backup restaurável, bloqueio legal, 24 meses desde último fechamento e 30 dias de sobreposição. SQL é somente última linha de defesa.
4. **Política de preservação:** dados reais de Sheets e anexos no Drive ainda não foram inspecionados. A matriz 350/350 é do **código**, não garantia sobre linhas e arquivos existentes.
5. **Não modificar `main`/produção:** PR #6 modelo, PR #7 DDL, PR #8 auditoria e PR #9 remediação continuam **draft** até decisão de integração e gates.

**Veredito desta rodada:** `APTO_PARA_REAUDITORIA_INDEPENDENTE`, **não** `READY_PARA_D1_REMOTO`.
