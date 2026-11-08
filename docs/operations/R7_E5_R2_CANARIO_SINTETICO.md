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

## Correção do POST de formulário — 08/11/2026

**Evidência real:** GET `/__hml/r2-prova` exibiu a página de teste (canário publicado no Worker HML, Access funcionando). Ao clicar no botão, a navegação POST respondeu **HTTP 403** com `{"error":"same_origin_required"}`. O controle de `Origin` ocorre **antes** de `runProbe(env.R2)`; **nenhum objeto foi escrito, lido ou apagado pelo canário nessa tentativa**. Não é evidência de defeito no bucket.

**Causa identificada por revisão de código e comportamento de navegador:** o canário enviava `Referrer-Policy: no-referrer`, que pode fazer envios HTML POST em modo de navegação emitirem `Origin: null`, rejeitado pelo controle exato `request.headers.get("origin") !== url.origin`. Referência MDN: https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Referrer-Policy#effect_on_the_origin_header .

**Remediação mínima e segura:** alterar SOMENTE o header de resposta do canário para `Referrer-Policy: same-origin`. Isso preserva o cabeçalho Origin correto em POST originado pela própria página, sem vazar Referer para sites externos; **a checagem estrita de Origin continua intacta**. CI agora garante header da página GET e negação de POST com `Origin: null`, ausente ou externo, além do POST válido e da limpeza sintética. Evitar workarounds que removam a checagem de origem.

**Próxima execução, somente após CI verde:** no Worker `lunaris-licita-hml` (não no Worker produtivo), substituir o canário pelo arquivo versionado atualizado (ou modificar exatamente o header de resposta e conferir o código), publicar apenas em HML, recarregar a página GET do formulário (não reutilizar a aba com o formulário antigo), clicar **uma única vez**, inspecionar HTTP e JSON. Em caso de sucesso registrar o resultado e **restaurar imediatamente o entrypoint original 503**. Se houver qualquer outro 403 ou erro de limpeza, não repetir: coletar apenas código/status, preservar Access e inspecionar a causa.

## Resultado remoto comprovado; rollback ainda obrigatório (08/11/2026)

Captura após correção da política de origem mostra o JSON de sucesso do canário R2 com `storage=lunaris-licita-hml-anexos`, `mode=synthetic_ephemeral_write_read_delete`, `bytes_verified=true`, `sha256_verified=true`, `cleanup=confirmed`. A execução do canário é: `R2.put` de bytes fictícios sob chave aleatória, `R2.get`, SHA-256, `R2.delete` e `R2.get` confirmando ausência; o ramo de sucesso só é atingido se tudo isso passar. O código HTTP 200 é o previsto, mas não está mostrado na captura. **Ainda não encerrar o gate**, pois `/__hml/r2-prova` permanece habilitada até retornar ao entrypoint fail-closed original. **Próximo ato obrigatório: restaurar `web/src/hml/index.mjs` e comprovar HTTP 503 em `/__hml/r2-prova` e em `/` com Access/bindings intactos.** Não repetir POST nem incluir arquivos reais.

## Aceite final do gate e rollback confirmado (08/11/2026)

A captura do canário real confirmou `storage=lunaris-licita-hml-anexos`, `mode=synthetic_ephemeral_write_read_delete`, `bytes_verified=true`, `sha256_verified=true`, `cleanup=confirmed`. Após a prova, **o operador restaurou o código fail-closed**; screenshot da **mesma rota** mostra `GET 503 (Service Unavailable)` e `{"error":"hml_not_ready"}`. **`R2_HML_SINTETICO_WRITE_READ_DELETE=PASS`** apenas para um objeto fictício efêmero. Não repetir prova nem manter página de teste ativa. Proteção Access All traffic e bindings HML tiveram evidências anteriores; não houve captura adicional deles após o rollback. Ainda faltam documento/ACL real, D1 financeiro sintético, Drive e backup/restore, 58 contratos E2E e E6. O Worker HML continua intencionalmente indisponível na rota de teste.
