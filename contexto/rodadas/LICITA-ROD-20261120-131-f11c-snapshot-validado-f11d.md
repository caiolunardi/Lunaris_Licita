# LICITA-ROD-20261120-131 — F11C local PASS 486 e impedimento operacional F11D

- **ID:** `LICITA-ROD-20261120-131`
- **Sistema:** `licita`
- **Protocolo:** `context/v1`
- **Estado da rodada:** `RELATORIO_RECEBIDO`
- **Corte:** `2026-11-20`
- **PR:** #70 `ops/f11c-precutover-20261120` (draft, base #69)
- **SHA testado pelo operador:** `ab5862b83d06c0b8030a800460c5b6a360549270`

## Evidência real — snapshot privado corrigido

O operador executou `git pull --ff-only`, extraiu o ZIP **corrigido** em pasta privada `%LOCALAPPDATA%` e executou `node tools/f11-live-snapshot-check.mjs <rows.json privado>`. O script retornou `F11_PRIVATE_SNAPSHOT_PREVIEW_LOCAL_PASS`, com a seguinte informação:

- Fonte: **21 abas, 350 campos, 486 registros, 0 em quarentena, 0 issues, 0 warnings, blocked=false**.
- Financeiro: 39 títulos, **11 pagamentos reconhecidos**, **0 para revisão**, total nominal **5.443.628 centavos**, total de baixas reconhecidas **2.285.448 centavos**. A diferença entre antes e depois é exatamente **346.666 centavos** do boleto da Friopeças corrigido com autorização do gestor.
- Histórico: 316 notificações apenas legadas; **17 referências de anexos**, nenhuma cópia verificada.
- Planejamento: **1486 SQL statements**, `Math.ceil(1486/16)=93` NEXT estimados.
- JSON privado: **252729 bytes**, SHA-256 `a9ecfee5feaf2e650895a95639b805f0a279340868cbb5493526d6aaae911b75`. Não versionar o arquivo nem o ZIP.
- `migrationExecuted=false`, `networkUsed=false`: **NENHUMA escrita D1**. O script ainda imprimia `F11_RELEASE_PENDING: anexos/financeiro ...` mesmo com `paymentsReview=0`: o texto era genérico, não uma pendência financeira verdadeira.

## Mudanças desta rodada (candidatas, ainda sem execução Windows no novo SHA)

1. `tools/f11-live-snapshot-check.mjs`: separar o aviso em `F11_RELEASE_PENDING_FINANCIAL` somente quando `paymentsReview>0`, e `F11_RELEASE_PENDING_ATTACHMENTS` somente quando `attachmentsPending>0`. **Não** alterar cálculo/planejamento/SQL e **não** imprimir falsa liberação de produção.
2. **Novo contrato de implementação F11D**, `docs/operations/F11D_RECONCILIACAO_ANEXOS_CONFERENCIA.md`. Uma leitura adversarial encontrou bloqueio concreto: `F11B BEGIN` desativa a empresa, enquanto `requireCompanyRole()` exige `e.ativo=1`, logo **F8 `uploadDriveDocument` não consegue operar em `CONFERENCIA`**. Também não há no fluxo F8 vínculo de `legado_anexos_pendentes` ao documento verificado. O RELEASE não se tornará possível somente enviando PDFs pela UI comum; precisa de um canal especial e seguro F11D de reconciliação enquanto a empresa permanece inativa.
3. Requisitos F11D: ADMIN Access de tenant único; upload de bytes PDF reais com SHA/tamanho e releitura da cópia Drive; D1.batch atômico incluindo `operacoes` com ator, `documentos`, `documento_versoes`, `documento_localizacoes`, `documento_vinculos` e referência do lote; idempotência/replay/CAS; conservar empresa inativa até 17/17; testes HML com dados sintéticos e falha após upload.

**F11D É PROPOSTA, NÃO IMPLEMENTAÇÃO.** Não confundir a aprovação da prévia financeira com prontidão para importar.

## Estado operacional e próxima ação

M016/M017 **0/4 tabelas em PROD** confirmadas por SELECT; empresa de destino da Gabriela ativa e operacionalmente vazia. Ainda faltam F11D, cópia + prova real de 17 PDFs (metadados de origem não substituem bytes), CPU real de 93 NEXT no Workers Free, JWT Cloudflare HTTP, backup/restauração e promoção controlada PRs #67–#70. **NO-GO para BEGIN, migrations PROD, deploy, flags ou merge**; este registro é documentação apenas. O script de aviso corrigido ainda exige uma execução local simples no novo HEAD para confirmação do marcador correto.
