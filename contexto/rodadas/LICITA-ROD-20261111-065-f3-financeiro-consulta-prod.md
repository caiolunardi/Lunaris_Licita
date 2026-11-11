# LICITA-ROD-20261111-065 — F3: consulta mensal financeira em PROD

- Data: 2026-11-11
- Estado: **LEITURA F3 VISUALMENTE CONFIRMADA; ESCRITA/BAIXA PENDENTES**
- Host: `https://licita.lunaris.dev.br/financeiro`; empresa: `Lunaris DEV`; D1: `lunaris-licita-prod`.

## Evidência do responsável (print da aplicação)

Tela F3 `Fluxo de compromissos`, com:
- `Sessão de produção validada`, empresa ativa `Lunaris DEV`, `Empresa validada pelo Worker · ADMIN`, indicador `D1 autorizado`;
- banner `Financeiro conectado ao D1` informando que gravações autorizadas serão persistidas e auditadas;
- competência `novembro de 2026`, `Total conhecido de compromissos: R$ 0,00`, `Conferência completa`, `Nenhuma linha pendente na base consultada`, `0 compromisso(s) computados`;
- nenhum alerta de erro visível.

A implementação `web/ui/src/finance/FinancePage.tsx` mostra que, para a sessão verificada e o modo `overview`, a página consulta `GET /api/v1/companies/{companyId}/finance/monthly?month=2026-11`, valida o contrato e só renderiza o resumo preenchido após obter resposta. A captura, portanto, é **evidência de leitura do resumo pelo frontend**, sem prova de conteúdo financeiro não-vazio; os banners isoladamente não seriam suficientes para atestar consulta.

## Limites

- Não há lançamentos/bajas financeiras persistidos ou recarregados comprovados pela captura. `R$ 0,00` não é saldo bancário e não comprova as funções de pagamento, recorrências, concorrência/ACL ou todas as regras financeiras.
- Não afirmar F3 homologada integralmente, E5 funcional/E6 ou F7 receitas. Não presumir que produção já esteja pronta para migração do Apps Script.
- Não inventar despesas reais, pagamentos efetuados ou boletos para testes. Não repetir bootstrap, migrations, secrets, DNS ou deploy.

## Próximo passo exato

1. Abrir a guia `Contas a pagar` ou `https://licita.lunaris.dev.br/contas-pagar` no navegador autenticado. Verificar que a listagem vazia é retornada sem erro e a sessão está no D1 da empresa ativa.
2. Caso haja uma despesa **real, legítima e conhecida** da Lunaris DEV, avaliar com o responsável seu cadastro controlado e **não registrar pagamento/baixa**. Depois validar a presença do título após F5, seu impacto no fluxo mensal correto e a integridade da competência. Caso não exista despesa real conveniente, deixar escrita PROD pendente e testar no HML com dados sintéticos isolados.
3. Só declarar **F3 operacional em leitura e escrita básica** após provas objetivas; manter testes negativos e homologação integral para auditoria posterior.

Prioridade: concluir módulos funcionais em sequência, sem redesenhar F0–F10. Contexto canônico privado, HML/legado intocados, R7 E5/E6 auditorias e migração ao fim.
