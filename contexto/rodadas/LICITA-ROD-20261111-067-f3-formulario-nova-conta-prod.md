# LICITA-ROD-20261111-067 — F3: formulário Nova conta apresentado na produção

- Data: 2026-11-11 (horário de São Paulo)
- Ambiente: `https://licita.lunaris.dev.br/contas-pagar`, empresa Lunaris DEV, D1 de produção
- Estado: **ABERTURA/RENDERIZAÇÃO DO FORMULÁRIO CONFERIDA; GRAVAÇÃO NÃO EXECUTADA**.

## Evidência

Screenshot enviado pelo responsável após clicar `Nova conta` em `Contas a pagar`. O painel `Lançamento controlado` é exibido abaixo da lista vazia. Campos visíveis: `Tipo de despesa` (selecionado `Despesa avulsa / sem boleto`), `Beneficiário *`, `Categoria de despesa *`, `Valor R$ *`, `Vencimento *` (valor padrão 15/11/2026), `Descrição / boleto opcional` e `Observações`. Ações `Cancelar` e `Salvar com auditoria`; nota de rodapé informa que a interface não aceita campo de empresa ou ator. Não há erro visível.

## Alcance e limites

A captura confirma **apresentação do formulário** para o usuário no ambiente produtivo, não prova validação de campos, submissão, persistência, prevenção de duplicidade, atualização do resumo F3, baixa ou comportamento de ACL negativo. O vencimento é um valor inicial, não evidência de lançamento.

## Próxima operação segura

Somente se houver obrigação financeira genuína e documentável da empresa, preencher os dados corretos e gravar **sem baixar/pagar**, verificar F5 e listagem em `/contas-pagar`, depois resumo em `/financeiro` no mês de vencimento. Caso não haja obrigação legítima disponível, manter a prova de escrita PROD pendente e realizar escrita sintética em HML isolada. Não inventar pagamento, fornecedor ou despesa em PROD; não repetir bootstrap, migrations, secrets ou deploy.

R7 E5/E6 e migração legado continuam pendentes conforme planejamento. HML e legado não foram alterados nesta rodada.
