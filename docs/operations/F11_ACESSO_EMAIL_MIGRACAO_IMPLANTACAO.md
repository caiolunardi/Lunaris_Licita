**ATUALIZAÇÃO IMPORTADOR:** código candidato implementado em PR #51. Runbook específico vigente: [F11_IMPORTADOR_LEGADO_V1.md](F11_IMPORTADOR_LEGADO_V1.md). O texto antigo abaixo descreve decisões pré-implementação; nenhuma gravação remota foi feita.

# F11 — Login Google via Cloudflare Access, e-mails e migração

**Decisão atual (17/11/2026):** uso privado da operadora `lunaris.licitacoes@gmail.com`, somente login Google com Cloudflare Access. Nenhum cadastro, convite, senha ou gerenciamento SaaS próprio. PR #51 em draft, sem deploy.

## Primeiro acesso sem cadastro próprio

1. Cloudflare Access da aplicação **de produção** deve permitir exclusivamente os e-mails autorizados, incluindo `lunaris.licitacoes@gmail.com`. Manter a política restrita (nunca Everyone) e teste de login Google na aplicação correta.
2. Confirmar no D1 PROD qual `empresa_id` existente receberá os registros da planilha. Não adivinhar a empresa pelo domínio do e-mail e não usar empresas de teste HML.
3. Variáveis somente no Worker PROD, **após os testes**:
   - `LICITA_SINGLE_OPERATOR_ACCESS_ENABLED=single_google_operator_only`
   - `LICITA_SINGLE_OPERATOR_EMAIL=lunaris.licitacoes@gmail.com`
   - `LICITA_SINGLE_OPERATOR_COMPANY_ID=UUID_DA_EMPRESA_REAL_VERIFICADO` (placeholder para o runbook, não inserir literalmente)
4. Em `GET /api/v1/me`, o servidor valida JWT Access RS256, `iss`, `aud`, `sub`, prazo e revogação; após isso, faz `ensureSingleOperatorAccess`, criando **somente a referência interna** `usuarios`/`usuarios_empresas` da operadora na empresa preconfigurada, com ADMIN e auditoria. A operadora vê diretamente sua empresa. Nada de formulário de senha ou convite.
5. Revogação/inativação não é reaberta; contas com email duplicado e outro subject não são importadas silenciosamente. A associação ao tenant continua no D1 por integridade e isolamento.
6. Nenhuma migration nova de convites é necessária: a migration 0015 do protótipo foi removida da PR. Não aplicar 0015.

## E-mail e migração (frentes separadas)

Notificações reais: `Cloudflare Email Service` com domínio remetente verificado, binding `EMAIL`, flags `LICITA_PROD_F9_ENABLED`, `LICITA_PROD_EMAIL_ENABLED`, `LICITA_PROD_EMAIL_CRON_ENABLED`, `LICITA_EMAIL_FROM` e cron `*/5 * * * *`. Configurações → Avisos administra destinatários, dias, horários e ativação. Flags e provedor **não configurados em produção**. Resumo só de contas conferidas; estado INCERTO não reenvia automaticamente. Sem Gemini.

Migração da planilha: contrato de 21 abas, 350 campos, agora 470 registros em prévia pontual e 17 referências a anexos. Destino é a **empresa** associada ao login Access da operadora, nunca a conta Google em vez de empresa D1. Fazer importador idempotente/relacional, dry-run, reconciliação financeira e de FK, importação do histórico sem replay e prova de leitura de anexos; congelar origem só no cutover. Fonte Google Sheets permanece editável e não foi escrita. Snapshot privado não deve entrar no Git.

**Bloqueios antes de qualquer produção:** testes PR #51, confirmação `empresa_id`, Access Allow restrito, backup PROD/restauração, importador real completo, reconciliação e verificação de envio único por e-mail. Não tocar banco PROD apenas para cadastrar o Google antes do gate e backup.
