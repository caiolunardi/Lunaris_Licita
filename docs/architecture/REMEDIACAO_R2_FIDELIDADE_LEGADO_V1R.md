# R2 — Fidelidade histórica de parcelas, boletos e créditos

**Rodada:** `LICITA-ROD-20261107-015` · **PR:** [#13](https://github.com/caiolunardi/Lunaris_Licita/pull/13), draft, empilhada sobre [PR #12](https://github.com/caiolunardi/Lunaris_Licita/pull/12). Base R1 `2c2548401c67574c539ee42164392fc3cc17e717`. **Status:** `IMPLEMENTADA_LOCALMENTE_COM_RESSALVAS`.

**Fonte do escopo:** [parecer adversarial externo da PR #9](https://github.com/caiolunardi/Lunaris_Licita/pull/11), achados **N01, N02 e N14**. O responsável autorizou a R2 após R1. **Proibidos:** D1 remoto (incluindo HML), migração de planilhas/Drive, deploy Worker, merge automático e exclusão de arquivos.

## Regra de preservação

**Fato histórico não é autorização para executar uma operação nova.** A migração precisa preservar registros e seus IDs, estados e vínculos observados, mesmo quando não seriam válidos como uma transação comercial nova. Estado do histórico desconhecido não deve ser convertido em `CONFIRMADA` nem crédito bancário regravado para fazê-lo passar. Evidências e discrepâncias são registros adicionais, imutáveis.

| ID | Antes | Correção física e contrato | Prova |
| --- | --- | --- | --- |
| **N01** | `UNIQUE(nota_fiscal_id,parcela)` rejeitava a linha histórica substituída quando outra parcela ativa reutilizava o número | Unicidade via índice **parcial** `uq_contas_receber_parcela_ativa` somente `cancelada=0`. Parcelas canceladas/substituídas permanecem separadas, com o mesmo número quando necessário. Reativação que duplicaria a ativa continua proibida. Parcela com eventos financeiros não pode ter sua base reescrita por atualização. | Testes N01 positivos/negativos em `tests/test_ddl_v1_r2_legado.py` |
| **N02** | Trigger exigia `compras.situacao='CONFIRMADA'` também de boleto antigo cancelado | **Exceção estreita:** compra existente em `CANCELADA` + boleto `FORNECEDOR` `LEGADO` com `cancelado=1` e `conferencia=PENDENTE/INCONSISTENTE`. Mantidas as FKs de `empresa_id`, compra existente e fornecedor correspondente. Título ativo, de origem NATIVO, referenciado a compra fantasma ou com fornecedor diferente continua rejeitado. `origem_dado` do título não pode ser alterada depois do INSERT. | Testes N02, inclusive tentativa de reativação e falsificação da origem |
| **N14** | Crédito legítimo LEGADO, importado após o encerramento comercial, era impedido de ser conferido; alterar o crédito violava `append-only`, e criar ESTORNO e novo crédito falsificava eventos bancários | **Nova tabela `recebimento_conferencias`** guarda atestados append-only, encadeados por revisão; a linha bancária `recebimentos` continua imutável. Todo evento LEGADO começa em `conferencia='PENDENTE'`; a alegação de origem pode ficar em `conferencia_legado_original`. Verificação `VALIDADO` confere documento financeiro/conta ativa/saldo, mas não exige reabrir a licitação já encerrada. `INCONSISTENTE` preserva discrepância sem saldo confiável. | Testes N14, inclusive revisão posterior e trilha auditável |

## Contrato da conferência aditiva N14

- A origem `recebimentos` **não muda**: identificador, valor recebido, retenção, data do banco, destinatário e estornos continuam os mesmos.
- Cada atestado novo tem `resultado`, `justificativa`, `evidencia_ref`, `conferido_por` e `conferido_em`. Este último usa o relógio SQLite; retrodatação é rejeitada. **O texto do responsável e a referência de evidência não comprovam por si a identidade ou a existência da evidência externa**.
- Revisões sucessivas são append-only: `revisao=1` sem antecessor; novas revisões exigem `substitui_conferencia_id` do atestado imediatamente anterior, com a mesma empresa e mesmo recebimento. Não existe UPDATE nem DELETE de decisão anterior. A última revisão determina o estado efetivo da `v_recebimentos_ativos`, e `v_contas_receber_saldos` distingue `PENDENTE_CONFERENCIA`, `INCONSISTENTE` e `CONFERIDO`.
- Cada decisão produz `eventos_auditoria`; não cria nova transação `RECEBIMENTO` nem `ESTORNO`. Revisar de VALIDADO para INCONSISTENTE altera só a **projeção**, não apaga a primeira conferência.
- Não há validação automática de extrato bancário no D1. O futuro Worker deve validar papel, escopo, fonte, operação idempotente, prova externa, e conferir créditos/autenticidade antes de registrar um atestado.
- A verificação conservadora usa **todos os recebimentos ativos** no teto da parcela, inclusive históricos pendentes. Se a origem exceder o bruto ou uma NF estiver em rascunho, não é possível marcar o evento `VALIDADO`; a linha histórica continua importável e pode ser atestada `INCONSISTENTE`.

## Limites explícitos da R2

1. **N15 ainda aberto:** pai `compras.situacao` pode sofrer alteração posterior sem validar os títulos filhos. Exige trigger simétrico em rodada posterior; R2 protege inserção/alteração de vínculo, **não todas as mutações de pai**.
2. **N10 parcial:** a origem de `titulos_pagar` está congelada, mas a regra global de imutabilidade de `origem_dado` nas outras entidades ainda será tratada em R4.
3. **Recibo histórico validado por atestado não substitui verificação bancária real** nem reauditoria de estado de NF/empenho. As regras do Worker e um inventário integral das planilhas são gates separados.
4. **Título cancelado legado em compra cancelada permanece em PENDENTE/INCONSISTENTE**; passar a VALIDADO exigirá um fluxo explícito de conferência com trilha autorizada antes da operação real. Não alterar temporariamente a compra para CONFIRMADA para contornar esse bloqueio.
5. **N03, N07–N13, N15–N19 e achados A parciais** permanecem em etapas seguintes. As 58 provas completas do domínio Worker, teste de concorrência e migração integral do legado real não foram executados.
6. A linha financeira original e os documentos no Drive antigo não foram consultados, editados, apagados ou migrados.

## Evidência local

- Migration bootstrap: `migrations/0001_ddl_v1.sql` — **40 tabelas, 48 índices explícitos, 53 triggers e 3 views**.
- `tests/test_ddl_v1_r2_legado.py`: **28** cenários positivos e adversariais.
- Outras cinco suítes da branch (8+61+15+17+21): **122** casos. Conjunto SQLite: **150 testes**.
- `npm run check`, integridade SQLite e aplicação Wrangler D1 **--local** fazem parte do pipeline CI.
- Execução de referência para SQL e testes: [GitHub Actions 42367324424](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/42367324424). Conferir o **último SHA** da PR para afirmar conclusão editorial/CI final.

### Gate

**Parecer desta rodada:** `R2_LOCAL_TESTADA_COM_RESSALVAS`, sujeito à CI final do checkpoint e à futura reauditoria independente do conjunto R1–R7. **Não aplicar no D1 remoto.** Próxima remediação: **R3** (invariantes de dados NATIVO e outras guardas de integridade).
