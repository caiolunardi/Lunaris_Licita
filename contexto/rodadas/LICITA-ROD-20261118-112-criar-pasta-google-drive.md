# LICITA-ROD-20261118-112 — Criar pasta Drive no Licita, fora do Google Picker

**Evidência:** após merge e publicação da sidebar recolhível, o usuário mostra o Picker Google listando pastas do Drive na Lunaris DEV e pede opção para criar pasta dentro dessa janela.

**Limite externo:** a janela Picker é hospedada pelo Google, sem extensão de botão de gerenciamento de pastas pelo aplicativo. A Drive API permite criar pasta; a alternativa visual próxima é botão próprio na seção F8 do Licita. Não injetar scripts ou controles na janela Google.

**Implementação candidata:** antiga PR #60 foi baseada em main anterior e está desatualizada; rebased funcionalidade seletivamente sobre a main mais recente `cf207648` em branch `feat/f8-create-folder-current-20261118`, com novos endpoints, UI, teste React e serviço Node, rodando sob os guardrails F8 atuais. Não modificar arquivo histórico, banco ou migrações.

- `POST /api/v1/companies/:id/storage/create-folder`: somente sessão CF Access válida, ADMIN da empresa, origem validada, nomes limitados (HML prefixo TESTE), conexão Drive já autorizada e versão correta.
- Drive `files.create` cria pasta na raiz do Drive da empresa (conta autorizada), `chooseFolder` valida `canAddChildren` e atualiza pasta no D1 de modo versionado; sem mover/apagar pastas antigas.
- Resultado de criação incerto não é repetido automaticamente; usuário confere pasta no Drive e, se criada, a seleciona pelo Picker.
- UI: **Criar nova pasta**, nome/confirmar/cancelar, estados de erro e sucesso e instrução de uso, ao lado de Selecionar pasta. Não dentro do iframe/pop-up Google.
- Script local `node tools/f8-create-folder-check.mjs` testa backend e frontend, sem operação remota, e verifica uploads F8 não habilitados.

**Cautela:** o login do Licita não escolhe automaticamente a conta de armazenamento. A Lunaris DEV foi antes conectada ao Drive `lunaris.licitacoes@gmail.com`, conforme OAuth anterior; reautorizar com a conta própria do gestor se quiser separar o depositário da DEV, desde que a proteção de acervo permita. Não confundir isolamento D1 por empresa com isolamento da conta Google depositária.

**Gates:** Node testes F8, TS/Vitest/build e orçamento frontend no clone Windows. Somente após PASS merge/deploy, sem migration nem F11. Próxima frente depois de aceite: importador integral das planilhas e documentos da empresa real da operadora.

## Execução real e correção dos testes — 18/11/2026

- Usuário executou `node tools/f8-create-folder-check.mjs` com Node v24.18.0 e PowerShell 5.1. **13/16 testes F8 existentes passaram.**
- 3 falhas surgiram exclusivamente na recém-adicionada bateria de criação de pasta, por mock incorreto: o teste de sucesso contava o refresh token OAuth (também HTTP POST) como tentativa de criar pasta; os testes negativos lançavam erro no POST legítimo de token antes de exercitar stale-version e falha incerta.
- **Commit 053e626** ajustou apenas `web/tests/f8-drive-service.test.mjs`, identificando endpoints pela URL; conta os 2 refresh tokens legítimos, exige exatamente 1 `files.create`, confirma 1 UPDATE CAS no D1 e restringe falha de rede simulada ao Google `files.create`.
- Backend produtivo, frontend, D1 e Cloudflare **não alterados pela correção**.
- **PENDENTE:** repetir `node tools/f8-create-folder-check.mjs` com HEAD atualizado da PR #64, validar frontend TS/Vitest/build e só depois fazer merge/deploy.
