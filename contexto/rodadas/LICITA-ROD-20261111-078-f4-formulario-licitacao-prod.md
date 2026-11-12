# LICITA-ROD-20261111-078 — F4 formulário Nova licitação aberto em produção

- Evidência visual do responsável em 2026-11-11 (São Paulo).
- Site: `https://licita.lunaris.dev.br/licitacoes`, empresa `Lunaris DEV`.
- Situação: **FORMULÁRIO F4 RENDERIZADO, SEM GRAVAÇÃO / CRUD DE LICITAÇÃO NÃO COMPROVADO**.

## O que mostra a captura

Tela `Nova licitação` (versão controlada, trilha no servidor), com campos `Buscar órgão`, `Órgão *` (seletor fechado em `Escolha o órgão`), `Número do processo *`, `Ano *` (2026), `Modalidade` (Pregão eletrônico), `Portal`, `URL HTTPS do processo`, `Responsável`, `Prazo para proposta`, `Início da disputa`, `Decisão de participar` (PENDENTE), `Situação da participação` (Em análise), `Objeto da licitação`, `Observações`. Nenhum erro visual evidente na região capturada. A captura não inclui a parte inferior do formulário e não demonstra sucesso de envio.

## Verificação do código

`web/ui/src/tenders/TenderPage.tsx`:
- Consulta previamente os órgãos autorizados da empresa via `GET /api/v1/companies/{companyId}/orgaos?state=active&limit=50`, com filtro de prefixo ao pesquisar.
- O seletor `Órgão *` usa `agencies.map` e exige `orgaoId`; o cliente também impede envio sem órgão e número.
- O fato de `Escolha o órgão` estar visível não comprova a existência ou inexistência de órgãos, pois o seletor está fechado. **Não presumir** que o banco já tem órgãos.
- Campos obrigatórios mínimos do formulário observados são órgão, número do processo e ano; datas e outros metadados são oferecidos para preenchimento conforme processo real.

## Próximo passo sem escrita em produção

Pedir que o usuário **abra o seletor `Órgão` e verifique se existe algum órgão disponível**. Se vazio, cadastrar primeiro um órgão legítimo da empresa na tela `Órgãos`, preferencialmente somente se já existir uso real; se a intenção for testar dados sintéticos, usar o HML. Não criar licitação fictícia no D1 de produção para preencher lista. Se houver órgão e processo legítimos, planejar cadastro controlado do processo e validação pós-F5. Nenhum backend, migração ou deploy necessário para esta inspeção.

## Limites

A UI inicial do F4 e correção do selo estão visualmente aprovadas no cenário. Ainda pendem: criação e persistência de licitação, itens, resultados por item, ciclos, vínculos de documento, ACL negativa e auditoria completa R7 E5/E6. Não confundir visualização de formulário com funcionamento transacional.
