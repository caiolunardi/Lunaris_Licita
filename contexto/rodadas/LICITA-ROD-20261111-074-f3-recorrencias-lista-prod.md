# LICITA-ROD-20261111-074 — F3 recorrências: listagem inicial em PROD

- Data da evidência: 2026-11-11 (São Paulo).
- Ambiente: `https://licita.lunaris.dev.br/recorrencias`, empresa `Lunaris DEV`, D1 de produção.
- Estado: **TELA/LISTAGEM VAZIA SEM ERROS VISÍVEIS**, sem escrita ou prova de materialização.

## Evidência recebida

Screenshot da página `Contas recorrentes` mostra:
- banner `Financeiro conectado ao D1`, empresa `Lunaris DEV`, papel `ADMIN`, selo `D1 autorizado`;
- seção `Regras mensais cadastradas`, campo de pesquisa, filtro `Ativas`, botão `Atualizar`, estado vazio `Nenhum compromisso encontrado`;
- botão `Nova recorrência` habilitado;
- nenhum erro visível.

O código `web/ui/src/finance/FinancePage.tsx` usa `GET /api/v1/companies/{companyId}/finance/recurrences` para carregar as regras da empresa ativa quando a identidade é `verified`. A captura é consistente com consulta vazia de recorrências; sem capturar rede ou SQL diretamente, não afirmar status HTTP específico nem ausência universal de regras sob outros filtros.

## Limites e próxima operação

- F3 `/financeiro` e `/contas-pagar` têm fluxo básico de criação, consulta, consolidação e cancelamento reconciliado provado nas rodadas 065–073. Em `/recorrencias`, somente **apresentação e leitura inicial** até agora.
- Não há prova de criação de recorrência, geração da competência, supressão de duplicatas, reajuste, encerramento, ACL negativa ou auditoria E5/E6.
- Próxima ação: clicar em `Nova recorrência` e enviar print **sem salvar**, para avaliar os campos. Não cadastrar despesas recorrentes fictícias no D1 PROD. Se necessário testar escrita/materialização com dados sintéticos, executar exclusivamente em HML isolada.
- Não repetir bootstrap, migrações, secrets, configuração de Access nem deploy.
