# Contrato de domínio V1-R — boletos, operações, documentos e arquivamento

**Status:** decisão técnica de remediação proposta para os 12 achados da auditoria, sujeita a testes e segunda revisão independente. **Sem deploy, sem alteração do D1 remoto, sem migração real.** Registro: `LICITA-ROD-20261106-011`.

## 1. Natureza de um compromisso financeiro

O Licita começou como **gerenciador de boletos** antes de ganhar licitações, empenhos e compras. Vincular todo boleto a compra é **quebra de compatibilidade**. Distinguir:

| Situação legítima | Tipo | Compra | Fornecedor | Recorrência | Documento |
| --- | --- | --- | --- | --- | --- |
| Boleto avulso de fornecedor | `FORNECEDOR` | **NULL** | ID ou nome histórico | NULL | PDF de boleto quando disponível |
| Boleto de compra de licitação | `FORNECEDOR` | **ID válido**; compra confirmada para título novo; compra cancelada apenas no histórico cancelado sob conferência | ID obrigatório e igual ao fornecedor da compra | NULL | PDF de boleto quando disponível |
| Conta diversa avulsa | `DIVERSO` | NULL | NULL | NULL | Boleto **opcional** |
| Conta diversa recorrente | `DIVERSO` | NULL | NULL | ID de regra + competência `YYYY-MM` | Boleto **opcional em cada mês**, inclusive se a regra não tiver PDF |

**Regras mandatórias:**
- **Nenhuma compra vinculada:** é um título válido; não criar compra fictícia, não exigir licitação, NF, empenho ou PDF.
- **Compra informada:** a referência precisa existir; `fornecedor_id` precisa estar preenchido e **ser o mesmo** da compra. Títulos **NATIVO** exigem compra `CONFIRMADA`. Exceção histórica **N02**: título `LEGADO` já cancelado pode permanecer ligado à compra `CANCELADA`, somente sob `PENDENTE/INCONSISTENTE`, sem alterar o estado da compra. Nenhum boleto novo ou ativo usa essa exceção. Ausência de fornecedor ligada à compra NÃO permite ignorar FK.
- **Fornecedor avulso:** pode ter `fornecedor_id` válido ou `fornecedor_nome_original` quando histórico incompleto; na criação nova requer um deles; vínculo posterior é operação explícita com revisão, conferência de compatibilidade e auditoria. Não fundir fornecedores por nomes semelhantes.
- **Conta diversa:** não pode apontar para compra/fornecedor; exige beneficiário e categoria para lançamentos conferidos.
- **Regra recorrente** não entra em total: somente os **títulos materializados** contam. Identidade `(recorrencia_id, competencia)` única para sempre, inclusive cancelado ou pago; dia 29–31 fecha no último dia de mês curto sem derivar o dia do contrato; alteração apenas sobre competências futuras ainda abertas.
- **Boleto e comprovante** são documentos diferentes e versionados, ambos opcionais na conta `DIVERSO`; quando existentes, vinculados ao registro apropriado e autorizados. Comprovante pode existir após uma quitação; substituição não apaga versão original.
- **Quitação administrativa** é integral e registra valor **efetivamente pago**, que pode diferir do valor nominal; **desfazimento não é estorno bancário**. Um título não pode ter duas quitações ativas, não pode ser quitado se cancelado, nem cancelado enquanto pago. Para anular uma quitação, evento de desfazimento explícito e rastreável.
- **Histórico** mantém valor/data desconhecidos como `NULL`. Fonte legada inconsistente entra em estado de conferência, jamais ganha confirmação artificial nem é descarregada silenciosamente.

## 2. Entradas, notas fiscais e idempotência

- Recebimento **NATIVO** de cliente requer `conta_receber` não cancelada, NF emitida/apresentada, empenho confirmado, licitação não cancelada e comercialmente aberta. Vale mesmo que a entrega física ainda não tenha ocorrido. **N14:** evento `LEGADO` pode ser importado em `PENDENTE` depois do encerramento; sua conferência posterior ocorre por atestado aditivo e auditado, sem novo crédito/estorno bancário. Encerramento posterior não altera o fato histórico.
- Crédito + retenção confirmada ≤ saldo da parcela. Retenção *prevista* não é recebimento; estorno integral espelha data e valores, não estorna outro estorno, não é nova receita.
- Dados legados **pendentes/inconsistentes** devem aparecer em relatório com flag; saldo não é exibido como confiável quando há eventos não conferidos ou excede o bruto. A tabela `recebimento_conferencias` registra revisões imutáveis encadeadas, e a view usa a revisão mais recente sem reescrever o recebimento.
- `operacoes.id/hash_pedido/tipo/ator` identificam **a mesma intenção**; não é permitido trocar o pedido para reexecutar uma operação concluída. Comandos e anexos externos precisam de outbox e idempotência.

## 3. Documentos e temporalidade

- Identidade e conteúdo de cada versão de documento são **imutáveis** (dono, número, bytes esperados, hash, tamanho e nome). `estado_integridade` é **estado de verificação**, com transições estritamente guardadas e trilha de auditoria; verificar exige ao menos uma localização conferida por hash e tamanho. Não se deve tentar alterar bytes de versão para “corrigir” um documento; criar nova versão.
- `documento_vinculos` tem um único dono tipado. Papéis conhecidos têm donos permitidos: EDITAL/PROPOSTA→licitação; EMPENHO→empenho; PEDIDO_COMPRA/NF_FORNECEDOR→compra; DESPACHO/ENTREGA→envio; NF_VENDA_PDF/XML→NF; BOLETO→título; COMPROVANTE_PAGAMENTO→título/baixa; COMPROVANTE_CREDITO→recebimento/conta. Papéis desconhecidos do legado permanecem inativos até classificação; **não ativar automaticamente**.
- `documento_transferencias` não pode atingir SOBREPOSICAO_30_DIAS ou ARQUIVADO com destino de Drive sem status VERIFICADO, hash, tamanho, provedor correto, e ao menos atestado de verificação do processo. A comprovação real de bytes depende da integração server-side; não confiar num timestamp injetado.
- Licitação com último encerramento comercial válido há **24 meses de calendário** e sem reabertura pode entrar na fila de arquivo, **mas somente sem pendências** (boleto, contas a receber, ocorrências, bloqueios, inconsistência documental). Guardar R2 por **30 dias** após verificação no Drive e backup restaurável; não excluir versões lógicas. Contas DIVERSO sem licitação exigem política própria e não herdam expurgo.
- Para arquivamento, a fonte de verdade é o ciclo em `licitacao_encerramentos`. `licitacoes.encerrada_em` é somente projeção compatível, atualizada pela transição; reabrir a zera. A data de um ciclo passado **jamais** autoriza arquivar um processo reaberto.

## 4. Separação do que pode ser garantido

| Camada | Garantias |
| --- | --- |
| SQLite D1 | FK de compra, fornecedor e item coerente, papéis documentais, imutabilidade seletiva, baixa/estorno, limites, formatos de datas, status documental verificável no registro |
| Worker — futuro | Google/Cloudflare Access JWT e papel, compra CONFIRMADA, edição por versão CAS, somatórios entre documentos e concorrência, autorizações, validação de proveniência, datas e regras de recorrência |
| Jobs externos | Hash real R2/Drive, versão e cópias, backup/restauração, política 24+30 meses/dias, tratamento de pendências e retentativas |
| Migração — **fase final** | Snapshot integral de linhas reais Sheets+Drive, preserve IDs, exceções, contagens, arquivos, reconciliação de 100% antes do cutover |

**O SQL não pode ser apresentado como produto final pronto só porque a CI local está verde.** A segunda revisão independente permanece exigida antes de aplicar no D1 remoto.

## Adendo de fidelidade histórica — R2 (07/11/2026)

- **N01:** permitir `contas_receber` históricas `cancelada=1` (inclusive motivo `Parcela substituída`) com o mesmo `(nota_fiscal_id, parcela)` de outra linha, exigindo no máximo uma parcela **ativa**. Não autorizar a reativação que criaria duas ativas.
- **N02:** não reclassificar a compra histórica `CANCELADA` como `CONFIRMADA` para importar um boleto cancelado. Manter vínculo real, fornecedor e empresa; `LEGADO` só entra em `PENDENTE/INCONSISTENTE` nesse caso.
- **N14:** importar `recebimentos` LEGADO com `conferencia='PENDENTE'`, preservando seu estado alegado em `conferencia_legado_original`. Uma reconciliação **sem mover dinheiro** gera evento em `recebimento_conferencias`, com número de revisão, cadeia de substituição, justificativa, prova referenciada, responsável e data do banco. A projeção utiliza o último atestado. As atestações não verificam provas externas por si; esta responsabilidade pertence ao Worker.
- Este adendo corresponde à [remediação R2](REMEDIACAO_R2_FIDELIDADE_LEGADO_V1R.md). As demais regras não foram revogadas; a migração real segue como última fase, e a DDL ainda não está autorizada para D1 remoto.
