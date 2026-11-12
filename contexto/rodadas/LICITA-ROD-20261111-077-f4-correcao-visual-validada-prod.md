# LICITA-ROD-20261111-077 — F4 layout corrigido e validado visualmente em produção

- Data do registro: 2026-11-11 (São Paulo).
- Ambiente observado: `https://licita.lunaris.dev.br/licitacoes`, empresa `Lunaris DEV`.
- Estado: **BUG VISUAL RESOLVIDO NA PRODUÇÃO CONFORME CAPTURA DO OPERADOR**.

## Evidências

Na rodada 076, a interface F4 mostrava colisão entre `D1 autorizado` e `Trocar empresa` porque o seletor `.f4-company>span` aplicava a largura do ícone ao `Badge` (também renderizado como span). A correção substituiu o seletor por `.f4-company>.f4-company-icon` e preservou largura própria do selo e botão; o teste E2E de regressão foi acrescentado ao código.

Após orientar pull, build e deploy, o operador enviou novo screenshot da tela produtiva e confirmou: **“resolvido”**. O print mostra:
- selo `D1 autorizado` e ação `Trocar empresa` visualmente separados, sem sobreposição;
- empresa `Lunaris DEV` reconhecida;
- tela `Licitações` e listagem vazia de `Ativas` disponíveis sem erro visível.

A captura prova o **resultado visual publicado**. O registro não inclui saída de build, execução Playwright/CI, SHA remoto do Worker ou métricas de responsividade em todos os tamanhos; não presumir essas provas não fornecidas. Nenhum banco, migration ou autenticação foi alterado no patch.

## Situação funcional F4

A listagem inicial de licitações aparece vazia e com filtros/botão `Nova licitação` funcionais à primeira vista. **Ainda não foram comprovadas** criação, consulta de ficha com dados, itens, adjudicação, ciclos ou persistência F4.

## Próximo passo

Clique `Nova licitação` para inspecionar o formulário em PROD **sem salvar dados fictícios**. Se houver processo real apropriado, avaliar cadastro controlado; caso contrário, usar HML com dados sintéticos. Registrar provas por etapa. Manter auditorias R7 E5/E6 e migração legado planejadas para o final.
