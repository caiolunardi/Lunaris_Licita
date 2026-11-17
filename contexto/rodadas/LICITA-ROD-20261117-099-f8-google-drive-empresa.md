# LICITA-ROD-20261117-099 — F8 Google Drive por empresa

- **ID:** LICITA-ROD-20261117-099
- **Sistema:** licita
- **Protocolo:** context/v1
- **Estado da rodada:** PREPARADA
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

## Evidências e pendências

- O operador comprovou 4/4 Playwright na branch anterior F8 R2. Isso não valida a nova implementação Drive.
- Não há prova de execução de Node/Vitest/build/Playwright da nova branch nem integração live Google; esses gates ficam ABERTOS.
- Nenhum binding, secret, wrangler.jsonc, banco remoto, bucket, deployment ou arquivo real foi alterado.
- O Drive não é backup independente; quota, restauração .licita, gestão de falhas de acesso, antivírus, retenção física e E5/E6 continuam pendentes.
- A implantação exige configuração Google Cloud, secrets Cloudflare e migration 0014 supervisionada por mudança separada.

## Retomada

1. Validar testes do novo HEAD no Windows e corrigir qualquer falha; não declarar PASS por inferência.
2. Verificar context/v1 e PR; separar merge de ativação.
3. Seguir docs/operations/F8_DRIVE_EMPRESA_IMPLANTACAO_V1.md para gates OAuth, Picker, D1 HML e liberação humana.
4. Concluir F9/F10 e depois auditorias R7 E5/E6, migração legado e LUX transversal.
