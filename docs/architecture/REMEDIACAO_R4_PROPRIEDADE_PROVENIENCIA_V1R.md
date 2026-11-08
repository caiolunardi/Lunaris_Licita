# R4 — Propriedade, proveniência e imutabilidade transversal (DDL V1-R)

- **Rodada:** `LICITA-ROD-20261107-017`.
- **PR:** [#16](https://github.com/caiolunardi/Lunaris_Licita/pull/16), **draft**, empilhada sobre [PR #15](https://github.com/caiolunardi/Lunaris_Licita/pull/15) (R3); depois PR #13 R2 e #12 R1.
- **Fonte:** reauditoria externa registrada na [PR #11](https://github.com/caiolunardi/Lunaris_Licita/pull/11), N07–N11 e contornos A04/A10.
- **Estado:** `R4_LOCAL_TESTADA_COM_RESSALVAS`. **NÃO APLICAR D1 REMOTO, inclusive HML.** CI verde prova apenas integridade local.
- **Base:** R3 SHA `839126d05f4c277a2bb3a4f38a5a745c37380023`.
- **Execução local técnica:** [GitHub Actions 42373660712](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/42373660712), sucesso de `npm run check`, 209 testes SQLite e Wrangler D1 `--local`, antes deste checkpoint documental.

## Diferenças materiais

| ID | Defeito reproduzido na reauditoria | Correção R4 | Limite explícito |
| --- | --- | --- | --- |
| N07 — propriedade de arquivos | `chave_r2` única só por empresa; mesmo objeto R2/Drive podia aparecer em empresas distintas | Índice UNIQUE **global** sobre `chave_r2`, inclusive cópia marcada EXCLUIDO; índice UNIQUE **global** para `drive_file_id` conhecido; R2 requer prefixo literal `empresa_id + '/'`, sufixo não vazio e ausência de `//`, `/../`, `/./` ou barra invertida; valida em INSERT/UPDATE de toda origem | O ID Drive é opaco e não recebe prefixo fictício; acesso, proprietário, bytes, hash e permissão real só são provados pelo Worker e integrações |
| N08 — reatribuição entre empresas | Registro sem FK filha preenchida podia mudar `empresa_id` | **38 triggers**, um por tabela que possui `empresa_id`, abortam qualquer atualização de escopo, inclusive título DIVERSO avulso, fornecedor solto e documento solto | Política de JWT/associação usuário–empresa ainda obrigatória em cada comando |
| N09 / A04 — título pago | Valor, vencimento e competência de título pago eram reescritos; `pago_legado_status=SIM` podia virar NAO e facilitar cancelamento | Qualquer QUITACAO histórica, **mesmo desfeita**, ou sinal LEGADO `SIM` congela campos econômicos, recorrência e vínculo; status/data/valor de pagamento importados e data de migração não podem ser reescritos após INSERT | Corrigir declaração histórica exige evento/atestado aditivo futuro, não UPDATE do fato; título nunca pago e observações continuam editáveis, conforme outras guardas |
| N10 — proveniência | NATIVO↔LEGADO podia mudar depois do INSERT em dezenas de tabelas | Os mesmos triggers transversais congelam `origem_dado` nas **35** tabelas que a possuem | **O SQLite não autentica quem informou LEGADO no INSERT.** Só um importador autorizado pelo Worker poderá gravar essa origem |
| N11 / A10 — perda de histórico | DELETE de fornecedor, compra, recorrência, título, parcela, operação e outros permitia apagar/recriar ID e hash | **21 novas guardas DELETE** em tabelas comerciais, financeiras, documentos, operações e mapeamentos de migração; preservadas guardas preexistentes de auditoria, encerramentos, recebimentos, conferências, revisões, baixas e localizações | Não proibir cancelamento lógico e outras transições legítimas; distinguir histórico imutável de dados operacionais editáveis |

### Compatibilidade com R1–R3

- Fornecedor avulso **sem compra** continua válido; se compra for informada, FKs de empresa e fornecedor permanecem obrigatórias.
- Conta `DIVERSO` avulsa ou recorrente pode existir sem PDF; competência materializada permanece única.
- Parcela cancelada/substituída e parcela ativa com o mesmo número podem coexistir; crédito histórico LEGADO pode ser atestado sem reescrever banco.
- Arquivos LEGADO pendentes continuam sob conferência; localização Drive LEGADO sem ID pode ser registrada **apenas PENDENTE/INCONSISTENTE/AUSENTE**, jamais VERIFICADO. Isso preserva o defeito de origem como pendência, não fabrica prova documental.
- Nenhum fato histórico é apagado para contornar a guarda; nenhum `origin` é mudado retroativamente para passar CHECK.

## Ajuste físico exigido pelo Wrangler

A primeira tentativa reuniu tudo em `0001_ddl_v1.sql` e executou os 201 testes Python então existentes com sucesso, porém o smoke Wrangler D1 local **falhou** com `SQLITE_TOOBIG: statement too long` na [CI 42372431240](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/42372431240).

A correção foi dividir a execução ordenada em **duas migrations**, ambas ainda não aplicadas a nenhum D1 remoto:

1. `migrations/0001_ddl_v1.sql` — tabelas, índices (incluindo as duas unicidades globais), triggers R1–R3 e views.
2. `migrations/0002_ddl_v1r_r4.sql` — guardas R4, incluindo proteção de namespace, empresa, origem, título e DELETE.

O `DdlBase` aplica 0001+0002 em SQLite local e o workflow faz dois `wrangler d1 execute ... --local --file ...` sequenciais no **mesmo banco descartável**. A validação final [42373660712](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/42373660712) passou. Para futuras implantações, a ordem e o registro de migrations devem ser preservados; **não executar somente a 0001 e declarar a R4 presente**. Nenhuma migration foi executada remotamente.

## Fechamento adicional de A10/N11: `INSERT OR REPLACE`

O SQLite pode substituir implicitamente uma linha em conflito `UNIQUE`/`PRIMARY KEY` sem executar o trigger `BEFORE DELETE` quando `PRAGMA recursive_triggers=OFF`, configuração que o contrato não pode presumir ter sido alterada em toda conexão.

A R4 adicionou **32 triggers `BEFORE INSERT`** e **21 triggers `BEFORE UPDATE`** às entidades protegidas contra DELETE. Eles rejeitam conflitos com identidade existente e com as chaves únicas ativas (incluindo competência recorrente, parcela não cancelada, identificadores de anexos, idempotência e chaves comerciais), impedindo `INSERT OR REPLACE` ou `UPDATE OR REPLACE` de eliminar silenciosamente um fato anterior. Duplicidades LEGADO intencionalmente permitidas pelos índices parciais continuam permitidas sob quarentena.

Oito novas regressões exercitam operação concluída, título pago, competência recorrente, parcela ativa, Drive, crédito bancário, fornecedor com chave natural e alteração de ID. Não depende de ligar `recursive_triggers` por pragma. A defesa não autentica clientes; o Worker ainda deve proibir políticas de atualização por substituição destrutiva.

## Cobertura e evidências

- **40 tabelas, 49 índices explícitos, 173 triggers, 3 views** depois da 0002.
- `tests/test_ddl_v1_r4_propriedade.py` — **33** testes de rejeição e fluxos legítimos, incluindo Drive duplicado entre duas empresas, chave R2 inválida, usuário potencialmente forjando `origem_dado` por UPDATE, exclusão de operação concluída, titulação paga e ajustes de título aberto.
- **209/209** testes SQLite: 176 anteriores (8+61+15+17+21+28+26) e 33 R4, além de testes Node/contexto e D1 local [run 42373660712](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/42373660712).
- Matriz 350/350 é **cobertura do esquema no código legado**, não reconciliação de dados ou anexos reais.
- O teste de CI é execução técnica do commit anterior ao fechamento documental. Conferir o run final do HEAD da PR separadamente.

## Riscos residuais e próximo gate

**Não declarar aprovado para D1 remoto**: SQL não autentica pessoa ou importador nem valida bytes. Continuam abertos W1–W7, somatórios e concorrência, CAS, integração R2/Drive, política de retenção 24 meses + 30 dias e **58 contratos funcionais** do Worker. Revogação efetiva da credencial OAuth anterior e `Workers Builds` devem ser verificados sem presumir êxito.

**R5** tratará views de situação/saldo, encerramentos/reaberturas, quitações e higiene de estados (N12/N13/N16–N19, A03/A12 parciais). R6 tratará extensão PNCP/Órbita; R7 integração Worker e concorrência. Depois, reauditoria independente sobre SHA consolidado antes de qualquer deliberação de D1 remoto. **Migração integral de dados e anexos reais continua fase final após o app pronto e homologado.**
