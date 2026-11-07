# Parecer de reauditoria — DDL V1-R (PR #9 @ 1554b5e)

Nov 6, 2026 · @Saga de Gêmeos, o brocador das 12 casas

## Veredito: reprovada para o D1 remoto

**Não é `DDL_APTA_NO_ESCOPO` nem `READY_PARA_D1_REMOTO`: não aplicar no D1 remoto nem no de homologação.** Os 12 cenários da PR #8 deixam de reproduzir como foram escritos, mas só 6 achados estão corrigidos de fato. Em 5, a mesma invariante cai por outro caminho; A06, bloqueante, reproduz trocando apenas `origem_dado` para `'LEGADO'`.

A regra 4 não é atendida: estados legítimos do legado são rejeitados (N01, N02) e cópias de anexo podem sumir sem as guardas do contrato (N04–N06). A CI do repositório está verde (101/101 testes SQLite), mas o check *Workers Builds* falhou neste SHA, e CI verde não prova as invariantes.

| Resultado | Quantidade |
| --- | --- |
| A01–A12 corrigidos | 6: A01, A02, A05, A07, A09, A11 |
| A01–A12 parcialmente corrigidos | 5: A03, A04, A08, A10, A12 |
| A01–A12 ainda presentes | 1: A06 |
| Novos achados na DDL | 19: 6 altos, 10 médios, 3 baixos |
| Obrigações do futuro Worker (não são defeitos da DDL) | 7 |
| Regras essenciais 1–5 | 1, 2 e 3 atendidas; 4 não atendida; 5 parcial |

## Escopo, método e evidências

Auditei a migration e os testes da PR #9 no SHA pedido, lendo primeiro só os artefatos do escopo. O brief, a remediação e o parecer da PR #8 vieram depois da análise própria.

| Item | Valor |
| --- | --- |
| Objeto | [PR #9](https://github.com/caiolunardi/Lunaris_Licita/pull/9), draft e aberta; head `1554b5e4ed9f4d0952123225618db40dd2ab769f`; base `feat/ddl-v1-validacao-local-20261106` em `81212c2` |
| Migration auditada | `migrations/0001_ddl_v1.sql`: 1.418 linhas, 89.083 bytes, sha256 `f2688001f3229704edd1c7ddc3c830fb0bdb8f3ccae4119ab194939be44f0869` |
| Commit de implementação citado no brief | `0808b8d`: migration e testes idênticos aos do `1554b5e` (diff vazio); os commits seguintes só mudaram documentação |
| Revisor | Claude Opus 5.5 (Anthropic), em sessão própria; não usei relato do autor como prova; os commits não identificam o agente que os escreveu, então a independência que posso afirmar é de sessão |
| Ordem cega | DDL, contrato V1-R, modelo relacional, Apps Script legado e testes; hipóteses gravadas em `00_analise_inicial_cega.md` antes de abrir o brief |
| Ambiente | Python 3.13.18 com SQLite 3.53.1; Node 22.23.4; wrangler 4.135.0 só com `--local` e telemetria desligada |
| Testes do repositório | 8 + 61 + 15 + 17 = **101/101** aprovados; `npm run check` aprovado (4 testes Node e verificação de contexto) |
| D1 local | Migration aplicada: 39 tabelas, 36 triggers, 47 índices, `PRAGMA foreign_key_check` vazio |
| Reproduções da PR #8 | `test_auditoria_transversal_v1.py` (em `cbc3189`): 12/12 reproduzem em `81212c2`. Em `1554b5e`, 10 param numa guarda e 1 falha na asserção de saldo; a de A03 segue passando porque sua asserção antiga virou o comportamento desejado |
| Provas próprias | 24 cenários em `provas_adversariais.py`, 58 casos em `provas_a01_a12.py`, verificações extras e do Worker; 9 cenários repetidos no D1 local, com o mesmo resultado |

Nada foi alterado no repositório, e não houve merge, comando remoto da Cloudflare nem dado real. Cada prova monta um banco novo em memória com `PRAGMA foreign_keys=ON` e um seed próprio, independente do seed dos testes.

## Regras essenciais 1–5

O banco atende as regras 1, 2 e 3; não atende a 4 e atende a 5 só em parte.

| Regra | Situação | Evidência |
| --- | --- | --- |
| 1. Boleto avulso sem compra ou licitação | Atendida | R1: aceitos FORNECEDOR com `fornecedor_id`, FORNECEDOR só com nome histórico, DIVERSO sem documento e LEGADO sem fornecedor; FORNECEDOR nativo sem identificação é rejeitado |
| 2. Compra vinculada existe e é do mesmo fornecedor | Atendida | R2: rejeitados compra inexistente, de outra empresa, de outro fornecedor, sem `fornecedor_id`, DIVERSO com compra e LEGADO com compra fantasma; trocar o fornecedor de compra com boleto também. Ressalvas: CONFIRMADA só é conferida no vínculo (N15) e bloqueia o legado (N02) |
| 3. Conta recorrente sem boleto e com anexos posteriores | Atendida | R3: aceitos competência sem boleto e sem valor, BOLETO anexado depois e COMPROVANTE após a quitação. O anexo da própria regra, como um contrato de aluguel, não tem dono tipado |
| 4. Dados e anexos históricos migráveis | **Não atendida** | Rejeitados: parcela substituída (N01), boleto em compra cancelada (N02) e crédito de venda já encerrada (N14). Cópias de anexo podem ser apagadas ou reapontadas (N04–N06) |
| 5. Integrações futuras do Órbita sem quebrar as regras | Parcial | FKs compostas com `empresa_id` e donos tipados ajudam. Guardas unilaterais (N15, A08) quebram com outro escritor; proveniência mutável (N10) e enums fechados em CHECK exigem recriar tabelas |

## Novos achados na DDL

São 19 defeitos corrigíveis no SQL, não no Worker; 6 são altos. "Origem" diz se o defeito já existia em `81212c2` ou veio da remediação. As linhas citadas são de `migrations/0001_ddl_v1.sql` em `1554b5e`.

| ID | Grav. | Achado e prova | Viola | Origem | Correção mínima |
| --- | --- | --- | --- | --- | --- |
| N01 | Alta | Parcela substituída do legado não migra: `UNIQUE(nota_fiscal_id, parcela)` (l. 524) rejeita a nova parcela nº 1 quando a nº 1 antiga está cancelada como "Parcela substituída". Rejeitado no SQLite e no D1 local (P01). | Regra 4; o legado preserva a substituída e só exige número único entre as parcelas enviadas (FluxoOperacional.gs:134–157, ValidacaoFluxo.gs:119, ESCOPO\_ETAPA\_2.md:24) | Pré-existente, vem do modelo §5 | Unicidade parcial só entre parcelas não canceladas |
| N02 | Alta | Boleto legado ligado a compra hoje CANCELADA não migra: `trg_titulo_compra_confirmada_inserir` (l. 1401) não isenta LEGADO nem título cancelado. O único contorno é fabricar uma CONFIRMADA transitória (P02, SQLite e D1 local). | Regra 4; contrato §1 "jamais ganha confirmação artificial"; o legado só impede cancelar compra com boleto não cancelado (ValidacaoFluxo.gs:38–39) | Introduzido pela PR #9 | Exigir CONFIRMADA só em vínculo NATIVO de título ativo; legado vai à conferência |
| N03 | Alta | `conferencia` nasce PENDENTE também no NATIVO, e 4 CHECKs (l. 153, 303, 328, 440) e 7 UNIQUE parciais (l. 1008–1014) só valem para VALIDADO. Aceitos: NF nativa com chave de acesso repetida, empenho duplicado, item GANHO zerado, ENTREGUE sem data e DIVERSO sem beneficiário (P04; a NF duplicada também no D1 local). | Modelo §1; legado ValidacaoFluxo.gs:29–36, 56 e 68 | Pré-existente | Isentar só `origem_dado='LEGADO' AND conferencia<>'VALIDADO'`, padrão já usado no CHECK de FORNECEDOR |
| N04 | Alta | A janela de 30 dias usa `NEW.verificado_em`, vindo do cliente (l. 1353). Com `verificado_em=2000-01-01`, a transferência vai a SOBREPOSICAO e ARQUIVADO e a cópia R2 a EXCLUIDO no mesmo segundo (P05; no D1 local às 02:39 UTC de 07/11/2026). O teste A06 do repositório só passa porque usa datas de 2024. | Contrato §3 "não confiar num timestamp injetado"; modelo §6 | Introduzido pela PR #9 | Trigger grava o início da sobreposição com o relógio do banco e conta os 30 dias a partir dele |
| N05 | Alta | Cópias de anexo sem proteção: `documento_localizacoes` (l. 695) e `documento_bloqueios` (l. 750) não têm guarda de identidade nem de DELETE. Aceitos: apagar a única cópia de versão VERIFICADA com bloqueio legal ativo (D1 local: 0 cópias, 1 bloqueio); reapontar `chave_r2` e hash; R2 virar URL\_EXTERNA e depois EXCLUIDO sem arquivamento; cópia Drive final EXCLUIDA; DELETE do bloqueio (P07). | Regra 4; contrato §3 e §6; modelo §6 "bloqueio impede apagar cópia" | Pré-existente; a guarda da PR #9 ficou incompleta | Negar DELETE; identidade imutável após VERIFICADO; EXCLUIDO de qualquer provedor exige outra cópia verificada e nenhum bloqueio; bloqueio só ganha `liberado_*` |
| N06 | Alta | As guardas de INSERT só olham NATIVO (l. 1213 e 1332). Versão LEGADO nasce VERIFICADA sem sha256, tamanho ou cópia; transferência LEGADO nasce ARQUIVADA com destino Drive PENDENTE, o cenário original de A06, e a cópia R2 vai a EXCLUIDO em seguida (P06). | Contrato §3 | Introduzido pela PR #9 | Mesmas guardas para qualquer origem; LEGADO entra PENDENTE |
| N07 | Média | `uq_chave_r2_privada` é por empresa (l. 1049) e não há CHECK de prefixo: a mesma chave R2 e o mesmo `drive_file_id` existem nas empresas A e B (P08, D1 local). Download ou exclusão por chave atravessa empresas. | Modelo §6 "chave opaca + empresa + versão" | Pré-existente | `chave_r2` única no banco e prefixada pela empresa, conferida com `substr` (não `LIKE`: o D1 limita padrões a 50 bytes); idem `drive_file_id` |
| N08 | Média | `empresa_id` é mutável quando nenhuma FK composta está preenchida: boleto avulso DIVERSO e fornecedor sem filhos passam de A para B por UPDATE (P23, D1 local). | Isolamento entre empresas; modelo §1 | Pré-existente | Trigger que aborta UPDATE de `empresa_id` em todas as tabelas |
| N09 | Média | Título quitado tem a base reescrita: valor nominal, vencimento e competência. A competência paga muda e a original recebe nova cobrança. A04 cai em 2 passos: `pago_legado_status` SIM→NAO e depois cancelar (P09, D1 local). | Contrato §1 (competência única para sempre; histórico preservado); legado `basePagamento_` e Recorrencias.gs:161 | Pré-existente | Trigger como `trg_conta_com_credito_protegida` para título com quitação ativa ou legado SIM; congelar os campos de pagamento legado |
| N10 | Média | `origem_dado` é mutável em 33 das 35 tabelas que o têm. NATIVO→LEGADO tira a identificação obrigatória de um boleto FORNECEDOR; LEGADO→NATIVO faz um pago legado aparecer ABERTO. | Contrato §1 (proveniência); regra 5 | Pré-existente | Congelar `origem_dado` após o INSERT |
| N11 | Média | DELETE físico é aceito em título (inclusive LEGADO pago), parcela sem recebimento, recorrência, compra, fornecedor e operação. A competência apagada renasce com outro ID, e A10 cai com DELETE e novo INSERT do mesmo ID com outro hash (P10). | Modelo §1 "não apagar fisicamente"; contrato §1 e §2 | Pré-existente | Negar DELETE nas tabelas financeiras e comerciais e em `operacoes` |
| N12 | Média | `v_titulos_situacao` (l. 1112) não sinaliza legado: DESCONHECIDO e INCONSISTENTE saem ABERTO; legado SIM com quitação administrativa desfeita sai ABERTO; quitação LEGADO pendente sai PAGO (P12). O legado lembrava todo título não pago (Notificacoes.gs:152–153). | Contrato §1 e §2 (flag; nunca confirmação artificial) | Pré-existente | Estados PAGO\_LEGADO e PENDENTE\_CONFERENCIA; expor origem e conferência |
| N13 | Média | `v_contas_receber_saldos` (l. 1092) ignora `cancelada`: a parcela cancelada sai CONFERIDO com saldo integral (10.000 centavos no teste), e a coluna nem é exposta (P22, D1 local). | Modelo §8 "nunca mostrar falso saldo"; legado Financeiro.gs:386–394 | Pré-existente; sobreviveu ao A07 | Estado CANCELADA com saldo NULL; expor `cancelada` |
| N14 | Média | Evento legado append-only nunca vira VALIDADO no lugar; o único caminho é um ESTORNO que não ocorreu na conta bancária, mais um novo ID. Crédito histórico LEGADO VALIDADO é rejeitado se o encerramento já foi importado (P13). | Regra 4; contrato §1 e §2 | Append-only pré-existente; o bloqueio de ordem veio com A08 | Transição única PENDENTE→VALIDADO ou INCONSISTENTE, auditada como em `documento_versoes`; isentar crédito legado conferido da venda aberta |
| N15 | Média | A guarda de compra CONFIRMADA é unilateral: a compra de um boleto ativo volta a RASCUNHO ou é cancelada (P03). Outro escritor, como uma integração do Órbita, quebra a regra sem tocar no título. | Comentário da l. 1399; legado ValidacaoFluxo.gs:18 e 38–39; regra 5 | Lacuna pré-existente; guarda nova parcial | Trigger em `compras` para NATIVO com título ativo |
| N16 | Média | Um novo ciclo de encerramento pode ter data anterior à reabertura: com reabertura em 2026-10, um ciclo de 2023-01 é aceito e a projeção volta a 2023, já elegível pelos 24 meses. Instante sem formato também passa ("ontem à tarde"). | Contrato §3 "data de ciclo passado jamais autoriza arquivar processo reaberto" | Introduzido com A12 | Exigir instante ISO posterior à última reabertura, ou o relógio do banco |
| N17 | Baixa | `trg_baixa_uma_ativa` (l. 1140) só vale para NATIVO: duas quitações LEGADO ativas no mesmo título, ou LEGADO depois de NATIVA, são aceitas (P11). DESFAZIMENTO é aceito sem motivo. | Contrato §1 "não pode ter duas quitações ativas" | Pré-existente | Aplicar a qualquer origem; duplicata legada vai à quarentena |
| N18 | Baixa | Higiene de estados: FORNECEDOR aceita beneficiário e categoria; título e parcela cancelam sem motivo; título descancelado sem rastro volta a ser quitável; ciclo histórico aceita `motivo_reabertura` vazio. | Legado Boletos.gs:21; contrato §1 | Pré-existente | CHECKs simples de motivo e de classificação |
| N19 | Baixa | Verificação documental: o evento automático grava `ator_id` NULL; VERIFICADO é terminal e não marca AUSENTE quando a cópia some; versão nativa sem sha256 nunca poderá ser verificada. | Contrato §3 (trilha de auditoria) | Introduzido com A03 | Exigir operação com ator; permitir VERIFICADO→AUSENTE ou INCONSISTENTE |

## Os 12 achados da PR #8

Seis estão corrigidos, cinco parcialmente e um continua presente. Corrigido (`CONFIRMADO_CORRIGIDO`): a reprodução original falha e não achei outro caminho para a mesma invariante. Parcial (`CORRIGIDO_PARCIAL`): a reprodução falha, mas a invariante cai por outro caminho. Ainda presente (`AINDA_FALHA`): o cenário original reproduz com variação trivial.

| ID | Achado original | Situação | Evidência em `1554b5e` |
| --- | --- | --- | --- |
| A01 | FK composta contornável por `fornecedor_id` NULL | Corrigido | Reprodução original rejeitada, e também com LEGADO, com UPDATE posterior (fornecedor NULL, compra inexistente) e com tipo DIVERSO; avulso segue válido. Efeitos colaterais da correção: N02 e N15 |
| A02 | Cotação aponta item de outra licitação | Corrigido | FK composta e CHECK do par; NULL parcial, UPDATE da cotação (append-only) e mover o item rejeitados |
| A03 | Versão documental presa em PENDENTE | Parcial | PENDENTE→VERIFICADO funciona com cópia conferida e evento de auditoria. Mas versão LEGADO nasce VERIFICADA sem cópia (N06), a cópia pode ser apagada depois (N05) e o evento não tem ator (N19) |
| A04 | Título pago pode ser cancelado | Parcial | Rejeitado em 1 passo; aceito em 2 passos (status legado SIM→NAO, depois cancelar). DELETE do legado pago e LEGADO→NATIVO também apagam o fato (N09, N10, N11) |
| A05 | Título cancelado aceita quitação | Corrigido | NATIVO e LEGADO rejeitados. Observação: descancelar sem motivo e depois quitar é aceito (N18) |
| A06 | ARQUIVADO com destino não verificado | **Ainda presente** | NATIVO rejeitado, mas o mesmo INSERT com `origem_dado='LEGADO'` é aceito e o destino segue PENDENTE (N06). Os 30 dias são contornáveis (N04), e a cópia R2 é apagável sem transferência (N05) |
| A07 | Legado pendente gera saldo negativo | Corrigido | A view devolve PENDENTE\_CONFERENCIA e saldo NULL; LEGADO VALIDADO acima do bruto é rejeitado. Lacuna vizinha: parcela cancelada (N13) |
| A08 | Crédito nativo em NF rascunho | Parcial | A inserção é barrada. Depois do crédito, a NF volta a RASCUNHO e empenho e licitação são cancelados sem guarda, limite que o próprio autor reconhece (W2) |
| A09 | Data impossível aceita só por formato | Corrigido | 22 CHECKs de data civil. Rejeitados 2026-02-31, 2100-02-29, 2026-04-31, mês 00, ano 0000, formato curto e espaço final; aceitos 2000-02-29 e 2024-02-29. Instantes seguem livres (N16) |
| A10 | Hash de operação concluída reescrito | Parcial | UPDATE rejeitado; DELETE e novo INSERT do mesmo ID com outro hash são aceitos (N11) |
| A11 | Papel documental incompatível com o dono | Corrigido | 12 papéis mapeados; NF\_VENDA\_PDF em compra, BOLETO em baixa e papel em minúsculas rejeitados; papel desconhecido só entra como LEGADO inativo e não ativa |
| A12 | Reabertura mantém data antiga | Parcial | Reabrir zera a projeção e o novo ciclo a atualiza; mas um ciclo com data anterior à reabertura é aceito e reinstala 2023-01-01 (N16) |

## O que depende do futuro Worker

Estas 7 regras o contrato atribui ao Worker; não as conto como defeitos da DDL, mas o banco hoje as aceita violadas. W1–W3 também cabem como trigger, se quiserem defesa em profundidade.

| ID | Obrigação do Worker | O que o banco aceita hoje | Base |
| --- | --- | --- | --- |
| W1 | Referência externa única por conta de destino entre créditos ativos, com escrita condicional no mesmo batch | Dois créditos `TED-123` na mesma conta (P14); leitura e escrita intercaladas gravam duas linhas `PIX-9` (P27) | Modelo §5; legado `registrarRecebimento` |
| W2 | Impedir cancelar ou rebaixar NF, empenho e licitação com crédito, e cancelar as parcelas da NF cancelada | NF→RASCUNHO, empenho→CANCELADO e licitação→CANCELADA depois do crédito (P15, A08) | Legado ValidacaoFluxo.gs:126; limite de A08 declarado pelo autor |
| W3 | Calendário da recorrência: janela início–fim, vencimento conforme o dia, encerrar só competências futuras abertas | Competência antes do início, vencimento fora do dia, fim antes do início e primeiro vencimento fora do dia (P17) | Contrato §1 e §4; legado Recorrencias.gs:27–28 e 87 |
| W4 | CAS por `versao` em toda escrita | UPDATE sem `versao+1` (P21) | Contrato §4 |
| W5 | Estados e somatórios entre documentos | Item PERDIDO empenhado, empenho acima da quantidade ganha, compra CONFIRMADA em empenho RASCUNHO, NF EMITIDA em empenho CANCELADO, parcelas acima do valor da NF | Modelo §3; contrato §4 |
| W6 | Identidade e autorização: Access/JWT, papel e vínculo usuário–empresa; nunca aceitar do cliente `empresa_id`, `chave_r2` ou instantes | `operacoes.ator_id` só referencia `usuarios`, sem a empresa | Contrato §4 |
| W7 | Bytes reais: hash e tamanho no R2 e no Drive, vínculo ativo só após o hash, backup restaurável, política de 24 meses + 30 dias | Não verificável em SQL | Contrato §3 e §4 |

Concorrência: guardas em trigger e UNIQUE resistem à intercalação. Em P27, a segunda quitação ficou bloqueada durante a transação aberta e foi rejeitada após o commit. O que ficar só no Worker precisa de `INSERT … WHERE NOT EXISTS` dentro da mesma instrução ou batch, nunca de um SELECT separado.

## Riscos residuais e limites da prova

O maior risco residual é de extensibilidade: hoje, integrar o Órbita exigiria recriar tabelas. Os demais limites vêm do que um banco local consegue provar.

**Extensibilidade (regra 5).** `origem_dado` está fechado em CHECK em 35 tabelas, assim como os 12 papéis documentais, e não há coluna de sistema de origem nem de ID externo. Como o SQLite não altera CHECK, uma origem ORBITA exigiria recriar tabelas referenciadas com FKs ativas no D1. Com o banco ainda vazio, isso custa uma edição da 0001.

Além disso, os donos `licitacao_item_id` e `cotacao_id` não aceitam nenhum papel ativo, e a recorrência não tem dono documental.

**O que o SQL não prova:**

- bytes reais no R2 e no Drive; o banco só registra o atestado de quem verificou;
- identidade, papel e autorização por registro;
- concorrência entre invocações do Worker fora de uma única instrução ou batch;
- dados reais: a matriz 350/350 cobre nomes do código, não linhas e arquivos existentes;
- produção: o D1 local do wrangler não é o D1 de produção.

**Operacional:**

- O job `check` da CI passou ([execução 42311490209](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/42311490209)). O check `Workers Builds: lunaris-licita` falhou neste SHA; os detalhes ficam no painel da Cloudflare, que não consultei. O bot da Cloudflare registrou "Build: Failed" nas PRs #8 e #9.
- Limites do D1: a maior instrução tem 4.162 bytes (`CREATE TABLE empenhos`), contra 100 KB; o maior padrão GLOB tem 42 bytes, contra 50; nenhuma tabela passa de 100 colunas ([limites do D1](https://developers.cloudflare.com/d1/platform/limits/), atualizados em 30/10/2026).
- A 0001 foi reescrita antes de qualquer aplicação remota. Reaplicá-la falha, como o teste exige; reescrevê-la de novo só é seguro enquanto nenhum D1 tiver esse schema.
- Este parecer não foi gravado em `docs/auditorias/`, porque o pedido proibiu alterar o repositório: `REGISTRO_PENDENTE`, nos termos do `AGENTS.md`.

## Ordem recomendada antes da próxima rodada

Comece por A06 e pelos anexos, depois destrave o legado; nada aqui foi alterado no repositório.

1. Fechar A06 e a perda de anexos: N06, N04 e N05.
2. Destravar o legado: N01, N02 e N14.
3. Fazer CHECK e UNIQUE valerem para dado nativo: N03.
4. Imutabilidade e isolamento: N08, N10, N11, N09 e N07.
5. Views e ciclos: N12, N13, N16 e N15.
6. Achados baixos: N17, N18 e N19.
7. Para cada item, um teste que rejeita o inválido e outro que aceita o legítimo. Reescrever `test_A06_ciclo_r2_drive_verificado_com_30_dias`, que passa por usar datas de 2024, e `test_invoice_parcela_unique`, que exige a unicidade incondicional de N01.
8. Nova reauditoria independente sobre o novo SHA; só depois decidir sobre o D1 de homologação.

## Anexo: comandos e reprodução

As provas, os cenários D1 e as saídas estão no pacote `reauditoria_ddl_v1r_provas_1554b5e.zip`, entregue com este parecer; o README dele traz os comandos completos. No D1 local, `p01` e `p02` devem terminar em erro (legado legítimo rejeitado) e os demais em sucesso (operação indevida aceita).

```bash
git checkout 1554b5e4ed9f4d0952123225618db40dd2ab769f
sha256sum migrations/0001_ddl_v1.sql
for p in test_modelo_sqlite_v1.py test_ddl_v1.py test_ddl_v1_guardas.py test_ddl_v1_regressoes_auditoria.py; do
  python3 -m unittest discover -s tests -p "$p"; done
npm run check
python3 -I provas_adversariais.py migrations/0001_ddl_v1.sql resultado.json
python3 -I provas_a01_a12.py migrations/0001_ddl_v1.sql
export WRANGLER_SEND_METRICS=false; D=$(mktemp -d)
npx wrangler d1 execute DB --config tests/wrangler-d1-local.jsonc --local --persist-to "$D" --file migrations/0001_ddl_v1.sql
npx wrangler d1 execute DB --config tests/wrangler-d1-local.jsonc --local --persist-to "$D" --file d1/p05.sql --json
```

**Fontes**

- [PR #9](https://github.com/caiolunardi/Lunaris_Licita/pull/9) e [PR #8](https://github.com/caiolunardi/Lunaris_Licita/pull/8); parecer anterior em `docs/auditorias/PARECER_TRANSVERSAL_DDL_V1_20261106.md`, branch `audit/ddl-v1-transversal-20261106`
- [CI do SHA auditado](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/42311490209)
- [Limites do Cloudflare D1](https://developers.cloudflare.com/d1/platform/limits/)