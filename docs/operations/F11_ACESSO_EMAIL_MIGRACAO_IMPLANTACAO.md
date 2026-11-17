# F11 — Acesso da operadora, e-mails reais e migração

**Status**: candidato PR #51 (stacked sobre #50), sem merge/deploy, migration 0015 remota ou emails reais.

## Acesso
- D1 vincula dados a `empresa_id`, não ao Gmail individual. A operadora usa login Google próprio.
- Cloudflare Access deve permitir a conta da operadora. Depois, ADMIN da empresa aprovada cria convite no menu Equipe; hash SHA-256 do código, prazo 7 dias. Aceite em Identidade verifica JWT Access com mesmo email do convite. Papel ADMIN pode ser concedido por ADMIN autenticado.
- Aplicar `migrations/0015_f11_convites_empresa.sql` apenas após backup, ensaio e confirmação do D1 PROD; não executar migrations 0001–0013. Flag de runtime `LICITA_PROD_F11_INVITES_ENABLED=f11_invites_live`, inicialmente AUSENTE.

## E-mails
- Backend Cloudflare Email Service nativo `env.EMAIL.send({to,from,subject,text})`; exige domínio remetente verificado no Cloudflare (o Gmail da operadora é conta de login/destinatário, não remetente presumido).
- Binding `send_email` nome `EMAIL` e lista restrita de `allowed_sender_addresses` somente depois de verificação.
- Flags independentes no Worker correto: `LICITA_PROD_F9_ENABLED=f9_tools_live`, `LICITA_PROD_EMAIL_ENABLED=email_notifications_v1`, `LICITA_PROD_EMAIL_CRON_ENABLED=email_cron_v1`, `LICITA_EMAIL_FROM` remetente verificado. NÃO estão ligadas.
- Cron Cloudflare `*/5 * * * *` (NÃO instalado nesta PR). Times/Dias/fuso America/Sao_Paulo configuráveis em **Configurações → Avisos**, com destinatários e ativo/pausado. Limites iniciais 20 empresas ativas e 20 destinatários por empresa; no máximo 3 slots/dia. Antecedência e até 50 contas abertas verificadas.
- Protocolo `RESERVADO` → `INCERTO` antes de chamar provedor → `ENVIADO` após aceite explícito. No timeout/erro: permanece INCERTO e NÃO reenviar automaticamente. Nenhum email sem opt-in/ativação/admin.
- Provedor tem quotas e regras de plano próprias; revisar custos antes de ativar. Fontes https://developers.cloudflare.com/email-service/api/send-emails/workers-api/ e https://developers.cloudflare.com/email-service/configuration/send-bindings/ .

## Migração (ainda NÃO implementada até a inserção D1)
1. Confirmar empresa alvo PROD e acesso efetivo da operadora.
2. Capturar snapshot final das 21 abas/350 campos sob autenticação; validar IDs e hashes sem imprimir PII. Mudanças na planilha exigem delta final.
3. Construir/importar conversores com `lotes_migracao`, `migracao_referencias`, `migracao_itens`: idempotência, campos legados, centavos, tipos, FK, erros explícitos. Ensaiar offline antes de D1 PROD.
4. Ordem de dependências: órgãos/fornecedores → licitações/itens → empenhos/compras/envios/notas → títulos/recorrências/recebimentos. Histórico, Operacoes e NotificacoesEnvios entram **como evidência não executável**, sem replays.
5. Arquivos legados: autorização específica de acesso ao Drive de origem; `drive.file` sozinho NÃO autoriza varrer todos os arquivos antigos. Copiar bytes com SHA-256, não apagar original. F8 PR #50 ainda requer OAuth real e migration 0014.
6. Comparar contagens, saldos e situações; sanar exceções; fazer freeze da planilha e delta; cortar sobreposição somente após aprovação da operadora.

## Gabi
Retirada da UI e do router ativo da branch; nenhum endpoint novo chama Gemini. Gabi congelada, sem custo de IA.

## Gate de aceite
Testes atuais adicionais ainda NÃO foram executados. Falta Node/Miniflare/Vitest/build, revisão de PR, deploy controlado, login real, binding e cron de email, importador transacional, conciliação e prova operacional. Não promover a produção apenas com testes unitários.
