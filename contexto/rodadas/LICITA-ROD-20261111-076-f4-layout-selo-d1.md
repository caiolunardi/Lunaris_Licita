# LICITA-ROD-20261111-076 — F4: corrigir sobreposição do selo D1 e botão Trocar empresa

- Data do reporte: 2026-11-11 (São Paulo).
- Ambiente observado pelo responsável: `https://licita.lunaris.dev.br/licitacoes`, empresa `Lunaris DEV`.
- Estado: **PATCH DE FRONTEND NA MAIN, TESTE ESTÁTICO PONTUAL PASS; BUILD/PLAYWRIGHT/DEPLOY AINDA NÃO COMPROVADOS**.

## Evidência e diagnóstico

O responsável enviou captura da tela F4 Licitações, destacando em vermelho uma colisão visual entre o selo `D1 autorizado` e o botão `Trocar empresa` na barra de contexto da empresa. A consulta de licitações filtrada por `Ativas` aparece vazia sem erro visível. Isso é evidência de apresentação inicial; não é prova de CRUD F4.

Causa determinada no código:
- Em `web/ui/src/tenders/TenderPage.tsx`, a barra `.f4-company` tem ícone em `<span>` e um componente `<Badge>`, que também produz `<span class="badge ...">`.
- O CSS anterior `.f4-company>span` aplicava o estilo de ícone com `width:40px` e `display:grid` a **ambos os spans**, restringindo a largura do selo e fazendo seu texto transbordar até o botão adjacente.
- Não é necessário alterar D1, autenticação, Worker, negócios ou dados.

## Remediação incorporada

1. Atribuído `className="f4-company-icon"` exclusivamente ao span que encapsula `Landmark`.
2. Substituído o seletor CSS amplo por `.f4-company>.f4-company-icon`.
3. Acrescentado `.f4-company>.badge,.f4-company>.button{flex:none}` para preservar a largura intrínseca das ações.
4. Acrescentada regressão ao E2E F4 existente (390/768/1280 px), para exigir ausência de transbordamento do selo (scrollWidth<=clientWidth) e ausência de interseção entre retângulos do badge e botão.

## Validação e pendências

- Conferência estática pós-escrita confirmou as classes/seletores e a presença do teste E2E **PASS**.
- **Não executados**: `npm --prefix web/ui run build`, Playwright no browser, CI GitHub privado nem `npx wrangler deploy`. Não afirmar que o site em produção já foi corrigido.
- Próximo para o operador no checkout privado: `git pull --ff-only`, `npm --prefix web/ui run build` e, se passar, `npx wrangler deploy` na raiz `Lunaris_Licita`; depois F5 no navegador em `/licitacoes` e confirmar badge/botão distintos. O deploy aproveita bindings existentes, não altera banco, migrations ou bootstrap.
- Evitar disparar GitHub Actions privado enquanto a cota estiver bloqueada; não é necessário migrar código ao laboratório público para esse CSS pontual.
- HML e legado intocados, F3 já tem ciclo básico demonstrado; continuar prova funcional F4 após a correção visual. Auditorias R7 E5/E6 e migração do GAS permanecem futuras.
