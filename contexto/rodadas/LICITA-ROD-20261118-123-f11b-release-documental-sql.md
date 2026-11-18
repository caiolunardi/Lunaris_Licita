# LICITA-ROD-20261118-123 — F11B: sequência legal de verificação documental

- **ID:** `LICITA-ROD-20261118-123`
- **Sistema:** `licita`
- **Protocolo:** `context/v1`
- **Estado da rodada:** `RELATORIO_RECEBIDO`
- **Corte:** `2026-11-18`
- **PR:** #69 (correção empilhada sobre #68), branch `fix/f11b-release-audit-20261118`
- **SHA executado pelo gestor:** `2aa0d9ba4ed40a58e8af30fc5081940236274570`

## Resultado recebido (Windows)

A execução explícita `node --test web/integration/f11-batches-d1.test.mjs` no SHA `2aa0d9b` retornou **4/5 PASS**. Os testes BEGIN (lock F1–F9), recuperação ADMIN via Access sem nova conta, checkpoints transacionais/replay e FINISH de conciliação passaram. Falhou apenas o novo cenário RELEASE, em `web/integration/f11-batches-d1.test.mjs:160`:

```
D1_ERROR: nova versao deve iniciar pendente: SQLITE_CONSTRAINT_TRIGGER
```

A causa é verificável no DDL V1: `trg_versao_nova_exige_pendente` impede `INSERT documento_versoes.estado_integridade='VERIFICADO'`. Além disso, `trg_localizacao_legado_inicia_pendente` impede inserir localização LEGADO diretamente como `VERIFICADO`; `trg_versao_verificada_requer_localizacao` exige localização R2/Drive com hash e tamanho coincidentes; `trg_documento_versoes_no_update` obriga incremento de `versao` e não alterar bytes; `trg_localizacao_identidade_imutavel` veda alterar hash de localização que já saiu de PENDENTE.

## Correção preparada — TESTE, NÃO AFROUXAR DDL

Somente o teste `web/integration/f11-batches-d1.test.mjs` foi ajustado:
1. Afirma que inserir versão inicialmente VERIFICADA é recusado; cria versão `PENDENTE` com hash/tamanho preenchidos.
2. Atualiza a referência de anexo para `VERIFICADO`, mantendo `countUnverifiedLegacyAttachments=1` enquanto não há localização/versão comprovadas; `verifyImport` continua verdadeiro por conferir contagem TOTAL de referências.
3. Verifica negativa de UPDATE da versão sem cópia, e negativa de inserir localização LEGADO já `VERIFICADO`.
4. Cria localização R2 fictícia inicialmente `PENDENTE`, avança para `VERIFICADO` com hash divergente: conferência segue bloqueada e versão não pode progredir.
5. Afirma imutabilidade do hash da localização verificada. Cria **nova localização** inicialmente PENDENTE com hash e tamanho corretos; transiciona para VERIFICADO e só então atualiza a versão para VERIFICADO com `versao=versao+1`.
6. Exige `countUnverifiedLegacyAttachments=0` e `verifyImport=true` antes de reativar empresa na mesma transação do job/lote, checando ACL e FKs.

**Nenhum gatilho foi alterado ou desativado.** O teste usa localizadores e hashes sintéticos no D1 Miniflare; não demonstra que os bytes existem realmente em R2/Drive, assunto pendente antes do corte.

## Próxima evidência necessária

Executar novamente `node --test web/integration/f11-batches-d1.test.mjs` após buscar o novo commit na branch #69. Se 5/5 PASS, executar `node tools/f11-batches-check.mjs` integral, incluindo TS, Miniflare F11/M015/F1, 110 Vitest, build, Context delta e gates. **Nenhum dos dois testes foi executado ainda no novo commit após esta correção.**

Sem merge, deploy, M017 PROD, flags, notificações, Google Sheets ou dados reais alterados. PR #69 em draft, PR #68 SHA homologado intacto, CPU Free e integração real de anexos pendentes.
