- **ID:** `LICITA-ROD-20261121-139`
- **Sistema:** `licita`
- **Protocolo:** `context/v1`
- **Estado da rodada:** `RELATORIO_RECEBIDO`

# LICITA-ROD-20261121-139 — H1 pré-check ocupação HML, somente leitura

- **Data:** 21/11/2026
- **Estado:** `ACEITO_AMOSTRA_READ_ONLY` — log Windows 8/8 PASS, com registros presentes
- **PR:** #71 em rascunho; branch `feat/f11d-reconciliacao-anexos-20261120`
- **F11D:** 37/37 testes locais anteriormente aprovados; nenhum código funcional alterado na rodada.
- **H0:** 17/17 local PASS, `HML_EXISTS_SEPARATE`, 3 D1 listados, PROD nome e UUID confirmados, HML nome encontrado com UUID distinto.
- **H1 schema:** **8/8 testes Windows PASS**, `F11_H1_HML_SCHEMA_READ_ONLY_PASS`; `lunaris-licita-hml` tem **49 tabelas de aplicação**, **255 triggers**, `empresas` e `operacoes` presentes, **0 de 4 tabelas F11**. O teste foi somente de `sqlite_master`, `businessRowsChecked=false`, `migrationsApplied=false`, `writes=false`. Nenhum deploy/produção foi alterado.

## Decisão

**Reutilizar o D1 HML existente**, não criar outro banco. Antes de qualquer M016–M018 de homologação, conferir se existem registros de testes anteriores. A presença das 49 tabelas e 255 gatilhos não comprova integridade, zero dados nem quais migrations exatas estão aplicadas. A HML no Git permanece **placeholder/503** e desligada. A configuração CPU Workers Paid 60 s ainda não foi confirmada no deployment. Não se deve modificar HML até avaliação de ocupação, backup e aprovação específica.

## Incremento seguro preparado (sem execução Windows)

1. `tools/f11-h1-hml-occupancy-diagnostic.mjs`: parser somente de seis `COUNT(*)` (empresas, usuarios, usuarios_empresas, operacoes, documentos, titulos_pagar). Suprime campos adicionais, PII, tokens, UUIDs e SQL bruto. Diferencia `HML_SAMPLE_EMPTY` de `HML_SAMPLE_HAS_ROWS`. Marca explicitamente `completeDatabaseAudit=false`, inclusive quando seis contagens forem zero.
2. `tools/f11-h1-hml-occupancy-diagnostic.test.mjs`: **8 testes sintéticos** contra forma de retorno D1, contagens inválidas, valores positivos, saída malformada, PII e restrição de escopo. A lógica foi exercitada sobre o arquivo obtido do GitHub e todas as situações representativas deram resultado esperado; **não há execução Windows do arquivo de testes ainda**.
3. `tools/f11-h1-hml-occupancy-readonly.ps1`: primeiro executa apenas os oito testes do parser, revalida `wrangler d1 list --json` com `HML_EXISTS_SEPARATE` (incluindo nome+UUID PROD), e somente então executa um único `SELECT` contendo seis subconsultas `COUNT(*)` **na D1 nominal `lunaris-licita-hml`**. Sem linhas de clientes, nenhum SQL PROD, credencial, DDL, DML, migration, deploy, flag, upload, arquivo histórico ou OAuth.
4. Se alguma tabela for inexistente, a consulta falhará com diagnóstico redigido. **Não criar tabela automaticamente.** Se houver dados, investigar origem e retenção antes de qualquer limpeza; nunca fazer DELETE/RESET automático.

## Próximo comando único no Windows (somente leitura)

```powershell
cd D:\Projetos\Lunaris_Licita
git pull --ff-only
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\tools\f11-h1-hml-occupancy-readonly.ps1
```

**O que será provado:** apenas se essas **seis tabelas** possuem registros (contagens agregadas). Não declarar a HML inteira vazia com base em uma amostra. Depois disso, planejar a auditoria completa da HML, backup/restauração e só então H1 CPU sintético. Antes de executar qualquer teste com escrita na HML, solicitar autorização separada.

## Evidência Windows — R139 aprovada no escopo da amostra (21/11/2026)

O operador atualizou a branch no Windows (`git pull --ff-only` até **`ba5de7894ca5b5e1ef4db39f3a99ace7c489c725`**) e executou `f11-h1-hml-occupancy-readonly.ps1`. Evidências:

- **8/8 testes Node PASS**, `F11_H1_HML_D1_SEPARATE_VERIFIED`, `F11_H1_HML_OCCUPANCY_SAMPLE_PASS`, `F11_H1_NO_REMOTE_WRITE`.
- `F11_H1_HML_OCCUPANCY_DIAG {"status":"HML_SAMPLE_HAS_ROWS","readOnly":true,"counts":{"empresas":3,"usuarios":1,"vinculos":3,"operacoes":1,"documentos":0,"titulos":0},"checkedTables":6,"completeDatabaseAudit":false,"migrationsApplied":false,"writes":false}`.
- **A HML NÃO está vazia.** Há 3 empresas, 1 usuário, 3 vínculos e 1 operação já registrados; não inferir se esses dados são descartáveis. Outras 43 tabelas de aplicação ainda não tiveram ocupação avaliada.
- **Não houve acesso SQL ao PROD nem escrita, migration, deploy ou alteração do Worker**. O script não leu detalhes pessoais, somente contagens.

**Veredito:** `ACEITO_AMOSTRA_READ_ONLY`; **não** autoriza limpar ou migrar o banco HML. Próximo passo: verificar ocupação de **todas as 49 tabelas** e `PRAGMA quick_check` / `foreign_key_check` na HML, com resultados sanitizados; preparar backup antes de qualquer alteração remota.

## Gates que continuam bloqueados

- M016–M018 em HML e em PROD; BEGIN/FINISH/RELEASE, teste de carga remoto, upload Drive, merge/deploy/flags, banco novo, backups que alterem recursos.
- Migração dos **486 registros** e **17 PDFs reais**; fontes originais preservadas.
- CPU 60 s efetiva no Workers Paid, Access/Drive/rotas reais, restauração D1 e capacidade remota ainda **não atestadas**.
