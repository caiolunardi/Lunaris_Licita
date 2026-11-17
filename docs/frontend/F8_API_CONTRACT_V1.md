# API F8 V1 — arquivos, versões e análise de guarda

**Prefixo:** /api/v1/companies/:companyId/files. Host local permitido + F1_RUNTIME_ENABLED=F8_RUNTIME_ENABLED=test_local_only + bindings D1/R2 de Miniflare obrigatórios; autenticação JWT Cloudflare Access RS256, sessão não revogada, tenant e ACL negativa inclusive no owner e na cadeia de pais; POST exige Origin da aplicação e Content-Type válido.

| Verbo | Caminho | Contrato |
| --- | --- | --- |
| GET/HEAD | /files?q=&limit=25&after=&type= | {items,nextCursor,limit,countVisible}, busca por nome e filtro, 50 por página, até 5000 docs consultados, nenhum ID de storage |
| GET/HEAD | /files/owners?type=licitacao | {items:[{id,label}]}; seletor de registros com autorização; tipos: licitacao, empenho, compra, envio, nota_fiscal, titulo_pagar, titulo_baixa, conta_receber, recebimento |
| GET/HEAD | /files/:id | {item,versions,owners,archiveCopyAvailable:false,r2DeletionAuthorized:false}; versão atual + histórico, hash/tamanho, localização sem chave interna |
| GET | /files/:id/content | bytes da versão atual confirmados SHA e tamanho, attachment octet-stream, no-store/nosniff |
| GET | /files/:id/versions/:versionId/content | bytes históricos íntegros com ACL por versão |
| GET/HEAD | /files/:id/versions/:versionId | ficha de versão específica |
| POST | /files/upload | corpo BINÁRIO com cabeçalhos x-doc-intent, x-doc-owner-type, x-doc-owner-id, x-doc-role, x-doc-type, x-doc-name, x-content-sha256, Content-Type, Content-Length. R7 uploadStreamToR2. |
| POST | /files/:id/versions/stream | corpo BINÁRIO com x-doc-intent, x-doc-expected-version, x-doc-name, x-content-sha256, Content-Type e Content-Length. CAS, read-back R2, journal e atualização append-only. |
| GET | /files/:id/versions/:versionId/archive-preview | ADMIN, R7 reviewArchiveEligibility com motivos legíveis, NÃO autoriza excluir R2 |
| POST | /files/:id/versions/:versionId/archive-copy | ADMIN + {intentId}. SEM adaptadores externos injetados, retorna 503. Nunca presume Google Drive/backup reais |
| GET/HEAD | /files/archive-attempts/:intentId | ADMIN, consulta estado do ledger R7 de tentativas de cópia |

**Invariantes:** tamanho 1–8.388.608 bytes, MIME application/pdf, application/xml, image/png, image/jpeg ou text/plain; SHA hex 64 chars lowercase. 201 criação, 200 replay/leitura, 400/401/403/404/405/409/413/415/503 erros. Sem URLs públicas, JWT/client secrets no corpo, render HTML no browser, R2.delete, rollback automático de blob externo ou backup falso. Query de listagem não entrega chave_r2/drive_file_id, e download sempre valida bytes. O front valida SHA novamente antes de disponibilizar download.

O comprovante de retenção com owner conta_receber e papel COMPROVANTE_CREDITO, tipo COMPROVANTE_RETENCAO, pode servir à F7 após R2/D1 local verificarem versão; a confirmação de imposto retido é ato ADMIN separado. A política de 24 meses após encerramento e 30 dias de sobreposição não autoriza expurgo sem restauração verificada. Nenhuma integração externa real foi testada.

[decisão](ADR_F8_DOCUMENTOS_ARQUIVO_V1.md) · [matriz F8](F8_TEST_MATRIX_V1.md) · [handoff](../../contexto/HANDOFF_F8_F9_20261108.md).


## Adendo de ativação produtiva controlada — rodada 098 (17/11/2026)

O cabeçalho histórico "Host local permitido / test_local_only" deste documento descreve a implementação anterior. A versão em `feat/f8-r2-gate-ativacao-controlada-20261117` adiciona um segundo gate de produção **opt-in**, sem modificar o A3 HML ou liberar Drive/backup/expurgo.

**Pré-condições PROD:** D1 `DB`, R2 `R2` (bucket privado exclusivo **`lunaris-licita-docs-prod`** com nome verificado em configuração operacional), `APP_ORIGIN=https://licita.lunaris.dev.br`, flags produtivas F1–F7 e `LICITA_PROD_F8_BUCKET=lunaris-licita-docs-prod`. `LICITA_PROD_F8_ENABLED` admite só dois valores: `f8_r2_read_only` (GET/HEAD, POST bloqueado) e `f8_r2_write_live` (upload/versionamento com todas as regras originais JWT/ACL/tenant/SHA/CAS). Flags inexistentes/incompletas, bucket ausente, HML híbrido ou origem divergente: **503 fail-closed**. A configuração `wrangler.jsonc` **não foi alterada** nesta rodada e portanto o PROD continua com F8 desabilitada por padrão.

| Verbo | Caminho novo | Contrato |
| --- | --- | --- |
| GET/HEAD | `/files/capabilities` | exige JWT Access, sessão válida, vínculo na empresa; `{mode:"local"\|"hml"\|"prod_read"\|"prod_write",writeEnabled,maxFileBytes:8388608,r2Private:true,driveEnabled:false,externalBackupVerified:false,archiveCopyEnabled:false,r2DeletionAuthorized:false}` |

**Atenção:** os metadados de capacidade não significam prova externa de backup ou conformidade. O cliente só mostra o formulário de anexação com `writeEnabled:true`, mas autorização autoritativa continua no servidor. `POST /files/:id/versions/:versionId/archive-copy` permanece **503 incondicional em PROD** mesmo que adaptadores sejam injetados por testes; versões não são apagadas. Read-only não concede método POST a qualquer usuário, inclusive ADMIN.

**Não implementados:** quota agregada automática de 10 GB, antivírus, Drive OAuth de produção, cópia independente/restauração, expurgo após temporalidade, importação do legado e homologação financeira remota. Ver [runbook F8](../operations/F8_PROD_R2_ACTIVATION_V1.md) e [rodada 098](../../contexto/rodadas/LICITA-ROD-20261116-098-f8-r2-ativacao-controlada.md).
