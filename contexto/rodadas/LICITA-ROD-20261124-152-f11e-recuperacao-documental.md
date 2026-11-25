# R152 — F11E: recuperação documental automatizada

- **ID:** `LICITA-ROD-20261124-152`
- **Sistema:** `licita`
- **Protocolo:** `context/v1`
- **Estado da rodada:** `BLOQUEADA`
- **Detalhe operacional do estado:** `LOCAL_APROVADO_DADOS_DOCUMENTOS_TESTES_ENSAIO_PRODUCAO_NAO_PRONTA`
- **Branch:** `feat/f11e-docker-migracao-20261124` (a partir de `9c5072f`)

## Mandato

Recuperação documental (24/11/2026), autorizada pelo gestor: leitura no Google Drive somente dos 17
arquivos do inventário privado da R151, sem alterar arquivos ou permissões, sem acessar outros documentos
e sem operações na Cloudflare. A autorização documental não autoriza promoção para produção.

## Execução

- Download direto por ID: os 17 arquivos redirecionam para login do Google (não públicos); nada contornado.
- Método usado: Google Drive para desktop já autenticado na máquina do gestor, leitura somente pelo caminho
  por ID de cada um dos 17 arquivos (cada caminho continha exatamente 1 PDF); nenhuma varredura do Drive,
  nenhuma credencial lida. Cópias salvas como `<ID>.pdf` em `F11E\anexos-entrada` (privado), SHA-256 da
  cópia igual ao da origem nos 17. Os PDFs não saíram da máquina do gestor.
- `tools/f11e/documentos.py` passou a validar estrutura PDF (cabeçalho, `startxref`, `%%EOF`, páginas, sem
  `/Encrypt`), limite F11D, SHA-256 e duplicidade antes do mapa automático.

## Resultados (modo head `9c9bafc`, volume preservado)

- Documentos: recuperados 17/17, associados 17/17 (regra R1, ID no nome), verificados 17/17 (estrutura,
  8 MiB, SHA-256 distintos, sem duplicidade, 0 arquivos sem referência).
- Dados: 486/486 linhas preservadas (486 chaves distintas), job `CONFERENCIA` 1486/1486, empresa local
  inativa, `integrity_check` ok, 0 violações de chave estrangeira; auditor 30/30 PASS, 0 falhas críticas;
  financeiro sem divergência (39 títulos, 5.443.628 centavos nominais; 11 baixas, 2.285.448 centavos).
- Testes: unit 326/326, h1a, f11d 37/37, legacy-d1 4/4, batches-d1 6/6, f11e 11/11, context-delta PASS.
- Ensaio local (D1 descartável): E1–E8 PASS; os 17 PDFs reais enviados pela F11D local, conferência
  documental 17/17, RELEASE e `LIBERADO` só no descartável; banco persistente byte a byte igual (E8).
- Produção: `NAO_PRONTA`; `promover --alvo cloudflare` recusado (10 travas). Nenhuma ação Cloudflare.

## Pendências para produção

1. Export do D1 PROD aprovado por `verificar-backup` (BK1–BK9).
2. Autorizações separadas: M016–M018 em PROD, deploy que destrave a trava F11 e flags, RELEASE produtivo.
3. ID da empresa operadora em produção e sessão Access da operadora.

## Comando para repetir

`docker compose run --rm migrador validar` seguido de `docker compose run --rm migrador preparar-promocao`.
