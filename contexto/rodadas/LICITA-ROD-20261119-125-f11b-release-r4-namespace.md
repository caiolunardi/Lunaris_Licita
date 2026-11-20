# LICITA-ROD-20261119-125 — F11B RELEASE: namespace R4 no teste

- **ID:** `LICITA-ROD-20261119-125`
- **Sistema:** `licita`
- **Protocolo:** `context/v1`
- **Estado da rodada:** `RELATORIO_RECEBIDO`
- **Corte:** `2026-11-19`
- **PR:** #69 `fix/f11b-release-audit-20261118`, empilhado no #68.
- **SHA executado pelo gestor:** `e4d43b8476a0dc7ac01b0329c183fa4574967069`.

## Evidência recebida no Windows (Python corretamente configurado)

Com `LICITA_PYTHON` obtido via `py -3`, `node --test web/integration/f11-batches-d1.test.mjs` voltou a executar a D1 local, com **4/5 PASS**. Os testes BEGIN/tenant lock, ADMIN Access, checkpoints/replay e FINISH passaram. O quinto avançou até a linha 197 e falhou somente na asserção de uma tentativa de INSERIR localização LEGADO diretamente VERIFICADO:

```
Esperado: /localizacao legado entra pendente/
Recebido: D1_ERROR: R4: localizador invalido ou fora do namespace:
          SQLITE_CONSTRAINT_TRIGGER
```

## Causa: outra restrição já existente, testada na ordem incorreta

A migration `migrations/0002_ddl_v1r_r4.sql` exige que toda `documento_localizacoes.provedor='R2'` use chave não vazia com prefixo exato `empresa_id + '/'`, além de recusar `//`, `/../`, `/./` e backslash. O teste sintético estava usando `teste/f11-anexo-ficticio` em vez de `company-batch/...`, logo falhava primeiro no namespace R4 e não alcançava o gatilho A03 desejado.

## Reparação (não testada no Windows neste novo SHA)

Somente `web/integration/f11-batches-d1.test.mjs` foi alterado:

1. Testa explicitamente que um INSERT **PENDENTE** com chave R2 fora do namespace retorna `R4: localizador invalido ou fora do namespace`.
2. Usa chave `company + '/f11/arquivo-ficticio'` como parâmetro SQL para a tentativa de nascer `VERIFICADO`, que deve ser bloqueada pelo gatilho A03 `localizacao legado entra pendente`.
3. Para seguir o fluxo, grava essa localização com mesmo namespace e estado `PENDENTE`, depois testa hash incorreto e sua imutabilidade.
4. Para a localização reparadora, usa outra chave exclusiva `company + '/f11/arquivo-copia-correta'` e continua testando verificação por hash/tamanho, atestador R5, mudança versionada, contagem final e RELEASE transacional.
5. Sintaxe JavaScript do teste examinada estaticamente; **sem execução Miniflare no novo commit**.

Os gatilhos R4, R5 e A03, a migração M017, a API Worker e o código de produção permanecem intactos. R2/Drive reais e comprovantes não foram tocados. O teste ainda usa localizadores sintéticos e não atesta a existência dos bytes.

## Próxima prova

No Windows (branch PR #69): `git pull --ff-only` seguido de `node --test web/integration/f11-batches-d1.test.mjs`, preservando a variável `LICITA_PYTHON` na sessão, ou configurando-a via `$env:LICITA_PYTHON=(& py -3 -c "import sys; print(sys.executable)").Trim()`. Exigir **5/5 PASS**. Só então `node tools/f11-batches-check.mjs` completo. CPU Free Workerd, Access JWT HTTP, cópia real de anexos, pagamentos em revisão e autorização para D1/produção ainda pendentes. PRs #67/#68/#69 continuam draft, sem merge/deploy/M017 remota.
