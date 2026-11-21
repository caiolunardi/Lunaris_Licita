## Errata de custo e CPU (21/11/2026) — Workers Paid

O gestor informou que Lunaris Licita está no plano **Workers Paid US$ 5/mês**, não Free. Os gates antigos de **10 ms Free** nesta página permanecem como histórico da hipótese então adotada, **não são a restrição atual**. Cloudflare informa **30 s CPU padrão no Paid, até 300 s configuráveis**; o alvo de **60 s CPU/request** é viável mediante ajuste efetivo (`limits.cpu_ms=60000` ou dashboard). **`wrangler.jsonc` atual não declara `limits.cpu_ms`**, então 60 s ativos ainda não foram verificados. Atualizar CPU na HML isolada e medir os 93 NEXT e upload de PDF fictício com limites efetivamente aplicados. **Não alterar Worker PROD ou aprovar corte sem autorização separada**. [Plano HML corrigido](F11D_PLANO_HOMOLOGACAO_REMOTA_ISOLADA.md).

## Aceite local final — 21/11/2026 (rodada 136)

O operador executou `node tools/f11d-http-local-check.mjs` no SHA `9fc69dec36c539589e7c4c061fd177a49375a9cd`; **8/8 HTTP Workerd, 23/23 Node, 6/6 D1/M018, TypeScript/build/F0 budget/contexto diferencial PASS**; `F11D_HTTP_AND_LOCAL_SCOPED_GATES_PASS`. O resultado `F11D_LOCAL_D1_BATCH_META` foi `[1,1,1,1,1,2,1,1,1]` para nove statements `success=true`, confirmando `meta.changes` inesperado na sexta. A leitura posterior comprovou o grafo completo no D1 e permitiu 201; não relaxou integridade e não reenviou arquivo. A hipótese de gatilhos que aumentam a contagem é plausível, mas **não foi isolada**. A F11D é **ACEITA_NO_ESCOPO_LOCAL**, não homologada em produção: nenhum BEGIN, migrations M016–M018 PROD, flags, deploy, acesso Google real, upload de PDF verdadeiro ou migração. Próximos gates: CPU Cloudflare Free, Access + Drive reais em ambiente HML isolado, backup/restauração, fluxo browser, revisão/promoção dos PRs.

## Rodada 136 — confirmação rigorosa do D1 quando a contagem meta diverge

No Workerd local `cb57f4a`, **7/8 testes HTTP passaram** e o envio válido retornou 409 `f11_db_uncertain_check_progress`; as etapas de replay e progresso **confirmaram a mesma intenção como concluída**. A hipótese de `meta.changes` divergente ainda demanda o log sanitizado. O finalizador novo preserva as nove operações, sem retry, e não transforma `changes` atípico em sucesso: exige `result.length===9`, nove `success=true` e leitura íntegra de operação/ator/tenant, documento, versão/hash/tamanho, Drive/localização, vínculo ao owner, referência de origem, lote CONFERENCIA e empresa inativa. Sem leitura completa: mantém 409. Adicionados testes para leitura integral positiva/negativa e `F11D_LOCAL_D1_BATCH_META` sem dados sensíveis apenas no entrypoint Miniflare. Como houve mudança no código produtivo, executar **`node tools/f11d-http-local-check.mjs`** que agora chama `tools/f11d-local-check.mjs` após o HTTP; o resultado ainda é desconhecido. HML/CPU Free/backup-restauração e migração PROD continuam NO-GO.

## Rodada 135 — HTTP Workerd local e planejamento CPU (sem gate)

A rodada 134 recebeu **21/21 Node + 6/6 D1/M018 + TypeScript/build/contexto PASS** no SHA `fe97fdf`. A rodada 135 adiciona **somente ferramentas de teste**, sem mudar o backend F11D já aprovado. `f11d-http-local-entry.mjs` e `f11d-http-workerd.test.mjs` exercitam HTTP real do Workerd Miniflare com issuer/audience RS256, empresa inativa em CONFERENCIA, D1 local migrations 001–018 e `completeBook()` sintético; Google Drive estritamente simulado, nenhum network/API real. Gate focalizado `node tools/f11d-http-local-check.mjs` ainda não executado. Não confundir com homologação remota de Access/Drive.

A documentação oficial do Cloudflare Workers indica **10 ms CPU por requisição na modalidade Free** (<https://developers.cloudflare.com/workers/platform/limits/>); tempo total local, `duration_ms` e `performance.now` sem separar I/O não comprovam que um `NEXT` cabe nesse orçamento. Quando houver autorização para ambiente HML isolado, medir `cpuTimeMs` real, `exceededCpu` e percentis com workload sintético antes de qualquer BEGIN produtivo. Sem migrar dados pessoais/arquivos para laboratório.

## Rodada 134 — upload PDF com limite em stream (ainda não homologada)

A rodada 133 recebeu log Windows de aprovação do gate composto (`5bdf4b3`: 17/17 Node, 6/6 D1/M018, TypeScript/build/budget e delta contexto PASS). A rodada 134 modifica o tratamento de upload: UI passa `x-doc-size` sem configurar `Content-Length`; Worker aceita ambos quando consistentes, mede bytes por stream limitada a 8 MiB, confere assinatura e SHA antes da reserva D1 e de chamar Drive. Quatro novos testes adversariais foram adicionados; **não foram executados no novo SHA ainda**. Em Workerd/Cloudflare real, observar header do navegador, tempo CPU e limites de payload/bytes antes de autorizar importação. Não alterar produção.

## Incremento 133 — recuperação de Drive sem reenvio (pendente homologação)

A validação diferencial anterior **passou no SHA `a8fa717`** com 0 novas regressões e 244 débitos históricos. O incremento de código novo de recuperação introduz:
- Reserva `operacoes.plano_json` com IDs `documentId/versionId/linkId/locationId`, referência, owner tipado, hash e tamanho; preserva os metadados para recuperar após queda.
- `POST legacy-attachments/recover` restrito ao ator ADMIN original, tenant inativo e job em `CONFERENCIA`. Exige assentamento de 5 min desde `criado_em` para evitar busca concorrente ao upload original.
- Busca Drive por appProperties do próprio aplicativo e pasta selecionada; exige cópia única, metadata consistente, download de bytes e SHA exatos. **Nunca** reenvia, usa URL histórica ou apaga cópia incerta. Se 0 ou múltiplos candidatos, mantém PENDENTE e exige revisão técnica.
- Finalização D1 compartilhada para upload novo e recuperação da cópia; M018 UNIQUE parcial impedindo duas operações pendentes por empresa.
- Testes adversariais unitários e D1 local atualizados; `node tools/f11d-local-check.mjs` ainda **não executado** no novo SHA. Não afirmar que os testes anteriores validam recuperação. 
- Infra PROD continua bloqueada: M016/M017 ausentes e M018 apenas no Git; CPU Free, JWT real, Drive real, navegador, backup/restore e 17 documentos ainda não homologados.

## Evidência local de 20/11/2026

Log PowerShell no SHA `50173f2`: **8/8 Node F11D, 5/5 D1 F11B, TypeScript, build e F0_BUDGET_PASS**. O gate composto não exibiu PASS porque o verificador diferencial achou um rótulo de link maiúsculo `F11D (texto maiúsculo entre colchetes)` em `STATUS.md` (`uninstantiated template`); foi substituído sem alterar código. Executar apenas `node tools/f11-context-delta-check.mjs` no novo HEAD, registrar resultado. **Nenhuma evidência nova de CPU/Access/Drive real, backup/restore ou autorização de produção**.

# F11D — implementação candidata (rodada 132)

Esta página complementa [o contrato F11D](F11D_RECONCILIACAO_ANEXOS_CONFERENCIA.md).
**Código em branch não homologada, sem merge, deploy ou mudança de flags.**

## Caminho funcional
- Dentro do painel F11B, após `FINISH` e empresa inativa em `CONFERENCIA`, a operadora ADMIN visualiza a lista dos PDFs faltantes. Cada linha vem de `legado_anexos_pendentes` e do mapeamento `migracao_referencias` para o mesmo lote/empresa. Nunca devolve `localizador_original` ao browser nem acessa URLs antigas.
- Seleção explícita do arquivo PDF de até 8 MiB; o navegador calcula SHA-256. O Worker valida origem, JWT Cloudflare Access, email/tenant exatos, estado do job, assinatura `%PDF-`, tamanho e digest do conteúdo antes de criar reserva de operação `PENDENTE`.
- Upload pelo F8 `driveUpload()` na pasta da empresa: bytes escritos e relidos pelo Worker sob OAuth Drive, comparando tamanho e hash. Depois, D1.batch reúne `operacoes`, `documentos`, `documento_versoes`, `documento_localizacoes`, `documento_vinculos` e atualização de `legado_anexos_pendentes`. Falha de batch não reativa a empresa.
- `GET /progress` e `GET /list` permitem ver o que foi comprovado. `RELEASE` só é permitido pelo F11B com flag própria e conferência integral, não por este canal.

## Rotas e opt-in
`/api/v1/companies/:company/legacy-attachments/list` GET

`/api/v1/companies/:company/legacy-attachments/progress` GET

`/api/v1/companies/:company/legacy-attachments/upload` POST (PDF binário).

Flags necessárias, nenhuma habilitada neste PR: `LICITA_PROD_F11_BATCHED_ENABLED=f11_batches_v1`, `LICITA_PROD_F11_ATTACHMENT_RECONCILE_ENABLED=f11_documents_once`, F11 preview/apply/fingerprint aprovado e F8 Google Drive real habilitado. Não ativar agora.

## Riscos, bloqueios e critérios
1. **Falta recuperação automática de arquivo órfão:** a reserva impede reenvio cego, mas um `PENDENTE` deixado após erro de Drive ou D1 exige reconciliação manual. Implementar busca/releitura por intenção e retomada idempotente antes de liberar para PROD; jamais apagar cópia incerta.
2. **Testes ainda não executados:** executar `node tools/f11d-local-check.mjs` no Windows. Provar negativos por owner divergente, permissão retirada e concorrência além das verificações iniciais. Acompanhar `meta.changes` do batch.
3. **Navegador / Content-Length:** confirmar no Worker Cloudflare que o navegador envia cabeçalho `Content-Length` ao subir Blob; o servidor deve rejeitar corpo sem tamanho verificável, não confiar em texto do cliente.
4. **CPU Free:** medir ~93 NEXT e o processamento de 8 MiB no Workerd. Limite do Free não está homologado.
5. **Infra:** configurar HML sintética e Access/Drive reais, backup D1 e ensaio de restore, revisão de PRs #67–#70 e novo PR candidato, autorização separada para flags/M016/M017/cutover.
6. **Sem envio histórico:** 316 notificações da fonte continuam inertes; Gabi congelada; Google Sheets fonte intacta.

**Não executar `BEGIN` de produção** enquanto recuperação, CPU, integração HTTP e backups não estiverem testados.
