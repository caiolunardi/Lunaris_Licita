# R3 — Integridade de registros NATIVO e proteção de estados dos pais

- **Rodada:** `LICITA-ROD-20261107-016`
- **PR:** [#15](https://github.com/caiolunardi/Lunaris_Licita/pull/15) (draft, base da PR #13 R2, que se baseia na PR #12 R1).
- **Status:** `IMPLEMENTADA_E_TESTADA_LOCALMENTE_COM_RESSALVAS`, **NÃO LIBERADA PARA D1 REMOTO**.
- **Fonte dos achados:** [parecer adversarial externo PR #11](https://github.com/caiolunardi/Lunaris_Licita/pull/11), **N03 (alto)**, **N15 (médio)** e **A08 parcialmente resolvido** (obrigação W2).
- **Evidência:** [GitHub Actions 42369882876](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/42369882876) validou SQL, testes e Wrangler **somente local**, no commit de implementação `d33d23125e87fe5db9e3ee6196fdb6788620b9a0`.
- **Ambiente de produção, D1 `lunaris-licita-hml`, R2, Drive e Apps Script:** nenhuma alteração.

## O que foi corrigido

| ID | Violação demonstrada pela reauditoria | Guarda R3 na migration `0001_ddl_v1.sql` | Contrato/limite |
| --- | --- | --- | --- |
| **N03 — CHECK** | Um registro NATIVO com `conferencia=PENDENTE` podia marcar item como GANHO com quantidade/preço zero, envio ENTREGUE sem data, recusa sem motivo e conta DIVERSO sem identificação | Os **quatro CHECKs** passam a exigir os campos para qualquer `NATIVO`, mesmo PENDENTE. `coalesce` impede `NULL` de passar por CHECK de item GANHO; beneficiário e categoria vazios/brancos não são válidos em DIVERSO | Apenas `LEGADO` PENDENTE/INCONSISTENTE pode manter valores incompletos na quarentena. Passar LEGADO a VALIDADO exige sanar a falha; boleto PDF continua opcional |
| **N03 — UNIQUE** | Nome de órgão/fornecedor, número de licitação/item/empenho, chave e número de NF podiam se duplicar em NATIVO PENDENTE | **Sete índices parciais** agora incluem `origem_dado='NATIVO' OR conferencia='VALIDADO'`, mantendo a exigência de chave natural conhecida | Sem número/chave normalizado, o índice não inventa identidade: normalização e busca de duplicatas dependem do Worker. LEGADO pendente permanece importável e precisa reconciliar antes da validação |
| **N15** | Compra CONFIRMADA podia retornar a RASCUNHO/CANCELADA mesmo com título NATIVO ativo vinculado | Trigger `trg_compra_com_titulo_nativo_ativo_mantem_confirmada` bloqueia alteração para qualquer estado diferente de CONFIRMADA quando existe título NATIVO `cancelado=0` referenciado | Não bloqueia boleto LEGADO cancelado em compra CANCELADA (R2). Cancelamento legítimo do título NATIVO antes de cancelar compra continua possível, sujeito aos demais controles de quitação |
| **A08/W2 — parcial** | NF recebida podia retornar a RASCUNHO, empenho ser cancelado e licitação ser marcada CANCELADA depois de um crédito NATIVO | Triggers nas três tabelas impedem rebaixamento/cancelamento ou troca de vínculo de pai relevante quando há RECEBIMENTO NATIVO já registrado. NF EMITIDA→APRESENTADA é permitida, e **encerramento normal** de licitação também | Estado financeiro LEGADO pendente continua importável sem ser falsificado; limites globais, estornos e transições do domínio completo ainda dependem do Worker |

**Princípio:** `conferencia=PENDENTE` é necessidade de conferência humana, **não** autorização para criar novo dado incompleto ou duplicado. Para `LEGADO`, o PENDENTE é uma quarentena que protege sua importação integral.

## Evidência reprodutível

- [`tests/test_ddl_v1_r3_integridade.py`](../../tests/test_ddl_v1_r3_integridade.py): **26** ensaios positivos/negativos.
- Suítes anteriores continuam: 8 do modelo, 61 da DDL, 15 das guardas, 17 da auditoria, 21 da R1, 28 da R2. **Total: 176/176 testes SQLite aprovados.**
- [CI 42369882876](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/42369882876): `npm run check`, todas as suítes SQLite e aplicação `wrangler d1 execute ... --local`, sem `--remote`.
- Esquema: **40 tabelas, 48 índices explícitos, 57 triggers, 3 views**; migration `0001` ainda não aplicada remotamente. A alteração da mesma migration bootstrap só é lícita antes do primeiro D1 remoto; depois, versões futuras usarão migrações incrementais.

## Riscos residuais e fronteiras

1. **Origem LEGADO não é autenticação.** Uma API mal implementada poderia enviar `origem_dado='LEGADO'` para contornar CHECK. **Worker deve exigir permissão de migração, contexto de operação e proveniência segura; importação real só após homologação.** R4 tratará imutabilidade de origem e empresa de maneira transversal.
2. **N03 só verifica chaves normalizadas presentes.** Não cria algoritmo de normalização e não substitui a rejeição determinística de duplicidade na camada de serviços.
3. **A08 / W2 não está resolvida integralmente.** Foram vedadas regressões diretas de estados parentais quando existe crédito NATIVO. Falta validar o restante das transições, outros tipos de dependência, concorrência, estoques/somatórios e permissões por empresa. W5 (somatórios e estados entre documentos) **continua inteiramente fora** da R3.
4. **N15 tratado no cenário auditado**, mas outros vínculos comerciais e eventos financeiros requerem verificações próprias nas rodadas R4–R7.
5. **R1 e R2 preservadas**: boleto avulso sem compra, conta recorrente sem PDF, parcela substituída, boleto LEGADO cancelado vinculado a compra cancelada, recebimento histórico encerrado com atestados separados e arquivo sob retenção.
6. **R4–R7, os 58 contratos funcionais, testes de concorrência, validação real de arquivos R2/Drive e reauditoria independente do novo SHA** estão pendentes. CI verde é prova de *regressão local*, não autorização de release.

**Veredito:** `R3_TESTADA_LOCALMENTE_COM_RESSALVAS`; manter PR #15 draft, `main` e D1 remoto intactos. A próxima rodada planejada é R4 (propriedade, escopo/imutabilidade e proveniência).
