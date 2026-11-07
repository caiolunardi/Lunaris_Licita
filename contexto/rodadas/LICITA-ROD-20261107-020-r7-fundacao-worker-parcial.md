# LICITA-ROD-20261107-020 — R7: fundação Worker e testes de integração parciais

- **Sistema:** `licita`.
- **Protocolo:** `context/v1`.
- **ID:** `LICITA-ROD-20261107-020`.
- **Corte/fuso:** 2026-11-07, America/Sao_Paulo.
- **Estado da rodada:** `PREPARADA` — incremento local provado; **rodada de integração NÃO encerrada**, faltam W1–W7 e 58 contratos completos.
- **Mandato:** responsável autorizou expressamente prosseguir com a R7 após R6.
- **Base:** [PR #18](https://github.com/caiolunardi/Lunaris_Licita/pull/18), SHA `44d49d73e26a785a1ded60eb80ed80f4a16722a0`.
- **Entrega:** [PR #19](https://github.com/caiolunardi/Lunaris_Licita/pull/19), draft empilhada sobre R6, branch `fix/ddl-v1r-r7-worker-seguranca-20261107`.
- **Âncora Git:** `Licita-Round: LICITA-ROD-20261107-020`.
- **Ready para D1 remoto:** `NO`.
- **Worker publicado, HML/PROD D1, R2/Drive/Sheets/Apps Script reais, `main`:** `NAO_ALTERADOS`.

## Evidências

- [Relatório técnico R7 parcial](../../docs/architecture/REMEDIACAO_R7_FUNDACAO_WORKER_PARCIAL.md) e [matriz de 58 contratos](../../docs/architecture/MATRIZ_R7_58_CONTRATOS.md).
- Migrations locais em ordem `0001`→`0002`→`0003`→`0004`→`0005`; 0005 impede duplicata de referência bancária NATIVO ativa no mesmo destino e preserva o bruto LEGADO pendente.
- `security.mjs`: RSA/RS256 + JWKS + issuer/audience/exp + empresa/papel via D1. `domain.mjs`: um fluxo de recebimento transacional e um CAS de nota de título, ambos idempotentes, calendário 29–31. `documents.mjs`: verifica tamanho/hash de bytes de R2 sintético, **sem expurgo**. **Nenhum módulo está conectado à API publicada.**
- Provas: **28 testes Node novos**, **12 regressões SQLite W1**, **9 testes SQLite executando SQL emitido pelo Worker**. Totais **304 testes SQLite** e smoke Wrangler D1 `--local`; **43 tabelas, 54 índices, 205 triggers, 4 views**.
- [execução 42379689098](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/42379689098) aprovada no SHA anterior à documentação final. Executar e conferir CI do HEAD final.
- Falhas intermediárias de geração de fixture (WebCrypto ausente no Node e IDs curtos do legado negados) corrigidas; logs e commits no histórico da PR, sem testes suprimidos.

## Bloqueios não negociáveis

**R7 não concluída.** Matriz: 15 casos parcialmente provados, 43 pendentes, nenhum E2E aprovado. Falta Worker real local com HTTP/D1/R2, concorrência real, W2/W3/W4/W5 completos, idempotência global e transações em todos os comandos, verificação de bytes R2+Drive e backup restaurável, calendário 24 meses + 30 dias, autorização por dono, Windows/Workers Builds, revisão independente R1–R7, plano de retorno e aceite humano. **D1 HML permanece intocado.**

**Próximo passo ao retomar:** continuar a PR #19 na própria rodada 020, primeiro Worker HTTP local com token verificável e autorização por empresa para consultas, depois completar serviços/casos do domínio e provas adversariais. Não iniciar uma nova R8 como substituição informal da R7 nem declarar R7 concluída com base em 304 testes físicos. Dados reais somente no cutover final do app completo/homologado.
\n## Continuação técnica da mesma rodada 020 (07/11)\n\nA autorização do responsável para seguir **até fechar os 58 contratos** foi exercida na própria PR #19. A continuação está no [adendo R7](../../docs/architecture/REMEDIACAO_R7_INTEGRACAO_LOCAL_ADENDO.md). Migration `0006` adiciona 13 triggers para Q02–Q07, totalizando **43 tabelas, 54 índices, 218 triggers e 4 views**; testes SQLite **322**. Em **23 testes Workerd HTTP locais**, o Worker com JWT RSA efêmero e D1/R2 local exercitou crédito concorrente, CAS, quitação, desfazimento, estorno, recorrência e bytes R2 sintéticos. Novos módulos R7 de retenção, reconciliacao da migração e notificação INCERTO são **gates puros, não operações externas**. [Matriz de contratos](../../docs/architecture/MATRIZ_R7_58_CONTRATOS.md): **54 PARCIAL_LOCAL, 4 PENDENTE, zero E2E plenamente homologado**. [Execução técnica 42383756469](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/42383756469) verde; confirmar run do SHA documental final.\n\n**Estado da rodada permanece aberta/bloqueada**. Pendentes Q08, FIN05, OK01, OK12 como casos sem fluxo específico, além da prova integral dos outros 54, autenticação real de ambiente, arquivos Drive/backup restaurado, todas concorrências, observabilidade, auditoria independente e autorização para D1 remoto. **Não converter CI verde em READY.**\n

## Execução autorizada: R7 dividida em 6 etapas — etapa 1 concluída tecnicamente no ambiente local (07/11)

O responsável determinou dividir o fechamento de R7 em **seis etapas** e autorizou a **etapa 1 — implementar Q08, FIN05, OK01 e OK12**. Foi feita **na mesma PR #19 e rodada 020**, sem R8, merge, deploy ou D1 remoto. [Relatório E1](../../docs/architecture/REMEDIACAO_R7_ETAPA1_QUATRO_CONTRATOS.md). [Execução técnica 42387772911](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/42387772911) aprovada; confirmar novo run do HEAD após este checkpoint documental.

- Nova migration local `0007_ddl_v1r_r7_etapa1.sql`: 2 tabelas STRICT (`nf_conciliacoes`, `retencao_atestados`), 1 índice, 17 triggers, campo aditivo `recebimentos.retencao_atestado_id`. **45 tabelas, 55 índices explícitos, 235 triggers, 4 views**. Prova local SQLite **334 testes** (322 anteriores + 12 novos) e Workerd HTTP **36 cenários** (23 anteriores + 13 novos); Node/contexto e Wrangler D1 `--local`.
- Q08: `invoices.mjs`, valor NF=item(s) arredondados por linha com `BigInt`=parcelas, selo imutável com snapshots e CAS na mesma instrução; regras corretivas posteriores pendentes.
- FIN05: `withholdings.mjs`, atestado ADMIN com documento verificado e conta/valor correlacionados; `domain.mjs` exige atestado para retenção positiva no crédito journalizado, prevê cenário sem prova e reuso/cross-company; endurecer SQL direto sem `operacao_id` na etapa 2.
- OK01: `commercial.mjs`, batch D1 de dois empenhos, compras, NFs emitidas ANTES das remessas e quatro entregas parciais com quantidade ganha limitada; serviços comerciais genéricos ainda pendentes.
- OK12: `archive.mjs`, cópia por versão R2 local→adaptador Drive em memória, verificação independente por restauração simulada e transferência até `SOBREPOSICAO_30_DIAS`; nunca exclui R2 nem altera documento_id. Google Drive real, backup independente em infraestrutura e recuperação pertencem à etapa 4.
- [Matriz dos 58](../../docs/architecture/MATRIZ_R7_58_CONTRATOS.md): **58 PARCIAL_LOCAL, 0 PENDENTE de fluxo local, 0 contratos totalmente homologados**. Concluir implementação local do E1 **não** é encerrar R7 nem autorizar D1 remoto; seguir para **etapa 2 — fechar 58 contratos de ponta a ponta**.

**Restrições preservadas:** `main`, D1 HML/PROD, R2/Drive reais, Sheets/Apps Script, Workers publicado e registros reais NÃO ALTERADOS; importação histórica integral só no cutover final após aplicativo homologado.
