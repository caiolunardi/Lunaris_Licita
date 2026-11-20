# F11D — Reconciliação de anexos legados durante migração F11B

**Situação:** proposta técnica, **NÃO IMPLEMENTADA**. Escopo privado de `Comercial Lunardi - ME`; PR #70/rodada 131. Não representa autorização de deploy, migrations ou BEGIN.

## Origem comprovada e bloqueio estrutural

- Snapshot privado de 20/11 **pós-correção do boleto Friopeças**, validado localmente no Windows: 21 abas, 350 campos, 486 registros, 11 pagamentos reconhecidos, **0 pagamentos para revisão**, 17 URLs de anexo, 0 issues/warnings, 1486 SQL em 93 NEXT estimados.
- As 17 URLs históricas referenciam 17 PDFs Drive distintos acessíveis a uma conexão Google desta conversa, mas **não** há leitura/atesto pelo Worker da conta da Gabriela, nem cópia controlada, SHA/bytes e vínculo D1. Não registrar o conteúdo privado dos PDFs no Git.
- `F11B BEGIN` grava job e torna `empresas.ativo=0`. `requireCompanyRole()` em `web/src/r7/security.mjs` exige `empresas.ativo=1`. Assim **F8 `uploadDriveDocument()` nunca conseguirá gravar os anexos por sua rota usual após BEGIN**, pois exige `requireCompanyRole(...,"write")`. Também não atualiza `legado_anexos_pendentes.documento_versao_id`. `F11B RELEASE` exige 17/17 referências verificadas; fica impossível usar a rota F8 para resolvê-las. **Bloqueante, não liberar empresa mudando gatilho/estado manualmente.**
- `M016/M017` ainda NÃO estão em D1 PROD (4 tabelas esperadas, encontradas 0); empresa alvo ativa e 23 tabelas de domínio sem registros. Não executar BEGIN antes de homologar F11D e a CPU.

## Contrato proposto de F11D (somente após homologação)

Implementar um **canal restrito de reconciliação para o operador do job**, que é a única operação documental permitida com a empresa inativa. Reutilizar `operator()`/JWT assinado e as flags temporárias da F11B; não afrouxar `requireCompanyRole()` de F1–F9, nem reativar empresa antecipadamente.

1. **LISTAR (GET)**: obter exclusivamente do lote `CONFERENCIA` do tenant autenticado referências `legado_anexos_pendentes` (estado, aba, campo, índice/ID de origem e rótulo sanitizado, sem expor URLs/IDs Drive em logs). Vincular com `migracao_referencias` e owner tipado da mesma empresa. Não permitir listar outro tenant nem job sem conclusão.
2. **ANEXAR (POST de stream binário, arquivo explicitamente escolhido pelo operador)**: `Content-Type application/pdf`, `Content-Length` validado, limite 8 MiB por documento, identificador da referência e idempotency key únicos, SHA-256 transmitido pelo cliente e recalculado pelo Worker. Adotar fluxo da F8 `driveUpload()`: gravar no Drive corporativo selecionado, *reler o arquivo recém-gravado com a conexão do Worker* e verificar SHA e tamanho. Não fazer `fetch` de URL legada fornecida pelo navegador (risco SSRF, redirects e origem não autorizada). O escopo `drive.file` do OAuth não concede leitura indiscriminada dos 17 arquivos de origem; **a conta operadora deverá selecionar/enviar os PDFs**, ou conceder acesso específico via Google Picker com escopo mínimo.
3. **CONCILIAR (D1.batch atômico após prova de bytes)**: validar novamente job `CONFERENCIA`, empresa inativa, referência idempotente `PENDENTE`, origem exata e tipo de documento, owner existente em tenant. Registrar `operacoes` NATIVA/ator real; `documentos` + `documento_versoes` inicial PENDENTE com hash/tamanho e `operacao_id`; `documento_localizacoes` DRIVE inicial PENDENTE com `drive_file_id`; promover localização VERIFIED com SHA/tamanho comprovados; promover versão VERIFIED com `versao=versao+1`; vincular documento ao owner correto pelo whitelist `documento_vinculos`; por fim atualizar **somente a referência do mesmo lote** para `VERIFICADO`, `documento_versao_id`. Não permitir status VERIFICADO com `documento_versao_id` arbitrário. Garantir CAS e resultados D1 da transação. Nunca gravar bytes/hash em logs Git.
4. **PROGRESSO/RECUPERAÇÃO (GET)**: após resposta de rede incerta, consultar registros D1 com o mesmo `intentId` e hash, reconciliar arquivo externo que pode ter sido gravado sem transação D1, não repetir upload às cegas, não remover arquivos órfãos automaticamente. Requisições duplicadas com mesma intenção devem retornar estado já confirmado; intenção divergente deve retornar 409.
5. **RELEASE separado:** somente após `countUnverifiedLegacyAttachments(db,tenant,job.id)===0`, resumo financeiro `paymentsReview===0`, `verifyImport` consistente, backup/restauração e conferência humana. `RELEASE` mantém flags e frase de aprovação separadas. Não permitir CALL se houver documento com hash ou tamanho faltando, localização errada, vínculo em outro tenant ou sem ator.

### Mapeamento inicial confirmado nas 17 referências atuais

| Origem legada | Papel documental na F8 | Owner |
| --- | --- | --- |
| `Boletos.Arquivo` (15 referências) | `BOLETO` | `titulo_pagar` |
| `Boletos.ComprovantePagamentoURL` (1) | `COMPROVANTE_PAGAMENTO` | `titulo_pagar` ou `titulo_baixas` após validar provenance da baixa |
| `Licitacoes.ArquivoPropostaURL` (1) | `PROPOSTA` | `licitacao` |

Não fazer mapeamento por string de nome sem `migracao_referencias` por `lote_id` e empresa; não associar comprovante à baixa errada.

## Gates obrigatórios antes de produção

- Testes Miniflare/D1: empresa **inativa** não libera F8 normal; canal F11D autentica só ADMIN exato por Access e email/tenant; não lista ou altera dados de outros tenants; `CONFERENCIA` obrigatória; falhas de SHA, tamanho, MIME, tamanho >8 MiB, fonte trocada, status, ID de referência falso, tentativas de reenvio, replay e concorrência retornam erro sem liberar; bytes reais de Drive são relidos e comprovados, não só metadados; imutabilidade R4/R5/A03 mantida.
- Simular falha após upload remoto e antes de D1 (arquivo órfão preservado) e retorno de rede depois de D1, com `progress` e recuperação idempotente.
- Testar o plano F11B em **Workerd Free-equivalente**, sobretudo 93 chamadas `NEXT` que recalculam todo o hash/plano de 486 linhas a cada chamada. Não presumir que 5/5 D1 e 151 testes simulados aprovam CPU 10ms real; se exceder, reprojetar o staging/planejamento incremental ou aprovar explicitamente mudança do plano Cloudflare.
- Testar Worker autenticado com JWT Cloudflare Access real, usando empresa **sintética** em HML; não enviar snapshots reais à HML.
- Aplicação M016/M017 PROD, flags e deploy apenas após backup D1 remoto, ensaio de restore, plano de janela de corte, aprovação humana específica e migração segura. Planilha original continua fonte até confronto de valores e anexos completos.

**Proibido:** fazer `UPDATE empresas SET ativo=1` manual, marcar `legado_anexos_pendentes` VERIFICADO apenas para vencer gate, cadastrar localização Drive fictícia, desabilitar triggers, enviar PDFs a GitHub, ou iniciar job real sem caminho de recuperação testado.
