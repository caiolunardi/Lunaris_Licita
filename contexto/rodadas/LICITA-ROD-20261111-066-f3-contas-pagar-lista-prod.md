# LICITA-ROD-20261111-066 — F3 Contas a pagar: leitura de lista vazia em PROD

- Data: 2026-11-11
- Estado: **LEITURA DE LISTA F3 VISUALMENTE CONFIRMADA; CRIAÇÃO E PERSISTÊNCIA AINDA PENDENTES**
- Origem: screenshot enviado pelo responsável da tela `/contas-pagar`; empresa Lunaris DEV; D1 `lunaris-licita-prod`.

## Evidências

A tela exibe sessão de produção validada, empresa ativa `Lunaris DEV` e papel `ADMIN` (empresa validada pelo Worker), selo `D1 autorizado` e banner `Financeiro conectado ao D1`. Na seção `Compromissos cadastrados`, competência `novembro de 2026`, situação `Em aberto`, consulta vazia com `Nenhum compromisso encontrado`, sem erro visível. Botão `Nova conta` habilitado. Na rodada 065, o resumo `/financeiro` exibiu R$ 0,00 e zero compromissos para a mesma competência.

A implementação em `web/ui/src/finance/FinancePage.tsx` carrega listagem real de títulos da empresa autenticada em `/api/v1/companies/{id}/finance/titles` (competência e filtro), diferenciando o modo de demonstração do modo servidor. O print é compatível com retorno vazio da listagem; sem captura de rede ou SQL independente, não declarar prova de status HTTP exato.

## Conclusão limitada

- F3: **leitura inicial de resumo mensal e listagem de títulos sem erros visíveis aprovada no cenário verificado**.
- **Não foram realizadas ou comprovadas** criação de conta, recarga F5 de conta, mudança de total, baixas, cancelamento, recorrências, segurança negativa ou homologação final R7 E5/E6.
- Não lançar pagamentos ou despesas fictícias em PROD. Não repetir bootstrap/migrations, nem alterar infraestrutura para refazer leitura já comprovada.

## Próxima ação

Usuário deve clicar em `Nova conta` e fornecer print **do formulário, sem salvar**, para inspeção dos campos. Depois, se houver uma obrigação genuína da empresa, cadastrar controladamente sem marcar pagamento, conferir F5/listagem e reflexo no mês; se não houver, fazer escrita sintética exclusivamente em HML. Próximo teste centrado no uso do F3, sem PowerShell desnecessário. HML e legado continuam intocados.
