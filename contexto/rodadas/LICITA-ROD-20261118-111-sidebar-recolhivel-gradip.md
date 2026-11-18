# LICITA-ROD-20261118-111 — Sidebar por categorias recolhíveis

**Data:** 18/11/2026. **Pedido:** antes da migração F11, limpar menu lateral superlotado, conforme sidebar categorias do GRADIP, preservando todos os fluxos.

## Referências
- GRADIP: `docs/NAVEGACAO_SERVIDORES_CATEGORIAS.md`, `Contexto/rodadas/2026-11-13-013-sidebar-categorias-servidores.md`, `src/modules/catalog.js`, `src/pages/render.js` e `src/design/sidebar-categorias.css`.
- Licita: `web/ui/src/App.tsx`, `web/ui/src/styles.css`, `web/ui/src/App.test.tsx`.
- [Especificação da navegação](../../docs/frontend/SIDEBAR_GRUPOS_GRADIP_V1.md).

## Decisão e implementação
- Comercial: Licitações, Calculadora e cotações, Órgãos, Fornecedores.
- Operação: Empenhos, Compras, Envios, Notas fiscais, Documentos.
- Financeiro: Fluxo mensal, A receber, Contas a pagar, Recorrências.
- Administração: Identidade e acesso, Equipe e acessos, Avisos, Configurações, Auditoria.
- Links fixos: Visão geral, Central de ajuda.
- Desenvolvimento: Componentes, Desempenho somente na sidebar do laboratório local (rotas não removidas).
- `details/summary` controlados em React; categoria da página ativa abre em carregamento, rota SPA e histórico; 1 grupo por vez, contadores e indicadores.
- Estilos compactos, foco por teclado, contraste, drawer mobile e `prefers-reduced-motion`.
- Testes no App para URLs originais, exclusividade dos grupos, roteamento e laboratório.
- Sem escrita no D1, sem migrations, alteração de permissão, Worker auth ou Gabi.

## Gates e promoção
- `npm --prefix web/ui run check` deve passar TypeScript, Vitest, build e orçamento.
- Conferência em navegador desktop e smartphone.
- PR permanece sem merge ou deploy até PASS; a filial de testes DEV e empresa real da operadora continuam isoladas.
- Após publicar, retomar F11 integral (Sheets/Drive, anexos, validação e reconciliação) e aplicar LUX completo posteriormente.
