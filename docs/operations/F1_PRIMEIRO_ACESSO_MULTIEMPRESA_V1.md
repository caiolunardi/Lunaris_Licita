# F1 — Primeiro acesso Google e empresas independentes

## Objetivo e limite
Em 18/11/2026, o gestor confirmou que Lunaris DEV contém dados fictícios e a conta lunaris.licitacoes@gmail.com deve criar uma empresa operacional própria com dados reais, sem compartilhar a empresa de testes. A grafia @fgmail.com foi um erro de digitação; usar gmail.com. Não copiar nem excluir dados automaticamente.

## Implementação candidata
- GET /api/v1/account/enrollment: confirma acesso por JWT RS256 Cloudflare Access, verifica que o sujeito não está cadastrado e que o e-mail ASSINADO está autorizado por allowlist de produção. Sem e-mail ou papel escolhido pelo cliente.
- POST /api/v1/account/enrollment: cadastra somente a identidade autenticada, a nova empresa vazia, vínculo ADMIN exclusivo e evento de auditoria em uma transação D1 batch.
- POST /api/v1/companies: usuário já cadastrado e administrador de alguma empresa pode criar uma empresa independente, sem copiar dados, limitado a 10 vínculos ativos; idempotência por intentId.
- PATCH /api/v1/me/profile: muda apenas nome de exibição do sujeito autenticado; nunca e-mail, emissor, subject ou papéis.
- Página Identidade e acesso: formulário Cadastrar minha empresa para primeiro acesso permitido, Criar empresa separada para ADMIN e Salvar meu perfil para usuários verificados.
- Somente no host PROD exato, mediante a flag LICITA_PROD_ACCOUNT_MANAGEMENT_ENABLED=accounts_v1 no wrangler.jsonc. Não modifica HML, Google OAuth, Drive ou banco remoto.

## Operação depois de testes e merge
1. Confirmar no Cloudflare Zero Trust > Access > Applications que lunaris.licitacoes@gmail.com pode entrar no domínio licita.lunaris.dev.br, preferencialmente via Google, sem liberar qualquer endereço indiscriminadamente.
2. No Worker lunaris-licita (PROD), adicionar variável LICITA_PROD_SELF_SERVICE_EMAILS com valor exato lunaris.licitacoes@gmail.com. Pode ser tipo Secret. Vários e-mails no futuro podem ser separados por vírgulas; no máximo vinte.
3. Publicar Worker apenas após testes e revisão, confirmando versão da implantação. A flag de habilitação será publicada pelo wrangler.jsonc, e o novo cadastro ficará bloqueado até a allowlist estar configurada.
4. Abrir licita.lunaris.dev.br/identidade com Cloudflare Access logado como lunaris.licitacoes@gmail.com, completar nome de exibição e nome real da empresa. Não conectar pela conta do gestor.
5. Conferir que cada conta visualiza somente suas empresas e que APIs de empresa alheia devolvem 403. Validar permissões de ADMIN da operadora.
6. Na empresa operacional, autorizar Google Drive da operadora e escolher pasta separada. A conexão Drive da Lunaris DEV permanece associada à empresa de testes.
7. Só depois testar F8 documentos, notificações F9, importação F11 e eventual limpeza segura dos dados fictícios de PROD.

## Gates de aceite
- No clone local com branch PR #61 selecionada: **node tools/f1-primeiro-acesso-check.mjs**. O script executa todos os gates abaixo, detecta Python 3 no Windows e não usa Wrangler nem faz deploy.
- node --test web/tests/f1-account-management.test.mjs
- node --test web/integration/f1-account-d1.test.mjs
- npm --prefix web/ui run check
- O cadastro só fica ativo se **AMBAS** as configurações existirem em PROD: flag versionada LICITA_PROD_ACCOUNT_MANAGEMENT_ENABLED=accounts_v1 e variável Cloudflare LICITA_PROD_SELF_SERVICE_EMAILS (não versionada).
- Necessário comprovar execução local, testar bloqueios e revisar diff antes de merge/deploy. Nenhuma alteração no D1 PROD é feita por este PR.

## Segurança
Todo cadastro depende do e-mail assinado por Cloudflare Access, não de valores enviados pelo frontend. Não divulgar JWT, IDs sensíveis, segredos ou backups em capturas. A allowlist é provisória; convites e aprovação de contas podem ser melhorados para a comercialização futura.
