# R150 — F11E: migrador histórico local orquestrado por Docker

- **ID:** `LICITA-ROD-20261124-150`
- **Sistema:** `licita`
- **Protocolo:** `context/v1`
- **Estado da rodada:** `BLOQUEADA`
- **Detalhe operacional do estado:** `DADOS_APROVADOS_LOCAL_DOCUMENTOS_BLOQUEADA_POR_FONTE`
- **Branch:** `feat/f11e-docker-migracao-20261124` (base `e76832d`, F11D)

## Mandato

Mandato de execução Lunaris Licita (24/11/2026): implementar e executar localmente, via Docker, a migração
integral dos dados históricos reais para D1 local, com testes de retomada/duplicidade/falha de lote/
reexecução, auditor independente, relatório HTML/JSON e pacote de promoção Cloudflare verificável —
**sem executar a promoção remota**.

## O que foi implementado

- `compose.yaml`, `.dockerignore`, `docker/migrador/` (imagem fixada, usuário sem privilégio, rede `none`
  no serviço `migrador`, repositório somente leitura, volume `lunaris-licita-f11e-dados`).
- `tools/f11e/` — bootstrap com proveniência do código, CLI (`validar`, `consultar`, `preparar-promocao`,
  `promover`, `testes`), D1 local Miniflare com migrations M001–M018 e identidade Access local fictícia,
  cenários de resiliência, importação persistente, auditor Python independente, relatório HTML,
  pacote/ensaio de promoção e cliente remoto (implementado, testado só pelas travas, **nunca executado**).
- `web/ui/worker/f11e-local-migrador-entry.mjs` — entrypoint exclusivo Miniflare (exige
  `F11E_LOCAL_ONLY`), não referenciado pelo Worker/wrangler de produção (teste dedicado).
- Documentação: `docs/operations/F11E_MIGRADOR_DOCKER.md`.

## Resultados reais (Windows, Docker Desktop, 24/11/2026)

- **Fonte real encontrada** em `%LOCALAPPDATA%\Lunaris\Licita\F11-corrigido` (somente leitura):
  rows.json SHA-256 `a9ecfee5…911b75` e XLSX `e345ebe6…e421` conferem com o manifesto; 21 abas,
  350 campos, 486 registros; XLSX × rows.json 6143/6143 células iguais.
- Plano: fingerprint `bd74c5874ed7…`, 1486 statements, 93 NEXT, 17 referências documentais (todas em
  campos suportados pela F11D).
- Resiliência R1–R14 com dados reais em D1 descartável: 14/14 PASS. Importação persistente: cursor
  1486/1486, `CONFERENCIA`, empresa local inativa; reexecução P1–P6 PASS (digest idêntico).
- Auditor independente: 0 falhas críticas, 0 alertas; financeiro 39 títulos, nominal 5.443.628 centavos,
  11 baixas, pago 2.285.448 centavos (igual à R131); esquema 400/400 objetos; isolamento por empresa OK.
  Pendência M2: 17/17 PDFs sem arquivo real → documentos `BLOQUEADA_POR_FONTE`.
- Suítes no contêiner: h1a, f11d (inclui typecheck/build UI e Context diferencial), batches-d1, f11e (5/5),
  context-delta PASS. `unit` (4) e `legacy-d1` (4) falham **identicamente no commit-base `e76832d` sem
  F11E** (testes desatualizados após M018) → `FAIL_PREEXISTENTE`, não corrigidos nesta rodada.
  Verificador Context completo: 244 erros históricos (informativo), diferencial `newErrors=0`.
- `preparar-promocao`: pacote gerado e ensaio local E1–E6 PASS; `promover --alvo cloudflare` recusado
  pelas travas (10 motivos). Nenhum comando Cloudflare foi executado.

## Dependências do responsável

1. PDFs reais dos 17 anexos em `%LOCALAPPDATA%\Lunaris\Licita\F11E\anexos-entrada` com `mapa.json`
   (o Google Drive não foi acessado).
2. ID da empresa operadora em produção (local usou `f11e-local-operadora`).
3. Decisão sobre os 8 testes preexistentes desatualizados (unit/legacy-d1).
4. Para promoção futura: backup D1 PROD verificável, autorização expressa de M016–M018, deploy e
   liberação da trava F11.

## Comando para repetir

`docker compose run --rm migrador validar`

Relatório: `%LOCALAPPDATA%\Lunaris\Licita\F11E\saida\relatorio-ultimo.html` (privado, fora do Git).
