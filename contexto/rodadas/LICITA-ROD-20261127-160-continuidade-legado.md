# R159C — Continuidade operacional do legado e consolidação do plano R160–R166

- **ID:** `LICITA-ROD-20261127-160`
- **Observação de numeração:** registro sequencial 160 corresponde à "R159 complementar" (R159C) do mandato; a etapa de produto R160 (núcleo PNCP) é independente desta numeração de registro.
- **Sistema:** `licita`
- **Protocolo:** `context/v1`
- **Estado da rodada:** `ENCERRADA`
- **Detalhe operacional do estado:** `R159C_READY_FOR_INDEPENDENT_REVIEW`. Esta é a homologação técnica do próprio implementador, não uma auditoria independente. Nada foi publicado.
- **Branch:** `feat/r159c-continuidade-legado-20261127` (a partir de `main` `0c0c428`)

## Mandato

Mandato consolidado do gestor de 27/11/2026, com supervisão técnica do ChatGPT e execução do Claude. A prioridade máxima é dar continuidade operacional aos registros migrados: o legado não pode virar acervo apenas consultivo. Depois disso, consolidar o plano R160–R166 de busca e extensão e permitir que a R160 avance em paralelo. O mandato não autoriza deploy, merge na `main`, migration remota, mudança de DNS ou Access, envio real nem alteração de preferências de avisos.

## Gates

| Gate | Classificação | Evidência |
|---|---|---|
| A — Diagnóstico | PASS | Matriz no [relatório da continuidade do legado](../../docs/operations/R159C_CONTINUIDADE_LEGADO.md); produção consultada só com SELECT agregado |
| B — Financeiro | PASS | Pagamento de título migrado conferido em janela própria, com saldo, data de hoje e comprovante; desfazer só pagamento novo; revisão, cancelamento e observações. Suíte `r159c-continuidade-legado-d1` 9/9 |
| C — Recorrências (L5) | PASS | Conferência individual da regra: o mês final do legado vira revisão ENCERRAR; reajuste, geração de mês sem duplicar, encerramento e projeção coerente |
| D — Comercial (L4) | PASS | Conferência de órgão, fornecedor, licitação e item; edição com valores anteriores no diário; resultado e empenho. Suíte `r159c-comercial-legado-d1` 6/6 |
| E — Documentos | PASS | Em produção: 17 documentos com SHA-256 e verificados, sem duplicidade, órfão ou cruzamento entre empresas. O visualizador ganhou foco preso e retorno do foco |
| F — Notificações | PARTIAL | Coerência de quitar, desfazer e projetar testada; campo `integral` no resumo. O recebimento real é pendência externa: preferência pausada e sem destinatário em produção |
| G — Deploy | PASS | Manifesto de proveniência do build e trava G5c (guard 14/14); G5b mantido |
| H — Homologação | PASS | Docker sem rede: 365 unitários, **30/30** suítes de integração, UI 122 com typecheck e build, Context sem erro novo, dry-run local e recusa do deploy fora da `main` |

## Commits

`3b703aa` (financeiro e regras), `c777406` (comercial e visualizador), `d6e6a19` (proveniência e campo `integral`), `0b9b454` (correção no script de proveniência), mais o commit documental desta rodada.

## Contratos alterados

- `recordPayment` recusa título pago no legado.
- `undoPayment` só desfaz baixa NATIVO em título operável.
- `reviseTitle`, `cancelTitle` e `updateTitleObservation` aceitam LEGADO conferido. Revisão e cancelamento exigem que não haja pagamento histórico. Mês gerado de regra é revisável a partir da competência corrente.
- As revisões de recorrência e `materializeRecurrence` aceitam regra conferida.
- Novos: `reviewLegacyRecurrence` e `reviewLegacyRecord`.
- F2, F4, F5 e os ciclos e passos comerciais aceitam registro conferido.
- Os testes FIN08 (R7) e W4 foram ajustados ao novo contrato, sem perder a guarda de origem.
- Nenhuma migration nova.

## Pendências e autorizações

1. **Publicação protegida:** merge da branch na `main` e `prod-deploy.mjs` (dry-run e deploy) exigem autorização específica do gestor. A revisão independente do ChatGPT é recomendada antes.
2. **Operadora, depois da publicação:** conferir um a um os registros migrados (títulos, regras, órgãos, fornecedores, licitações e itens) e homologar em produção um pagamento real legítimo, nunca fictício.
3. **Avisos:** revisar a prévia, cadastrar destinatários, definir dias e horários, ativar e confirmar o recebimento humano.
4. **L7** (separar as chaves do Picker) e **L8** (smoke autenticado) continuam pendentes.

## Planejamento

O plano R160–R166 está consolidado no [plano de busca e extensão](../../docs/planejamento/R160_R166_PNCP_RADAR_EXTENSAO.md), com as quatro decisões ratificadas, a correção da contagem de tabelas, migrations separadas por maturidade, contrato documental, deduplicação e o que fica fora do escopo. A R162 só será publicada depois da R159C.

## Produção

Gestor autorizou a publicação ("Sim, pode fazer a migração", 27/11/2026). `main` = `e79e19b`; deploy protegido `20ecdccc` → `a2ab022b-c731-48a3-9f9e-c135edeff739` (G1–G12 com G5b e G5c APROVADO). Pós-deploy (leitura): diário de avisos 316, títulos 40, vínculos 17, domínio 302 para Access, /privacidade 200. Rollback: `wrangler rollback 20ecdccc-7c66-4bb2-b871-ea12b5c117c0 --name lunaris-licita` (não reverte banco; nenhuma migration nesta rodada). Revisão independente do ChatGPT ainda pendente; homologação humana pela operadora pendente.
