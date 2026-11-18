# LICITA-ROD-20261118-108 — Criar pasta Google Drive no painel F8

## Evidência e demanda
- Operador concluiu OAuth Google real em PROD; tela `Configurações > Gerenciar armazenamento Google Drive` mostrou **Conta Google conectada — Autorizada**.
- Após ajuste de restrições da Google Picker API Key, o seletor `Escolha a pasta do Lunaris Licita` passou a listar pastas reais. Nenhuma seleção persistida foi comprovada na última captura.
- Solicitação: criar pasta nova sem abrir o Drive em outra aba; a interface nativa do Picker não oferece a ação personalizada.

## Implementação candidata — PR #60
- `web/ui/src/tools/DriveStoragePanel.tsx`: **Criar nova pasta**, nome editável (padrão `Lunaris Licita`), confirmação explícita **Criar e selecionar pasta**; disponível somente a ADMIN com conexão validada e nenhuma pasta já selecionada.
- `web/ui/worker/f8-drive-storage.mjs`: `POST /api/v1/companies/:company/storage/create-folder` com JWT Cloudflare Access, sessão ativa, papel ADMIN, origem e corpo estritos; HML exige prefixo TESTE.
- `web/ui/worker/f8-drive-service.mjs`: cria folder no Drive raiz da conta autorizada (API `files.create`, mime `application/vnd.google-apps.folder`, scope `drive.file`) e reutiliza a validação Google/capabilities + CAS D1 de `chooseFolder`. Bloqueia nomes inválidos, versão desatualizada e criação se já existe pasta. Em estado de resultado incerto, **não executa retry nem delete**; operador pode conferir/selecionar manualmente.
- Testes Node em `web/tests/f8-drive-service.test.mjs` e UI React em `web/ui/src/tools/DriveStoragePanel.test.tsx`: sucesso, autorização/seleção, negativos e falha de rede.

## Estado e próximas ações
- PR #60 aberto; **testes Node/TS/Vitest/build ainda NÃO executados no Windows**, apenas sintaxe JS do código e testes verificada estaticamente. Nenhuma publicação Cloudflare ou alteração D1/segredo foi executada por esta rodada.
- Rodar `node --test web/tests/f8-drive-service.test.mjs` e `npm --prefix web/ui run check` na branch candidata. Corrigir qualquer falha antes de merge/deploy.
- Implantar F8 UI/backend somente após testes PASS. Não ativar `LICITA_PROD_F8_DRIVE_ENABLED` nem F9 email externo ou Gabi.
- Alternativa imediata sem deploy: criar pasta diretamente em `drive.google.com` com a conta depositária, fechar/reabrir Picker e selecionar pasta existente.
- Após uso real, confirmar D1 `f8_drive_conexoes.pasta_id/pasta_nome` via interface, sem expor tokens.
