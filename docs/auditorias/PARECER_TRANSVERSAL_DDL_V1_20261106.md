# Parecer adversarial transversal — DDL V1 (rodada A01)

**Sistema:** Lunaris Licita · **Data/corte:** 2026-11-06 (America/Sao_Paulo)  
**Objeto auditado:** `migrations/0001_ddl_v1.sql` na PR #7, commit imutável **`81212c206d0c6b4d8f05f005b8dc4424f3b963f9`**.  
**Escopo:** SQL físico, 39 tabelas, FKs, triggers, views, documentos, financeiro, calendário, encerramento, matriz 350/350, legado Apps Script, testes e características oficiais SQLite/D1.  
**Tipo de verificação:** *auditoria adversarial segregada da implementação*; **não é auditoria de uma segunda IA ou revisor externo**. Evidência independente externa: `NAO_VERIFICADO`.  
**Veredito:** **`BLOQUEADO_PARA_IMPLANTACAO`**, por 3 questões bloqueantes reproduzidas, com 7 de alta e 2 de média prioridade.  
**Mutação da DDL:** `NENHUMA`; **D1 remoto/Worker/Drive/R2 alterados:** `NENHUM`.

## Provas e método

Os scripts de teste de auditoria foram criados exclusivamente em branch `audit/ddl-v1-transversal-20261106`, baseados num snapshot da PR #7. O arquivo [`tests/test_auditoria_transversal_v1.py`](../../tests/test_auditoria_transversal_v1.py) contém **12 reproduções executáveis**. Os testes são propositalmente *provas de falha*: **passam quando o comportamento problemático existe**. Portanto, sucesso da CI da auditoria **não significa correção do código**. A [execução 42308714055](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/42308714055) passou 12/12 cenários adversariais, além dos 84 testes de engenharia e do smoke Wrangler D1 local; nada foi executado remotamente.

Os cenários são reproduzidos com `sqlite3`, `PRAGMA foreign_keys=ON`, a migration real e fixtures artificiais. Contratos e comparações: [modelo lógico](../architecture/MODELO_RELACIONAL_CANDIDATO_V1.md), [58 contratos funcionais especificados](../architecture/CONTRATOS_TESTES_RELACIONAIS_V1.md), [matriz de campos](../architecture/MATRIZ_COBERTURA_LEGADO_V1.md) e código antigo em `historico/apps-script-v0.7.0/appsscript/`. Código antigo não é automaticamente fonte de verdade para todas as novas funcionalidades, mas suas restrições relevantes **não podem ser afrouxadas sem decisão registrada**.

## Achados bloqueantes (3)

### A01 — Chave estrangeira composta contornável por `NULL` — BLOQUEANTE

**Prova:** `titulos_pagar` aceita `tipo=FORNECEDOR`, `compra_id=compra_inexistente`, `fornecedor_id=NULL` e `empresa_id=e1`; `PRAGMA foreign_key_check` permanece vazio. A FK `(compra_id,fornecedor_id,empresa_id)` é ignorada por SQLite quando qualquer componente é `NULL`. Código: [`titulos_pagar`](../../migrations/0001_ddl_v1.sql#L409-L446). Reprodução: `test_A01`.

**Quebra de contrato:** vínculo da conta com compra válida; legado `DocumentosEVinculos.gs` linhas 42–48 requer compra confirmada e mesmo fornecedor. **A migração não deve materializar vínculos de compras inexistentes.** Referência técnica: [SQLite foreign keys](https://www.sqlite.org/foreignkeys.html).

**Remediação mínima:** garantir `CHECK(compra_id IS NULL OR fornecedor_id IS NOT NULL)` para origem compatível; validar compra confirmada no serviço; chave composta mantém integridade com mesmo fornecedor/empresa. Dados legados incompletos devem ir para quarentena ou campo de referência textual separado, nunca comprar FK fictícia.

### A03 — Versão documental fica presa em `PENDENTE` — BLOQUEANTE

**Prova:** documento `v1` com `estado_integridade=PENDENTE` rejeita `UPDATE ... SET estado_integridade='VERIFICADO'` porque [`trg_documento_versoes_no_update`](../../migrations/0001_ddl_v1.sql#L1045-L1047) bloqueia **qualquer** `UPDATE`. Reprodução: `test_A03`.

**Quebra de contrato:** upload temporário → comprovação de hash → vínculo ativo, ou recuperação de arquivos antigos ainda por conferir. O tipo de bytes/versão deve ser imutável, mas o processo de verificação não pode ficar impossível.

**Remediação:** separar *conteúdo imutável* de *estado/eventos mutáveis de verificação* (tabela dedicada), ou permitir transições específicas, irreversíveis e auditadas dos campos não identitários, mantendo proibida a alteração do conteúdo/versionamento.

### A06 — Arquivamento apontando para destino não verificado — BLOQUEANTE

**Prova:** `documento_transferencias.estado='ARQUIVADO'` é aceito com `destino_localizacao_id` válido, `verificado_em` preenchido, mas `documento_localizacoes.status='PENDENTE'`. O DDL só exige ID+timestamp não nulos; não consulta o status de destino, provedor, hash ou bloqueio. Código: [transferência](../../migrations/0001_ddl_v1.sql#L699-L726). Reprodução: `test_A06`.

**Consequência:** um processo futuro que elimine a cópia R2 ao confiar no estado `ARQUIVADO` poderá excluir o último exemplar recuperável. A política aprovada requer **24 meses após o último encerramento válido, checagem de pendências, verificação real da cópia Drive, retenção R2 de mais 30 dias e backup restaurável**.

**Remediação:** job autorizado deve confirmar bytes/hash/tamanho no destino, escopo, provider=`DRIVE`, data efetiva +30 dias, bloqueios, saldo, período, estado de origem e destino; gravar atestado de verificação transacional e só permitir transição se todas as condições sustentadas. Uma `CHECK` simples não verifica outra linha nem os bytes no Drive; não tratar timestamp preenchido como prova.

## Achados de alta prioridade (7)

| ID | Prova reproduzida | Falha / remediação necessária |
| --- | --- | --- |
| **A02** | Cotação com `licitacao_id=L1` e `item_licitacao_id` pertencente a outra licitação da mesma empresa é aceita sem violar FK | Integridade referencial cruzada **incompleta**. Quando ambos são preenchidos, usar FK composta `(item_licitacao_id,licitacao_id,empresa_id)` → `licitacao_itens(id,licitacao_id,empresa_id)` ou guardas equivalentes |
| **A04** | Boleto com quitação ativa muda de `PAGO` para `CANCELADO` por `UPDATE titulos_pagar.cancelado=1` | A view `v_titulos_situacao` prioriza cancelamento, podendo ocultar fato financeiro. Bloquear cancelar título pago sem desfazer conscientemente, com motivo e trilha imutável |
| **A05** | Boleto cancelado ainda aceita novo evento `QUITACAO` | Guardas de baixa conferem baixa ativa, mas não conferem cancelamento do título. Negar pagamento após cancelamento; legado `Boletos.gs` linhas 264–271 nega |
| **A07** | `recebimentos` de origem `LEGADO`, conferência `PENDENTE`, valor acima do bruto, entra em `v_contas_receber_saldos` com saldo negativo | `trg_recebimento_sem_excesso` deliberadamente dispensa legado pendente, mas a consulta agrega **como se validado fosse**. A view deve sinalizar inconsistência/quarentena ou separar consolidado confiável |
| **A08** | Recebimento nativo é aceito para parcela de NF em `RASCUNHO` | A guarda SQL de saldo não valida NF emitida/apresentada, empenho confirmado nem licitação aberta. Backend transacional precisa negar e testar estados; legado `Financeiro.gs` linhas 129–142, 172–179 |
| **A10** | `operacoes.hash_pedido` é reescrito mesmo depois de `estado=CONCLUIDA` | Contrato de idempotência permite interpretação do mesmo ID como novo pedido. Congelar hash/ator/tipo depois de criado, proteger transições; eventos de operação reentrantes auditados |
| **A12** | Reabertura gravada em `licitacao_encerramentos` deixa `licitacoes.encerrada_em` com data antiga | Duas fontes de verdade podem produzir arquivamento antecipado. Definir fonte única de elegibilidade/visão; invalidar data antiga ao reabrir; próxima contagem começa após **novo encerramento** |

## Achados de média prioridade (2)

| ID | Prova reproduzida | Ajuste necessário |
| --- | --- | --- |
| **A09** | `2026-02-31` passa no `GLOB` de data civil | Validar calendário Gregorian real no backend e na importação (fuso São Paulo); não confiar em padrão textual como prova de data |
| **A11** | Documento `NF_VENDA_PDF` pode ser vinculado a uma `compra`, em vez da nota fiscal emitida ao órgão | Embora existam 11 FKs tipadas e um dono, falta vínculo entre `papel` e **tipo de dono**. Proibir combinação incompatível no serviço e, se possível, em catálogo/tabela de tipos |

## Falhas transversais ainda não demonstradas nem aprovadas

São **pendências de teste**, não defeitos automaticamente comprovados pelo SQL:

- **Q02–Q08:** totais por item e por estado entre empenhos, compras, envios e notas fiscais; `Σ` excedendo limites em escrita concorrente; associação de saída de nota antes de entrega precisa continuar permitida.
- **FIN02–FIN09:** valores em moeda de alta escala, juros/retenções, estornos, unicidade de referência externa, CAS e impossibilidade de mutar situação de documento do qual já há pagamento. O banco tem algumas guardas úteis, mas o serviço não está implementado.
- **REC02–REC05:** 29/30/31, fevereiro bissexto, virada de ano, mês cancelado, alteração apenas futura, horizonte de 10 anos e lotes de 24 sem total parcial.
- **DOC03–DOC07:** upload e restauração, confirmação de hash real, bloqueio legal, idade 24 meses após último fechamento válido, migração segura para Drive, sobreposição de 30 dias e eliminação segura da localização R2.
- **ACC01/02, OPR01/02:** validar JWT/audience e escopo empresa, papéis, autorização por registro, outbox para e-mail/upload e prova de que `hash_pedido` não muda; testes de interrupções e concorrência.
- **MIG01–MIG04:** inventário das planilhas e arquivos reais, duplicações, ausências e URLs de Drive, reimportação idempotente, reconciliação exaustiva e prova de download de todo arquivo. A matriz 350/350 cobre **nomes no código**, não dados reais.
- **D1 operacional:** smoke local com `wrangler d1 execute --local` confirma aplicação do DDL e 39 tabelas, **não** comportamento transacional sob múltiplas invocações do Worker, custo/latência nem limites de produção. Documentação: [D1 batch](https://developers.cloudflare.com/d1/worker-api/d1-database/), [foreign keys](https://developers.cloudflare.com/d1/sql-api/sql-statements/), [limites](https://developers.cloudflare.com/d1/platform/limits/).

## Reteste obrigatório antes de liberar o D1 de homologação

1. **Remediar A01/A03/A06 no desenho e no SQL**, sem criar bypass para legado e sem permitir exclusão física prematura.
2. Remediar as invariantes A02/A04/A05/A07/A08/A10/A12 com prova de banco e/ou backend transacional; nenhuma regra crítica deve depender exclusivamente de uma tela do navegador.
3. Corrigir A09/A11; revisar compatibilidade da importação e anexos legados, inclusive estado `PENDENTE`.
4. Substituir na suíte os 12 testes de demonstração por testes de **rejeição da operação indevida** e **sucesso da operação legítima**; exigir **12/12 regressões** + 84 testes atuais + testes funcionais exigidos.
5. Obter segunda análise **por outro agente/revisor**, com identidade, artefato/revisão e escopo verificáveis. Esta análise não pode se autocertificar independente.
6. Só depois **deliberar** sobre aplicação ao `lunaris-licita-hml`; nenhuma migração real até o aplicativo completo, homologado e com protocolo de corte.

## Rastreabilidade e decisão

- **Source SHA:** `81212c206d0c6b4d8f05f005b8dc4424f3b963f9` (PR #7).
- **Auditoria:** PR #8 / branch `audit/ddl-v1-transversal-20261106`, [12 testes reproduzíveis](../../tests/test_auditoria_transversal_v1.py), [CI verde somente para reprodução](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/42308714055).
- **Autorização humana para executar alterações da DDL:** `NAO_HOUVE` nesta auditoria; pedido foi exclusivamente de **auditar**.
- **Revisão independente por outro revisor:** `NAO_VERIFICADO`.
- **Ready para D1 remoto:** `NO`; **Ready para correção:** `SIM, mediante implementação e reteste separados`.
- **Regra de continuidade:** relatório não transforma verificação interna em auditoria independente nem CI verde em aprovação automática.
