# LICITA-ROD-20261108-024 — F2 cadastros locais, UI e transações auditadas

- **Sistema:** `licita`.
- **Protocolo:** `context/v1`.
- **ID:** `LICITA-ROD-20261108-024`.
- **Corte/fuso:** 2026-11-08, America/Sao_Paulo.
- **Estado da rodada:** `EM_EXECUCAO` — Workerd backend validado, testes locais de UI/CI aprovados no SHA 2ec7d2d; revisão independente e aceite em aberto.
- **Mandato:** usuário autorizou expressamente F2 após F1, com navegação rápida e interface estética.
- **PR:** [#23](https://github.com/caiolunardi/Lunaris_Licita/pull/23), draft, branch `feat/frontend-f2-cadastros-20261108` baseada em PR #22 F1.
- **Âncora Git:** `Licita-Round: LICITA-ROD-20261108-024`.
- **Ready para D1 remoto / API R7:** `NO`.
- **`main`, Cloudflare PROD/HML, D1/R2 remoto, migrations 0001–0013, legado:** `NAO_ALTERADOS`.

## Escopo entregue
Worker `f2-cadastros.mjs` implementa listagem paginada com cursor, busca por prefixo e estado; GET detalhado; POST e PATCH CAS com D1.batch de registro, journal e auditoria; proteção de empresa/papel e JWT/CSRF; desativação sem exclusão e imutabilidade LEGADO. `F1_RUNTIME_ENABLED` e `F2_RUNTIME_ENABLED=test_local_only` somente no teste; hostname local e D1 exigidos; HTTP 503 por padrão.

React `/orgaos`, `/fornecedores` lazy, componentes de tabela, busca, formulário, detalhes, desativação confirmada e simulação apenas em memória. UI troca tenant keying e cancela consultas; nenhuma ação de demonstração grava D1, nenhum segredo/token no browser.

## Evidências
17/17 Workerd/Miniflare + D1 0013 no [GitHub Actions 42489488862](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/42489488862). Build UI com JS contabilizado 79.156 bytes gzip e CSS 5.660 bytes, sob orçamento F0; Vitest 4 suites. Os [19 testes Vitest e 12 Chromium](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/42490451387), [F1 local](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/42490451362) e [CI raiz](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/42490451413) ficaram verdes no SHA `2ec7d2d`; novo SHA do registro documental requer confirmação.

## Ressalvas
A R7 `r7_acl_bloqueios` não prevê tipos ORGAO/FORNECEDOR; apenas RBAC por empresa está disponível nesta fase. CNPJ apenas formato. Cursor/sort ainda requerem prova de performance em base grande. Revisão independente, acessibilidade/contraste, segurança de browser real e autorização de publicação faltam. E5/E6 em chat específico.

## Próximos gates
Corrigir eventuais regressões da CI no HEAD, validar 390/768/1280 e estados de falha, atualizar documentação final e manter PR draft até aceite. Nenhum deploy Cloudflare e nenhuma migração de dados históricos.
