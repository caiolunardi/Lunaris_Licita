# LICITA-ROD-20261118-109 — Primeiro acesso seguro e multiempresa

**Objetivo:** permitir que a operadora entre com seu próprio Google (lunaris.licitacoes@gmail.com), crie identidade e empresa operacional isoladas dos registros fictícios do gestor, e use o sistema para dados reais.

**Estado real:** código implementado em branch e protegido por allowlist; sem testes reais executados, sem merge, sem deploy, sem gravações em D1 PROD. A conta Google da operadora já está autorizada para Drive na empresa DEV, mas deve ser configurada novamente para sua empresa operacional porque conexões Drive pertencem à empresa. A empresa DEV não deve ser atribuída à operadora.

**Alterações:** novo worker f1-account-management.mjs com GET/POST enrollment, POST companies, PATCH profile; valida JWT Cloudflare Access, e-mail assinado na allowlist, criação de conta/empresa/ADMIN/auditoria em batch D1; controles de host, Origin, campos e permissões; novos formulários no IdentityPage, controle em session.ts e callback no App.tsx. Flag accounts_v1. Testes Node, Miniflare D1 local e UI criados.

**Gates:** node --test web/tests/f1-account-management.test.mjs; node --test web/integration/f1-account-d1.test.mjs; npm --prefix web/ui run check; inspecionar fluxo Access, sem 403 promovido indevidamente; testar isolamento com contas distintas. Somente depois promover branch, fazer deploy e configurar LICITA_PROD_SELF_SERVICE_EMAILS.

**Atenção:** não configurar conta lunaris.licitacoes@fgmail.com (grafia errada). Usar exatamente lunaris.licitacoes@gmail.com. Não apagar dados fictícios ou habilitar migração F11 antes de aceitar provisionamento e isolamento.
