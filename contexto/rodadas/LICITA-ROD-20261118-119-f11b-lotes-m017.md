# LICITA-ROD-20261118-119 — F11B em lotes retomáveis com M017

- **ID:** `LICITA-ROD-20261118-119`
- **Sistema:** `licita`
- **Protocolo:** `context/v1`
- **Estado da rodada:** `PREPARADA`
- **Corte:** `2026-11-18`
- **Base:** PR #67, commit `d8e200b62c70d0b9c57151d3c661c9e56eccee72` (F11 homogada localmente no escopo).
- **Nova branch:** `feat/f11-batches-m017-20261118` (PR empilhado, isolado).
- **Natureza:** implementação candidata, NÃO HOMOLOGADA em Windows/Miniflare nem implantada.

## Decisão do gestor
Autoriza dividir a importação dos 470 registros do Google Sheets em lotes pequenos para superar limites operacionais; preservar dados, evitar duplicidade e retomar após interrupção. Não autoriza deploy, modificação da planilha, D1 remoto ou corte.

## Escopo de código preparado
1. **M017 aditiva:** jobs de migração, passos únicos, gatilho de cursor, bloqueio de reativação da empresa durante importação. M015/M016 intactas.
2. **Plano puro F11B:** `F11_BATCH_SIZE=16` instruções SQL por transação; preserva a ordem das FKs e hash da origem. 1.414 SQL correspondem aproximadamente a 89 lotes, sem exigir execução manual por lote.
3. **API F11B:** `preview`, `begin`, `next`, `progress`, `finish`, `release` com Access JWT, ADMIN do tenant, consentimento e fingerprint aprovados no Worker. BEGIN torna `empresas.ativo=0` antes de qualquer dado de domínio; NEXT exige número de cursor e faz checkpoint dentro do mesmo D1.batch; FINISH concilia e mantém bloqueio. RELEASE exige evidências e autorização separada.
4. **Compatibilidade com login:** F1 permite à mesma ADMIN ver o contexto bloqueado somente com canApprove, sem leitura/escrita operacional; não cria novos usuários ou vínculos na empresa inativa.
5. **Painel:** interface tenta retomar automaticamente passos confirmados; status persiste no D1, mas arquivo de origem precisa ser selecionado novamente após recarga.
6. **Testes candidatos:** fatiamento 21/470, M017 em Miniflare, bloqueio operacional, rollback, retomada e integridade.

## Riscos e bloqueios
- A cada requisição NEXT o plano completo é recalculado **no servidor** para não confiar em SQL do navegador; custo de CPU num Worker Free permanece NÃO HOMOLOGADO. Nunca ativar F11B antes de aferição de runtime e eventual replanejamento se exceder 10ms CPU.
- M017 `empresa.ativo=0` protege dados incompletos inclusive em caso de rollback/deploy antigo; exige fluxo de recuperação e liberação, com anexos reais e pagamentos incertos conciliados.
- 17 referências de anexos no inventário anterior não são bytes copiados; FINISH não libera empresa.
- M016/F11 antiga deve permanecer protegida; quando `LICITA_PROD_F11_BATCHED_ENABLED=f11_batches_v1`, o apply atômico é proibido.
- Testes de frontend/UI/SQLite/Miniflare/Access e verificação diferencial Context do commit candidato **ainda não foram executados**.

## Próxima evidência
`node tools/f11-batches-check.mjs` em checkout da nova branch no Windows, depois ensaio Workerd local com limite CPU Free, HML isolada e backup/restauração. Somente depois discutir merge da PR dependente, migração real, Google Access e importação dos documentos.
