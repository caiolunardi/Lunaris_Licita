# R160 — Núcleo PNCP

- **ID:** `LICITA-ROD-20261127-161`
- **Sistema:** `licita`
- **Protocolo:** `context/v1`
- **Estado da rodada:** `RELATORIO_RECEBIDO`
- **Detalhe operacional do estado:** `R160_READY_FOR_INDEPENDENT_REVIEW`. Esta é a homologação técnica do próprio implementador, não uma auditoria independente. Produção inalterada.
- **Observação de numeração:** o registro sequencial 161 corresponde à etapa de produto R160 do plano.
- **Branch:** `feat/r160-nucleo-pncp-20261127` (a partir de `main` `018da8a`)

## Mandato

Pedido do gestor em 27/11/2026 ("Pode seguir com a R160"), dentro do mandato consolidado: núcleo determinístico de consulta ao PNCP, reaproveitando o Lunaris Órbita, sem IA, sem coleta massiva e sem contornar bloqueios da fonte.

## Entregas

- Biblioteca `web/src/pncp/` com identidade, endpoints, cliente, normalização, termos, descoberta, cache e serviço de contratação.
- Migration local `0019_pncp_cache.sql`, registrada na lista revisada do preflight da HML.
- Fixtures públicas do Órbita.
- Testes: unitários 15 e integração do cache 3.
- Verificação ao vivo somente leitura (`tools/pncp/verificar-api.mjs`).

Detalhes no [relatório do núcleo PNCP](../../docs/operations/R160_NUCLEO_PNCP.md). O plano foi atualizado no [plano de busca e extensão](../../docs/planejamento/R160_R166_PNCP_RADAR_EXTENSAO.md).

## Evidências

- **Docker sem rede:** 380 unitários, 30/30 integrações, UI 122 com typecheck e build, Context sem erro novo, dry-run local e recusa do deploy fora da `main`.
- **Verificação ao vivo:** `COMPATIVEL`, com 7 chamadas. Itens 45/45 conferidos pela contagem oficial. A busca textual oscilou: ECONNRESET em duas tentativas e resposta normal na seguinte.
- Evidência privada fora do Git.
- **Commits:** `9f0ae77` e `42d3407`, mais o documental.

## Pendências

1. Revisão independente.
2. Merge na `main`. Não tem efeito em produção, porque não há rota nova.
3. M019 em produção só com a R161, depois de preflight, backup e autorização.
4. A R161 (radar) monta a interface sobre este núcleo.
