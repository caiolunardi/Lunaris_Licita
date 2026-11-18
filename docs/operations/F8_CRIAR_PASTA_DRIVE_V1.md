# F8 — Criar pasta Google Drive pela interface do Licita (V1)

## Demanda e limite técnico
Em 18/11/2026, o gestor aprovou a sidebar recolhível (PR #63, merge main cf20764) e mostrou o Google Picker aberto na empresa Lunaris DEV. Solicitou criar uma pasta de Drive **sem sair do seletor**. O Picker é UI hospedada no Google e não oferece customização de um botão próprio de criação. A alternativa segura é disponibilizar o botão **Criar nova pasta** imediatamente ao lado do **Selecionar pasta**, no próprio painel Configurações > F8, com confirmação e seleção automática. A pasta é criada na RAIZ do Google Drive já autorizado àquela empresa, não em subpastas escolhidas no Picker. Nenhuma pasta ou documento existente é movido.

## Implementação rebaseada
Este trabalho aproveita o código candidato anterior PR #60 (que havia ficado desatualizado com o avanço do F1/sidebar) sobre o HEAD atual da main. Mantém intacto o fluxo original de Google Picker, OAuth, D1 e API de upload.

- UI `web/ui/src/tools/DriveStoragePanel.tsx`: botão **Criar nova pasta** para ADMIN com Drive conectado sem pasta ainda configurada, nome editável (padrão `Lunaris Licita`; HML exige `TESTE - `), confirmação **Criar e selecionar pasta**, cancelar, feedback de erros e de sucesso.
- Backend `POST /api/v1/companies/:empresa/storage/create-folder`: token Cloudflare Access obrigatório; sessão não revogada; papel ADMIN da empresa alvo; origem validada; JSON somente `name` e `expectedVersion`; HML exige empresa e nomes sintéticos.
- Drive API `files.create` com MIME de pasta e `drive.file`, na raiz da conta autorizada (sem `parents`); valida IDs e nome, confirma gravabilidade usando `chooseFolder` e faz atualização de pasta no D1 CAS com versão.
- Protege contra nomes inválidos, tentativa sobre pasta já configurada, versão antiga; caso resposta de criação seja incerta, **não tenta recriar** e instrui operador a procurar pasta no Drive antes de repetir.
- UI e tests Node em `web/ui/src/tools/DriveStoragePanel.test.tsx` e `web/tests/f8-drive-service.test.mjs`.
- Não habilita `LICITA_PROD_F8_DRIVE_ENABLED`, não altera flags F9, Gemini/Gabi, não muda schema nem dados reais.

## Atenção ao contexto de contas
- `Lunaris DEV` e a empresa da operadora têm IDs e configurações de pasta distintos. A autorização do Drive é por **empresa**, não necessariamente a conta usada para login do Licita.
- A conta Google atualmente autorizada na DEV pode ser a conta operacional da esposa, conectada anteriormente. Se o gestor quer armazenamento de testes independente, precisa **Reautorizar Google Drive com a própria conta Google**, respeitando restrições existentes de troca de conta quando há acervo. A criação de uma pasta não troca a identidade depositária do Drive.
- A conexão Drive e os tokens anteriores não são apagados neste PR.
- O botão de criação é desabilitado se já há pasta selecionada; alteração de pasta continua via **Selecionar pasta**. Não automatizar migrações entre arquivos/pastas existentes.

## Gates
- No Windows: `node tools/f8-create-folder-check.mjs`. Este executa testes Node F8, TypeScript/Vitest/build/budget do frontend e faz preflight da config sem qualquer deploy, Google externo ou D1 remoto.
- Após PASS: merge à main, `git pull --ff-only origin main`, `npm --prefix web/ui run build`, `npx wrangler deploy` e revisar na interface F8 da empresa de testes.
- Confirmar novo nome, pasta vinculada, usuário autenticado e isolamento da empresa operadora.
- Migração real F11 permanece pendente de importador, reconciliação e documentação; não iniciar importação como parte desta alteração.

## Referências públicas
- Google: `https://developers.google.com/workspace/drive/picker/guides/web-picker` — Picker para seleção, não gerenciamento de arquivos.
- Google: `https://developers.google.com/workspace/drive/api/guides/folder` — pasta por Drive API `files.create`.
