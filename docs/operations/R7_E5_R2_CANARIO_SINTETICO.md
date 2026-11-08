# R7 E5 — prova sintética real do R2 HML: execução supervisionada

**Situação: código preparado, NÃO publicado.** Objetivo: validar operações reais de escrita, leitura, SHA-256 e exclusão de um único objeto 100% fictício, no bucket HML privado, sem tocar D1, Drive ou arquivos reais.

**Antes:** CI verde na PR #19; conferir Worker lunaris-licita-hml, Access All traffic / Administradores HML, bindings DB para lunaris-licita-hml e R2 para lunaris-licita-hml-anexos. Salvar o código original web/src/hml/index.mjs para rollback. Não usar o manifest fictício de tests/ para deploy; não alterar main nem outros Workers.

**Operação:**
1. Copiar todo o conteúdo de web/src/hml/r2-synthetic-canary.mjs para Edit code SOMENTE do Worker lunaris-licita-hml. Conferir nome e Access; publicar temporariamente.
2. Em navegador com Google autorizado, acessar https://lunaris-licita-hml.lunarisgestaodetrafego.workers.dev/__hml/r2-prova . A página apresenta um botão; GET não faz escrita.
3. Clicar uma única vez em "Executar prova controlada de R2". Isso envia POST same-origin, grava um pequeno objeto fictício com chave aleatória, verifica bytes/hash e o exclui verificando a ausência.
4. **Esperado:** HTTP 200 e JSON storage=lunaris-licita-hml-anexos, bytes_verified=true, sha256_verified=true, cleanup=confirmed.
5. Se receber HTTP 503 r2_verification_failed, prova NÃO passou (mas limpeza foi confirmada). Se r2_cleanup_unverified, **parar sem repetir** e usar apenas a cleanup_key devolvida para remover manualmente o objeto de teste no bucket HML e atestar ausência. Não tocar em objetos de outros prefixos.
6. Conferir / e /api/boletos seguem HTTP 503, Access All traffic ativo, bucket sem URL pública.
7. **Rollback obrigatório:** restaurar o código original web/src/hml/index.mjs e publicar apenas Worker HML. Acessar /__hml/r2-prova e /, ambos devem responder HTTP 503 com hml_not_ready. Registrar capturas sem emails, tokens ou IDs de sessão.

**Gate R2_HML_SINTETICO_WRITE_READ_DELETE=PASS** somente após prova remota, cleanup confirmado e rollback 503. Isso não valida anexos documentais completos, Drive, backup/restauração ou E6.

Fontes: https://developers.cloudflare.com/r2/api/workers/workers-api-reference/ e https://developers.cloudflare.com/workers/configuration/cloudflare-access/ .
