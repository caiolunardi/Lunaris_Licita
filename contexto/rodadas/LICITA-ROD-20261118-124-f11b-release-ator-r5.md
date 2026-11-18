# LICITA-ROD-20261118-124 — F11B RELEASE: atestador R5 exigido no teste

- **ID:** `LICITA-ROD-20261118-124`
- **Sistema:** `licita`
- **Protocolo:** `context/v1`
- **Estado da rodada:** `RELATORIO_RECEBIDO`
- **Corte:** `2026-11-18`
- **PR:** #69, branch `fix/f11b-release-audit-20261118`.
- **SHA testado pelo gestor:** `be24d6c4a8c4b449b67a722734d2ee238dfe74ca`.
- **PR #68 homologado localmente e intacto:** `5536929a9a60be341abdbd507607b77f4ada1694`.

## Evidência operacional

Com `git pull --ff-only` seguido de `node --test web/integration/f11-batches-d1.test.mjs` no Windows, **4/5 testes Miniflare passaram**, incluindo BEGIN/lock, recuperação IAM, lotes atômicos e FINISH. O único erro do teste novo RELEASE, linha 178, foi:

```
AssertionError: /versao sem copia R2\/Drive verificada por hash e tamanho/
Actual: D1_ERROR: R5: verificar versao exige operacao com ator: SQLITE_CONSTRAINT_TRIGGER
```

## Causa confirmada no SQL

`migrations/0003_ddl_v1r_r5.sql` declara o trigger `trg_r5_versao_verificar_atribuir_ator`, que exige, em toda transição `documento_versoes.estado_integridade → VERIFICADO`, que o campo `operacao_id` refira uma linha de `operacoes` da **mesma empresa**, com `ator_id` ou `ator_original` informado. Não é permitido declarar um arquivo como verificado sem atestador. O módulo real F8 `web/src/r7/document-service.mjs` demonstra a sequência: INSERT `operacoes` com ator; INSERT `documento_versoes` PENDENTE com `operacao_id`; INSERT localização PENDENTE; comprovar bytes/hash/tamanho; UPDATE localização para VERIFICADO; UPDATE versão para VERIFICADO com `versao+1`.

## Reparação candidata

Somente o teste `web/integration/f11-batches-d1.test.mjs` foi ajustado para criar, no tenant sintético, uma operação NATIVA de verificação `op-f11-docverify` ligada ao usuário ADMIN já cadastrado (`admin1`), `estado=CONCLUIDA`, `conferencia=VALIDADO`. O teste confere existência do ator, sua conta ativa e seu vínculo ADMIN no mesmo tenant, e inclui `operacao_id` no INSERT da versão PENDENTE. Os gatilhos R5, A03, a imutabilidade do SHA e a proteção do RELEASE continuam íntegros. NÃO converter alegação legada em prova: a operação de teste é fictícia; no mundo real a verificação do R2/Drive e o usuário Access deverão ser obtidos de evidência verdadeira.

## A verificar

- **Novo SHA não foi testado no Windows após esta correção.** Reexecutar somente `node --test web/integration/f11-batches-d1.test.mjs` na branch #69 atualizada; exigir 5/5 PASS.
- Depois fazer `node tools/f11-batches-check.mjs` completo, verificar TypeScript, Node F11, M017, F11 original, M015, F1, Vitest 110/110, build/budget, contexto diferencial e `F11_BATCHES_LOCAL_SCOPED_GATES_PASS`.
- Seguem pendentes ensaio Workerd CPU Free/HTTP com Access JWT, transferência real dos bytes e reconciliação de anexos financeiros, janela de backup e autorização explícita de migração. Sem merge, deploy, D1 remoto, flags, acesso Google nem dados reais.
