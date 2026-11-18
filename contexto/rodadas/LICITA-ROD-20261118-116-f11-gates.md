# LICITA-ROD-20261118-116 — F11 gates de homologação

**Estado:** CORREÇÕES IMPLEMENTADAS EM BLOBS CANDIDATOS, SEM TESTES REAIS NODE/MINIFLARE/SQLITE.
**Data:** 18/11/2026.
**PR:** #67, branch `feat/f11-rebase-main-m016-20261118`.
**Base:** main `adbd583302395581d41ac14154883bd80920d82f`.

## Achados
1. **ALTO, resolvido em código candidato:** a verificação de tenant vazio não considerava M015 (`fluxo_receita_*`, `financeiro_anexos`), documentos F8, avisos e lotes de migração. A consulta agora conta 21 tabelas/21 binds, recusa qualquer ocupação.
2. **ALTO, resolvido em código candidato:** a prévia não detectava colisão da `UNIQUE(preferencia_id,data_referencia,horario,destinatario_hash)` nas notificações antigas; agora sinaliza bloqueio explícito antes do `db.batch`.
3. **MÉDIO, resolvido em código candidato:** projeções com campo D1 `NOT NULL` vazio passavam na prévia, mas falhariam durante a transação; mapeamento explícito dos campos obrigatórios evita falso OK.
4. **BAIXO, resolvido:** linhas físicas vazias eram contadas no relatório da origem; agora o total por aba é de registros não vazios.

## Evidências concluídas (isoladas)
Avaliação das funções de transformação/plano em V8 com entradas sintéticas e hash determinístico de teste, NÃO equivalentes a `node --test` ou D1:
- Caso válido: 21 registros, 67 SQL, 0 bloqueios.
- Boleto com `TipoBoleto` vazio: bloqueio `schema_required_null_tipo`.
- Segundo envio histórico com outra ID mas mesma janela: bloqueio `duplicate_historical_notification_slot`.
- Linha vazia adicional: ainda 21 registros e contador de órgãos igual a 1.
- Checagem do código SQL de tenant: 21 subconsultas / 21 binds.

## Testes preparados, execução pendente
- Fixture fictícia reutilizável `web/tests/fixtures/f11-book.mjs`.
- Node `web/tests/f11-*.test.mjs`, incluindo os quatro negativos.
- Miniflare `web/integration/f11-legacy-import-d1.test.mjs` com migrations M001–M016, 21 abas, batch, FKs, isolamento, repetição idempotente e escala sintética de 470 linhas.
- Gate `node tools/f11-homologacao-check.mjs` executa preflight, Node F11, D1 F11, D1 M015/F7R, F1 identidade, UI TS/Vitest/build e verificador de contexto.
- Atenção: Cloudflare Workers Free pode ter limite de CPU de 10ms; o teste local não prova uso viável de 470 linhas/1.400+ SQL em PROD. Necessária prova runtime em ambiente isolado ou revisão de importação paginada. Fontes: https://developers.cloudflare.com/workers/platform/limits/ e https://developers.cloudflare.com/d1/platform/limits/.

## Gate de aceite
`F11_LOCAL_ALL_GATES_PASS` **NÃO FOI OBTIDO**. PR continua draft; não fazer merge/deploy nem aplicação M016 e dados reais. Nenhuma alteração no Cloudflare, Drive, Sheets, e-mails ou produção. Após teste Windows, registrar prova com SHA e corrigir falhas; só então rever promoção.
