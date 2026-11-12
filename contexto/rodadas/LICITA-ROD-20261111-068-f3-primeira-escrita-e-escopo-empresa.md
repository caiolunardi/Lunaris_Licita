# LICITA-ROD-20261111-068 — F3 primeira escrita visível e segregação por empresa

- Data da evidência: 2026-11-11 (horário de São Paulo).
- Origem: captura do responsável da tela produtiva `/contas-pagar`; empresa selecionada `Lunaris DEV`.
- Estado: **SUCESSO DE ESCRITA INDICADO PELA UI E REGISTRO VISÍVEL; PERSISTÊNCIA APÓS F5 E REFLEXO MENSAL AINDA NÃO COMPROVADOS**.

## Evidência recebida

Screenshot mostra mensagem `Compromisso registrado e auditado no D1 autorizado.` e linha `Lunaris DEV`, descrição `chat GPT`, vencimento `2026-11-15`, valor `R$ 100,00`, situação `Em aberto`, ação `Abrir ficha`. Esta evidência suporta **submissão com sucesso indicado pelo frontend e listagem imediata**. O usuário **ainda não informou** recarregamento F5 do registro financeiro, consulta SQL independente, impacto no resumo `/financeiro`, registro/undo de pagamento ou auditoria negativa. Não declarar testes não realizados.

## Resposta à dúvida sobre nova conta da esposa

O desenho de segregação é **por empresa, não por conta Google**. Conferência do código:
- `web/src/r7/security.mjs`, `requireCompanyRole`: consulta vínculo ativo `usuarios_empresas`, empresa ativa e papel autorizado com `companyId`, identidade Access assinada.
- `web/ui/worker/f1-identity.mjs`: `GET /me` procura usuário previamente cadastrado no D1 por `access_issuer/access_subject` e devolve `403` se não existir; `/companies` lista só vínculos ativos. O simples login Google **não provisiona** empresa/usuário/vínculo nem cria banco autônomo.
- `web/ui/worker/f2-cadastros.mjs` filtra registros com `empresa_id=?` e cria dados associados ao ID da empresa do contexto autorizado.
- `web/ui/worker/f3-finance.mjs`: listagem de títulos usa `t.empresa_id=?` junto de ACL, criação inclui `empresa_id` vindo do contexto da operação, protegida por vínculo e transação/auditoria.

Conclusão: uma futura conta vinculada a **outra empresa** não herdará os fornecedores e títulos da Lunaris DEV. Uma conta vinculada **à mesma empresa** compartilhará os dados organizacionais conforme permissões. Na situação atual só foi comprovado bootstrap inicial de **1 empresa, 1 usuário, 1 vínculo**; uma esposa entrando com outro Google sem provisionamento poderá encontrar acesso não autorizado, e não um workspace automaticamente zerado. Habilitar onboarding multitenant controlado ainda é uma etapa própria, a ser desenvolvida/testada antes de afirmar que a entrada autônoma funciona.

## Próximos passos

1. Se o título de R$ 100,00 for **apenas um teste**, identificá-lo para cancelamento via funcionalidade apropriada (não registrar baixa ou pagamento fictício), preservando trilha histórica; não apagar SQL diretamente.
2. Recarregar `/contas-pagar` com F5 e conferir se permanece; abrir `/financeiro` para novembro/2026 e comparar total, sem nova escrita.
3. No futuro, provisionar nova identidade/empresa e comprovar isolamento por duas contas autorizadas e negativas de ACL; não permitir acesso cross-tenant nem provisionamento irrestrito.
4. Sem deploy, migrations, bootstrap repetido, secrets ou mudanças de banco nesta rodada. Auditorias gerais R7 E5/E6 e migração do legado permanecem para o final.
