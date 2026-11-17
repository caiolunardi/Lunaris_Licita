# LICITA-ROD-20261117-099 — F8 Google Drive por empresa

- **ID:** `LICITA-ROD-20261117-099`
- **Sistema:** `licita`
- **Protocolo:** `context/v1`
- **Estado da rodada:** `PREPARADA`
- **Data:** 17/11/2026
- **Branch:** feat/f8-drive-por-empresa-20261117
- **Base Git:** candidato PR #49, commit a7bfbc7
- **Natureza:** implementação de código e documentação, sem acesso ao Google, D1 remoto, migration, secret ou deploy.

## Decisão do gestor

Google Drive selecionado pela empresa é armazenamento principal; Cloudflare D1 conserva dados e metadados. R2 deixa de ser obrigatório. Um ADMIN conecta OAuth da empresa em Configurações, seleciona pasta no Picker e as versões são enviadas/baixadas pelo Worker. Backup dos dados SOMENTE daquela empresa (.licita possível) e restauração automática ficam para fase posterior.

## Implementado

- Migration 0014 aditiva: vínculo por empresa, versão CAS, cifra AES-256-GCM de refresh token, state OAuth hasheado, PKCE S256, ator e expiração.
- web/ui/worker/f8-drive-service.mjs: OAuth offline Drive, validação Google da pasta, API de upload/download e SHA.
- web/ui/worker/f8-drive-storage.mjs: callback e endpoints de status, início OAuth, token Picker autorizado e confirmação de pasta; Access/ADMIN/sessão obrigatórios.
- web/ui/worker/f8-drive-documents.mjs: novas versões e anexos com localizações DRIVE verificadas por SHA, preservando journal, ACL, idempotência, CAS e ausência de delete.
- f8-files.mjs e index.mjs: Worker escolhe o provedor apenas com flags distintas e capacidade autenticada. R2 local/HML e F6/F7 permanecem isolados.
- web/ui/src/tools/DriveStoragePanel.tsx e SettingsTool.tsx: configuração por empresa com Picker; backup futuro indicado, não implementado.
- web/tests/f8-drive-service.test.mjs: casos isolados de crypto, escopo de host, folder e bytes. O teste de R2 que falhou anteriormente foi adaptado SOMENTE na ponte de stream Node→Miniflare.

## Evidências de execução local recebidas em 17/11/2026

O operador enviou log da branch F8 Drive no Windows, após git status limpo, fetch e checkout. Os testes foram executados no HEAD inicialmente apresentado na PR #50 (`f213422d1d207af9e7286d5f1627a27736bcde64`).

- Node Drive/gates: **14/14 PASS**.
- F8 Miniflare (incluindo regressão do teste R2 anterior): **17/17 PASS**.
- Regressão F6+F7 Miniflare: **37/37 PASS**.
- UI Vitest: **80/80 PASS**, 19 arquivos.
- TypeScript/Vite e orçamento de bundle: **PASS**.
- Playwright Chromium F8: **4/4 PASS** (390px, 768px, 1280px e cenário fail-closed).
- Verificador editorial context/v1: **FALHA com 205 achados**; grande parte em arquivos históricos, além de erros verificáveis nos metadados da rodada 099 e referência à última rodada no STATUS, corrigidos nesta atualização. Não afirmar zero erros editoriais sem rerodada.

Conclusão: **152 testes funcionais aprovados e build válido localmente**, mas isso não demonstra autorização OAuth Google real, Picker, upload em conta Drive real, migration D1 PROD ou backup independente. Nenhuma escrita ou deploy remoto foi realizado.

## Evidências e pendências

- O operador comprovou 4/4 Playwright na branch anterior F8 R2. Isso não valida a nova implementação Drive.
- A prova local de Node/Vitest/build/Playwright foi recebida e passou no HEAD f213422d; **OAuth Google/Picker e integração real com Drive seguem sem homologação**, assim como migrations e deploy.
- Nenhum binding, secret, wrangler.jsonc, banco remoto, bucket, deployment ou arquivo real foi alterado.
- O Drive não é backup independente; quota, restauração .licita, gestão de falhas de acesso, antivírus, retenção física e E5/E6 continuam pendentes.
- A implantação exige configuração Google Cloud, secrets Cloudflare e migration 0014 supervisionada por mudança separada.

## Retomada

1. Preservar as provas locais do HEAD testado; se o código mudar, reavaliar o impacto da mudança antes da integração.
2. Verificar context/v1 e PR; separar merge de ativação.
3. Seguir docs/operations/F8_DRIVE_EMPRESA_IMPLANTACAO_V1.md para gates OAuth, Picker, D1 HML e liberação humana.
4. Concluir F9/F10 e depois auditorias R7 E5/E6, migração legado e LUX transversal.
