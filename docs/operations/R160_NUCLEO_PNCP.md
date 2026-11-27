# R160 — Núcleo PNCP (relatório técnico)

- **Data:** 27/11/2026 · **Executor:** Claude Code · **Revisão independente:** pendente
- **Branch:** `feat/r160-nucleo-pncp-20261127` (a partir de `main` `018da8a`); commits `9f0ae77`, `42d3407` e o documental
- **Produção:** inalterada (`a2ab022b`). Nenhuma rota pública nova, nenhuma flag ligada, M019 não aplicada remotamente.
- **Plano de referência:** [plano R160–R166](../planejamento/R160_R166_PNCP_RADAR_EXTENSAO.md).

## O que foi entregue

Biblioteca determinística em `web/src/pncp/`, sem IA, pronta para o radar (R161), a importação (R162) e a extensão (R164):

| Módulo | Função | Origem |
|---|---|---|
| `endpoints.mjs` | Identidade canônica (numeroControlePNCP ou CNPJ/ano/sequencial, com conferência cruzada), URLs oficiais, allowlist de host e caminho, rejeição de URL arbitrária | Adaptado de `lib/integracoes/pncp/endpoints.ts` |
| `client.mjs` | GET no Workers Runtime: redirect nunca seguido (destino não oficial = `ssrf_bloqueado`), leitura em streaming com teto de 2 MB, timeout de 15 s, retry só em erro transitório com backoff exponencial e jitter, Retry-After respeitado (até 30 s, acima disso desiste), concorrência 2, deduplicação de chamadas idênticas em voo, orçamento de chamadas por execução, cache injetável | Adaptado de `cliente.ts`, que lia o corpo inteiro antes de checar o tamanho |
| `normalize.mjs` | Envelope normalizado versionado (`lunaris-pncp-normalizador-1`): decimais como texto e conversão exata para centavos e milésimos (`null` se perderia precisão), datas com bruto preservado, prazo de propostas nunca vira data da disputa, grupo ou lote nunca presumido integral, URL de documento aceita só se for HTTPS em `pncp.gov.br`, hash SHA-256 do bruto | Portado de `contrato.ts` |
| `terms.mjs` | Normalização, correspondência por expressão completa, termos genéricos, negativos, relevância e ordem estável | Reaproveitado de `termos.ts` e `relevancia.ts` |
| `search.mjs` | Descoberta pelo `/api/search/` do portal (não documentado; atrás da flag `PNCP_TEXT_SEARCH_ENABLED`), limites de até 5 termos e 3 páginas de 50, para de paginar o termo esgotado, cobertura declarada; listagem oficial `/contratacoes/proposta` como fallback | Adaptado de `descoberta-adaptativa.ts` e `pncp-busca/` |
| `service.mjs` | Contratação completa: detalhe, itens **paginados** (50 por página, até 20 páginas), **conferência com a contagem oficial** (`/itens/quantidade`), arquivos; falha parcial declarada; confirmação de candidato | Adaptado de `servico.ts` |
| `cache.mjs` + M019 | Cache D1 só de dado público oficial (sem empresa, usuário ou dado comercial): chave SHA-256 de URL mais versão do normalizador, TTL de 1 min a 24 h, até 1 MB por linha, teto de 5.000 linhas, limpeza oportunista limitada, escrita idempotente | Novo |

### Estados de cobertura

A busca devolve um destes estados: `completa_no_recorte`, `limite_atingido`, `parcial` (com o motivo de cada termo que falhou), `fonte_indisponivel` ou `sem_termos_especificos`. A consulta de uma contratação devolve: `completa`, `parcial`, `falhou`, `limite_atingido` ou `divergente_da_contagem`. Item ou documento incompleto gera um aviso que pede revisão humana. Ausência de resultado com cobertura parcial nunca é apresentada como inexistência.

## Verificação controlada da API atual (somente leitura, 27/11/2026)

Script `tools/pncp/verificar-api.mjs`, com no máximo 10 chamadas GET sequenciais. A evidência ficou guardada fora do Git, em `%LOCALAPPDATA%\Lunaris\Licita\R160\verificacao-api-pncp.json`. Resultado `COMPATIVEL`, com 7 chamadas:

- **Detalhe, itens e arquivos:** a contratação `27174101000135-1-000064/2025` normalizou sem erro de esquema, com 4 documentos, todos com URL oficial.
- **Itens:** vieram **45**, o mesmo número da contagem oficial (45). **Achado:** a fixture histórica do Órbita tem só **10** itens. O Órbita lia apenas a primeira página com o tamanho padrão de 10 e perdia itens. O núcleo novo pagina e confere a contagem.
- **Listagem `/contratacoes/proposta`:** 21 contratações (modalidade 6, uma página), todas com identidade válida.
- **Busca textual do portal:** **instável**. Duas tentativas de diagnóstico tiveram a conexão encerrada pelo servidor (ECONNRESET). A rodada seguinte respondeu normalmente, com 10 candidatos. Por isso a flag continua desligada por padrão, e a descoberta usa a listagem oficial como fallback. O cliente não imita navegador nem contorna bloqueio.

## Testes

- Unitários `web/tests/r160-pncp-core.test.mjs` (15): identidade, SSRF, decimais, datas, participação, as 4 fixtures oficiais, URL de documento fora do host, termos, retry e Retry-After, 403 sem repetição, timeout, redirect, teto de bytes por `Content-Length` e em streaming, conteúdo não JSON, JSON inválido, orçamento, concorrência, deduplicação, cache, envelope da busca, descoberta (limites, ordem estável, termo esgotado, falha parcial e total, genéricos, fallback), listagem 204, contratação paginada, parcial e divergente da contagem, identidade trocada.
- Docker sem rede: 380 unitários, 30/30 suítes de integração, UI 122 com typecheck e build, Context sem erro novo e dry-run local. Quatro suítes antigas que fixavam a lista de migrations (M001–M018) passaram a esperar a M019.
- Integração `web/integration/r160-pncp-cache-d1.test.mjs` (3): restrições da M019, TTL, versão do normalizador, limite de bytes, concorrência e limpeza.
- Fixtures públicas do Órbita em `web/tests/fixtures/pncp` e `pncp-busca` (sem cookie, token ou credencial).
- M019 registrada na lista revisada de `tools/d1-hml-preflight.mjs`, com SHA-256 fixado.

## Limites e próximos passos

- A M019 só vai para produção com preflight, backup e autorização (R161, quando a busca entrar na interface).
- A R161 (radar) monta a tela sobre este núcleo: termos, negativos, modalidades, UF, período, sessões de 20 a 50 resultados e confirmação oficial dos candidatos.
- Lotes: o PNCP amostrado não traz regra explícita de lote integral. Fica `nao_confirmada` e a conferência humana é obrigatória (R162).
