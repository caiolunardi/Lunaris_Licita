# Sidebar por categorias recolhíveis — Licita V1

**Decisão do gestor:** 18/11/2026. Implementação visual restrita, aprovada antes da frente F11 de migração. Não equivale à aplicação integral do método LUX.

## Fonte GRADIP
- `caiolunardi/GRADIP_Plataforma/docs/NAVEGACAO_SERVIDORES_CATEGORIAS.md` e `Contexto/rodadas/2026-11-13-013-sidebar-categorias-servidores.md`.
- Padrão: grupos `details/summary`, grupo ativo aberto via rota/histórico, uma categoria expandida por vez, contagem de opções, foco visível, mobile e `prefers-reduced-motion`.
- No Licita, a navegação React é controlada em estado para sincronizar SPA + `popstate` sem recarga.

## Arquitetura de menu

| Nível | Destinos existentes, em ordem |
|---|---|
| Fixo — Visão geral | `/` |
| Comercial | Licitações, Calculadora e cotações, Órgãos, Fornecedores |
| Operação | Empenhos, Compras, Envios, Notas fiscais, Documentos |
| Financeiro | Fluxo mensal, A receber, Contas a pagar, Recorrências |
| Administração | Identidade e acesso, Equipe e acessos, Avisos, Configurações, Auditoria |
| Fixo — Central de ajuda | `/ajuda` |
| Desenvolvimento — apenas demo local | Componentes, Desempenho |

Total: 22 rotas legadas; **nenhum destino removido**. Na produção operacional, as duas páginas de laboratório não aparecem como itens da sidebar, porém as rotas permanecem definidas. O filtro de páginas permitidas no HML pré-existente permanece em vigor; ele não passa a oferecer novas rotas por causa da mudança visual.

## Interações / aceite

- Sidebar inicialmente recolhida em `/`; apenas Visão geral, quatro categorias e Central de ajuda ficam no menu principal da produção.
- Clicar em uma categoria expande seus links e recolhe a categoria anterior; clicar novamente recolhe.
- Ao navegar por link, card, URL inicial ou histórico `popstate`, a categoria que contém a página atual abre automaticamente; o link ativo indica `aria-current=page`.
- `details/summary` com `aria-expanded`, `aria-controls`, clique/teclado nativos, foco visível. Indicador da categoria ativa mesmo se recolhida, número de módulos por grupo.
- Sidebar em celular utiliza o drawer/scrim existente; a lista interna continua rolável e respeita movimento reduzido.
- Ajuda é um único link permanente no nav, removendo CTA redundante do rodapé; rodapé mantém versão.
- Testes em `web/ui/src/App.test.tsx`: todas as 22 rotas da demo existem uma única vez, grupos exclusivos, links e suas URLs preservados, laboratório agrupado, rota profunda e histórico, além dos testes F0 preexistentes.
- Não altera D1, Worker, JWT, contratos HTTP, importador, Google Drive ou arquivos do legado.

## Validação antes de integrar

No clone Windows, branch do PR em checkout e **sem alterações locais**:
`npm --prefix web/ui run check` (typecheck, Vitest, build e budget). 
Ao completar PASS, registrar SHA do HEAD, integrar por squash, `git pull --ff-only origin main`, reconstruir e `npx wrangler deploy`. Revisão de navegador desktop e mobile é necessária antes do aceite final. Não ativar F8 upload, F9 email ou Gabi nesta rodada.

## Próxima etapa
F11 — importador integral do legado Sheets/Drive e reconciliação com o banco real da empresa da operadora, com plano de recuperação. Ver `docs/migration/PLANO_MIGRACAO_INTEGRAL_LEGADO_V0_1.md`.
