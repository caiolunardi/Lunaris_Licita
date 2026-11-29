# R161 — Radar de licitações (relatório técnico)

- **Data:** 27–29/11/2026 · **Executor:** Claude Code · **Revisão independente:** pendente
- **Branch:** `feat/r161-radar-20261127` (a partir de `main` `6e90f7b`; código `f5b002a`)
- **Natureza:** somente consulta ao PNCP. Nenhuma licitação, órgão ou documento é cadastrado.

## Auditoria do piloto do Lunaris Órbita (`lib/radar/*`)

| Achado no piloto | Correção na R161 |
|---|---|
| Quando faltava `numeroControlePNCP`, montava a identidade com um tipo `-1-` fixo | A linha sem identidade é descartada e contada (`descartes.identidade`); a identidade nunca é inventada |
| Lia só a 1ª página de itens, com 10 por página (confirmado ao vivo: 10 de 45) | Itens lidos em todas as páginas, com conferência da contagem oficial no núcleo |
| Na listagem, ignorava a data inicial do período | Período aplicado no início e no fim do recebimento de propostas |
| Analisava só os 20 primeiros da 1ª página da listagem, ordenados por urgência | A listagem oficial é percorrida por páginas, com continuidade guardada na sessão |
| Sessão guardada só no `sessionStorage` do navegador | Sessão no servidor (M020), por usuário e empresa, com expiração e controle de versão |
| Mantido do piloto | Expressão completa sem fuzzy, termos genéricos isolados, negativos no objeto e nos itens, prazo nunca vira data da disputa, 20 resultados iniciais ampliáveis até 50, ampliação que não reordena o que já foi mostrado |

## Componentes

- `web/src/pncp/radar.mjs`: validação dos filtros (termos, negativos, modalidades, UF, período de até 90 dias, faixa de valor, ordem), descoberta (listagem oficial ou busca textual com flag, confirmação oficial e fallback), análise por candidato, classificação do prazo, cobertura e continuidade.
- `migrations/0020_busca_sessoes.sql`: sessões com expiração de 2 h, limites em bytes, sem payload bruto da fonte.
- `web/ui/worker/r161-radar.mjs`: rotas `/radar` (modalidades, buscas, ampliar, ficha oficial). Exigem Access, sessão ativa e papel de leitura na empresa. Usam a mesma porta das fases comerciais (`a2RuntimeMode` "F4"), então não há flag nova.
- `web/ui/src/radar/`: tela "Radar de licitações" no menu Comercial e ficha com itens e documentos oficiais (links para o PNCP).

### Orçamento por requisição

Até 40 chamadas ao PNCP e 20 s, com concorrência 2 e cache D1 (M019). Quando o orçamento ou o tempo acaba, a cobertura é declarada e a busca pode continuar em "Buscar mais".

## Testes

- `web/integration/r161-radar-d1.test.mjs` (7), com PNCP simulado e D1 local: filtros, período, valor, negativos nos itens, itens paginados, identidade ausente, sessão estável, ampliação sem reordenar, CAS, isolamento entre usuário e empresa, busca textual com confirmação oficial e fallback, ficha oficial, fonte indisponível. Também confirma que nada foi cadastrado.
- Tela `RadarPage.test.tsx` (3).
- **Docker sem rede:** 380 unitários, 31/31 integrações, UI 125 com typecheck e build, Context, dry-run local.
- As suítes que fixam a lista de migrations passaram a esperar M019 e M020.

## Publicação (pendente de autorização)

1. Preflight somente leitura, já feito em 29/11: o ledger `d1_migrations` de produção vai de 0001 a 0018, e não existem `pncp_cache` nem `busca_sessoes`.
2. Backup verificável: `wrangler d1 export lunaris-licita-prod --remote` guardado fora do Git, mais o registro do bookmark do Time Travel.
3. `wrangler d1 migrations apply lunaris-licita-prod --remote`, que aplica só 0019 e 0020. As duas criam apenas tabelas novas, sem alterar dado existente.
4. Merge na `main`, build e deploy protegido (G1–G12, G5b e G5c).
5. Teste humano: uma busca real no radar. Uma consulta pública ao PNCP partindo do Worker em produção ainda não foi comprovada.
