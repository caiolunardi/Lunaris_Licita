# F7 — matriz de provas funcionais, segurança, UX e desempenho

Workflows: `.github/workflows/f7-cashflow.yml` e F0 UI. Suítes `web/integration/f7-miniflare.test.mjs`, `f7-cashflow-math.test.mjs`, `web/ui/src/cash/types.test.ts` e `web/ui/tests/e2e/f7.spec.ts`. Regressões F0–F6 e CI raiz/context v1 obrigatórias. **É necessário 9/9 workflows SUCCESS no mesmo HEAD documental final** para fechar a rodada local.

| Risco | Caso de teste / propriedade |
| --- | --- |
| NF não é dinheiro | NF/parcelas já criadas F6 aparecem como a receber, sem crédito antes do movimento real |
| Falsa folga para gastar | Só mês corrente, saldo atual digitado, reserva opcional e revisão de despesas; excluir entradas previstas e pagamentos históricos da fórmula |
| Despesa antiga omitida | Títulos vencidos meses antes ainda reservam caixa; recorrência sem título incluída uma vez |
| Histórico LEGADO não conferido | Valor desconhecido não vira zero; limite bloqueado, conta sem vencimento marcada como pendente |
| Crédito e retenção | Créditos parciais válidos, sem exceder saldo; retenção sem atestado verificado rejeitada, não conta como depósito |
| Estorno | Não apaga original nem cria transferência bancária, retorna saldo a receber, replay sem duplicidade |
| Data futura | Registro de crédito em data futura 400; resumo não considera renda futura como recebida |
| Mutação de vencimento | CAS, data civil, journal+auditoria; replay idêntico, stale 409, bloqueio após recebimento |
| ACL / tenant | Usuário CONSULTA não escreve; empresa diferente não vê conta/receita, bloqueio em filho impede detalhe e totais agregados |
| Rede remota | Host público sem F7 liberado sempre 503; sem flags/binding D1 publica falha segura |
| Contratos HTTP | Origin, JSON, limites, queries/cursor e injeção de ator/empresa recusados |
| Linguagem leiga e mobile | Chromium em 390/768/1280, saldo/reserva/confirmar, navegação, crédito parcial/correção, troca de empresa e sem persistência de valores no localStorage |
| Bundle | 120KiB inicial; 40KiB por lazy; 240KiB JS total; 32KiB CSS, todos gzip, orçamento medido após build |
| Continuidade | ADR, API, matriz, roteiro humano, rodada indexada, STATUS e handoff versionados; context/v1 sem erros |

Pendências fora da aprovação local: teste de usabilidade com participantes leigos, auditoria externa E6, E5/HML com serviços reais, backup/restore, acessibilidade/performance real e conciliação bancária.


## Incremento de preparação F7 — rodada 095

- Novo teste React F3: a página `/financeiro` encaminha às parcelas reais F7 por **Ver parcelas a receber (F7)**, sem inventar entrada bancária e sem disparar POST.
- Novo teste React F7: o cabeçalho da sessão de demonstração permanece explicitamente sintético; o cabeçalho da sessão autentica não afirma `em laboratório` enquanto oferece leitura D1.
- As provas de backend existentes `web/integration/f7-miniflare.test.mjs` cobrem parcela criada pela F6, previsão vs crédito, retenção com atestado, estorno, idempotência, D1/ACL/empresa, saldos e resumo conservador. A suíte deve ser executada novamente na `main` final após merge de F6+F7.
- O critério histórico **9/9 workflows no mesmo HEAD** continua pertencendo à auditoria formal integral, e **não é falsamente declarado cumprido** pelas provas locais incrementais. O objetivo imediato é regressão Vitest/build, Miniflare F6/F7, teste Playwright quando Chromium disponível, e smoke de leitura sem escrita fictícia em PROD.
- **Nenhum teste do novo HEAD foi executado no momento da preparação.** [Rodada 095](../../contexto/rodadas/LICITA-ROD-20261116-095-f7-preparacao-ativacao.md).
