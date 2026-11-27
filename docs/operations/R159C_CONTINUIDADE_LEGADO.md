# R159C — Continuidade operacional do legado (relatório técnico)

- **Data:** 27/11/2026 · **Executor:** Claude Code · **Revisão independente:** ChatGPT (pendente)
- **Branch:** `feat/r159c-continuidade-legado-20261127` · **SHA inicial:** `0c0c428` (`main` = `origin/main`)
- **Produção no início:** Worker `lunaris-licita` versão `20ecdccc-7c66-4bb2-b871-ea12b5c117c0` (código `f6de66c`). **Nada foi publicado nesta rodada.**
- **Princípio aplicado:** `LEGADO` é procedência, não imutabilidade. A origem nunca muda; o que libera a operação é a **conferência individual** (PENDENTE → VALIDADO), com motivo, ator, diário (`operacoes`) e evento de auditoria. Pendente e inconsistente continuam protegidos. Nenhuma trigger ou constraint foi removida, e nenhuma condição `origem_dado='NATIVO'` foi trocada por algo permissivo: cada uma virou `(origem_dado='NATIVO' OR conferencia='VALIDADO')` só depois de avaliar o contrato do comando.

## 1. Inventário de produção (somente SELECT agregado, 27/11)

| Registro migrado | Situação |
|---|---|
| Títulos a pagar | 27 em aberto no legado (4 avulsos e 23 de regras mensais), 1 já conferido em aberto (o caso relatado) e 11 pagos no legado; 11 baixas legadas |
| Regras mensais | 2, `LEGADO_PENDENTE`, `ultima_competencia` nula, com 12 e 13 meses já pré-gerados (até 2027-10) |
| Órgãos / fornecedores | 3 + 3 pendentes (2 + 1 nativos) |
| Licitações / itens | 3 licitações e 3 itens pendentes |
| Empenhos / compras / contas a receber | Só nativos |
| Documentos | 17, todos com SHA-256 e `VERIFICADO`; 15 boletos e 1 comprovante ligados a títulos e 1 proposta ligada a licitação; sem duplicidade, órfão ou cruzamento entre empresas |
| Avisos por e-mail | Preferência pausada, sem destinatário ativo; diário histórico com 315 ENVIADO e 1 INCERTO (último envio do legado em 19/11) |

## 2. Matriz de diagnóstico e correção

| Operação | Interface | Endpoint | Serviço | Antes (LEGADO conferido) | Depois |
|---|---|---|---|---|---|
| Registrar pagamento | `FinancePage` | `POST /finance/titles/:id/payments` | `recordPayment` | Permitido no servidor, mas o formulário aparecia no fim da página, sem foco, com data no dia 15 | **Permitido**, em janela própria com beneficiário, identificação, nominal, saldo, valor pago, data de hoje (São Paulo) e comprovante opcional; título pago no legado é recusado no servidor |
| Comprovante no pagamento | `FinancePage` → `uploadFinanceEvidence` | `POST /finance-evidence/baixa/:id` | F7/F8 | Só pela ficha, depois | **Permitido** no mesmo fluxo; se falhar, o pagamento continua registrado e o envio é retomado pela ficha (sem repetir nem desfazer a baixa) |
| Desfazer pagamento | `FinancePage` | `POST .../payments/:baixa/undo` | `undoPayment` | Tela exigia título NATIVO; servidor aceitava desfazer **inclusive baixa legada** | **Permitido só para baixa registrada no app** (evento NATIVO), também em título migrado conferido; baixa histórica migrada é recusada (`undo_not_allowed`) |
| Revisar valor/vencimento | `FinancePage` | `POST .../revise` | `reviseTitle` | Bloqueado (`NATIVO`) | **Permitido** para migrado conferido sem pagamento histórico (parcial ou total); valores anteriores no diário; mês já gerado de regra revisável da competência corrente em diante (o legado pré-gerava 12 meses); competência passada recusada |
| Cancelar | `FinancePage` | `POST .../cancel` | `cancelTitle` | Bloqueado | **Permitido** para migrado conferido sem pagamento histórico; com quitação continua recusado (trigger) |
| Observações | `FinancePage` | `POST .../notes` | `updateTitleObservation` | Bloqueado | **Permitido** para migrado conferido |
| Conferir título | `FinancePage` | `POST .../confirm-legacy` | `reviewLegacyTitle` | Já existia (R158/R159) | Preservado |
| Conferir regra mensal (L5) | `FinancePage` (Recorrências) | `POST /finance/recurrences/:id/confirm-legacy` | `reviewLegacyRecurrence` (novo) | Inexistente | **Novo**: `LEGADO_PENDENTE` → `ATIVA`/`VALIDADO`; mês final do legado vira revisão `ENCERRAR` auditada; `ultima_competencia` passa a ser a maior competência já gerada; nenhum título criado ou alterado; títulos depois do mês final declarado bloqueiam com motivo |
| Reajuste, gerar mês, último mês | `FinancePage` | `revise-value`, `materialize`, `end-after` | `recurrence-revisions`, `recurrence` | Bloqueado | **Permitido** para regra conferida, com as mesmas guardas (sem duplicar competência, sem tocar mês pago ou cancelado) |
| Conferir órgão/fornecedor (L4) | `CatalogPage` | `POST /orgaos|fornecedores/:id/confirm-legacy` | `reviewLegacyRecord` (novo) | Inexistente | **Novo**; duplicidade com cadastro ativo recusada (nunca consolida) |
| Editar/desativar cadastro | `CatalogPage` | `PATCH /orgaos|fornecedores/:id` | F2 `writeRecord` | Bloqueado | **Permitido** para conferido; valores anteriores do registro migrado vão ao diário |
| Conferir licitação e item | `TenderPage` | `POST /licitacoes/:id/confirm-legacy`, `.../items/:item/confirm-legacy` | `reviewLegacyRecord` | Inexistente | **Novo**; ordem órgão → licitação → item; conferir a licitação não confere os itens; resultado histórico incompleto é recusado |
| Editar licitação, situação e decisão | `TenderPage` | `PATCH /licitacoes/:id` | F4 `editTender` | Bloqueado | **Permitido** para conferida; número, ano e órgão continuam imutáveis |
| Item: editar, precificar, resultado | `TenderPage` | `PATCH .../items/:id`, `.../pricing`, `.../award` | F4 / `decideAwardItem` | Bloqueado | **Permitido** para item e licitação conferidos; item com empenho continua protegido (trigger Q07) |
| Encerrar/reabrir ciclo, vincular documento | `TenderPage` | `cycle/*`, `documents` | `commercial-cycles`, F4 | Bloqueado | **Permitido** para licitação conferida |
| Empenho a partir de licitação migrada | `CommercialPage` | `POST /commercial/commitments` | `createCommitment` | Bloqueado (pai `NATIVO`) | **Permitido** com licitação e itens conferidos; item pendente recusado; quantidade e valor ganhos no legado preservados |

### Continuam bloqueados (por contrato)

- Qualquer escrita em registro migrado **pendente** ou **inconsistente**, salvo a própria conferência (inconsistente não é conferível).
- Desfazer baixa histórica migrada: exige um contrato específico de correção que preserve a evidência (não implementado; nenhum caso real conhecido).
- Revisar ou cancelar título com pagamento histórico do legado (parcial ou total): a base econômica fica congelada (trigger `trg_r4_titulo_pago_base_congelada`).
- Revisar mês de regra já passado; definir último mês antes de meses já gerados (é preciso cancelar esses meses antes, um a um).
- Conferência em lote: não existe, por decisão do mandato.

## 3. Banco de dados

Nenhuma migration nova. Nenhum dado de produção foi alterado. Todas as operações usam colunas e tabelas existentes (`conferencia`, `versao`, `operacao_id`, `operacoes.plano_json`, `eventos_auditoria`, `recorrencia_revisoes`). As triggers R4/R5/R7 (base congelada, uma quitação ativa, cancelamento justificado, origem imutável, item comprometido) seguem valendo e foram exercitadas pelos testes.

## 4. Notificações (Gate F)

- Título quitado sai do resumo; desfazer o pagamento devolve o título pelo valor devido (teste de integração).
- Projeção de regra conferida usa o valor reajustado, não duplica mês gerado e respeita o encerramento.
- O resumo ganhou `integral`: `COMPLETO` nunca é apresentado como integral quando uma regra migrada pendente pode limitar a projeção (`futuros_possivelmente_incompletos`, que o e-mail já mostra).
- **Recebimento real ainda não comprovado:** preferência pausada e sem destinatário em produção. Próximos passos com a operadora: revisar a prévia, cadastrar destinatários, escolher dias e horários, ativar, conferir o diário e confirmar o recebimento na caixa de entrada. Mensagem aceita pelo provedor não é prova de entrega.

## 5. Proveniência do deploy (Gate G)

O build da interface passa a gravar `web/ui/dist/build-provenance.json` (fora do que é publicado), com commit, árvore limpa, ambiente, versões de Node e npm, hashes de `package-lock.json`, `package.json`, `vite.config.ts` e `tsconfig.json`, além do SHA-256 de cada arquivo de `dist/client`. O deploy protegido ganhou o **G5c**, que recusa manifesto ausente, de outro commit, de árvore suja, com dependências diferentes ou com bytes trocados. O G5b (data) continua ativo.

## 6. Evidências

Ver o registro da rodada (`contexto/rodadas/LICITA-ROD-20261127-159C-continuidade-legado.md`) para os números do Docker, commits e autorizações pendentes.
