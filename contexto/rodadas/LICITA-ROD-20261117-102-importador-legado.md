# LICITA-ROD-20261117-102 — Importador relacional das planilhas

**Estado:** CANDIDATO_IMPLEMENTADO_SEM_HOMOLOGACAO  
**Data:** 17/11/2026  
**PR/branch:** #51 draft, `feat/operacao-esposa-migracao-email-20261117`, stacked sobre #50.

## Mandato executado

O gestor autorizou desenvolver o importador das planilhas para a empresa que será vinculada ao login Google Cloudflare Access de `lunaris.licitacoes@gmail.com`. **Não** autorizou escrita em D1 produtivo antes de testes, confirmação da empresa, backup e revisão. Gabi/Gemini permanece congelada.

### Arquivos implementados

- `migrations/0015_f11_legado_staging.sql`: armazena integralmente campos/linhas originais e referências de anexos pendentes, isolamento por empresa, FK de lote. **Não aplicada remotamente**. A antiga 0015 de convites não existe mais nesta branch.
- `web/src/r7/legacy-import-transform.mjs`: mapeamento tipado das 21 abas para D1: campos financeiros em centavos, quantidades milésimos, datas civis Excel serial, enum e FK; sistemas financeiros e operações com `origem_dado='LEGADO'`, `conferencia='PENDENTE'`.
- `web/src/r7/legacy-import-plan.mjs`: contrato 350 campos, duplicidades, IDs, FK e escopos compostos; impressão digital SHA-256 por linha/snapshot; lote único/tenant, `lotes_migracao`, `migracao_referencias`, dados JSON completos, 17 links anexos, baixa somente quando valor/data completos; histórico de notificações DESLIGADO e sem replay. Limite 750 registros na primeira versão para evitar transação excessiva.
- `web/ui/worker/f11-legacy-import.mjs`: `preview`, `apply` e `status`; JWT Access RSA/AUD/ISS, permissão ADMIN e tenant exato; bloqueio por default, flags distintas de prévia e aplicação com fingerprint aprovado, confirmação humana, destino sem registros operacionais, cron inativo, `db.batch` atômico e conferência pós-commit. **Não publicado**.
- `web/ui/src/tools/LegacyMigrationPanel.tsx`: painel admin em Configurações; carrega JSON privado extraído do ZIP e mostra erros, totais e impressão digital; importar requer frase exata e a liberação adicional do Worker.
- `web/tests/f11-legacy-import.test.mjs`: testes escritos de contrato, valores/datas, 21 abas, D1 SQL colunas, FKs, ausências/duplicidades, baixa incompleta, limite e bloqueio de gate. **Não executados na suíte Node do repositório**.

### Resultados preliminares e limites da prova

Leitura somente leitura de Google Sheets em 17/11/2026: **21 abas, 350 cabeçalhos, 470 linhas** (39 boletos, 300 notificações históricas). Plano com **1.437 INSERTs**, 17 referências a anexos, 10 quitações completas e 1 pagamento sem valor (aviso não bloqueante), 0 problemas bloqueantes. Total nominal: **5.443.628 centavos**, total de baixas completas **1.938.782 centavos**. As quantias são agregados não conciliados com D1 real.

Ensaio sintético com registros em **todas as 21 abas** produziu **65 instruções SQL**; verificação estática encontrou zero tabelas/colunas faltantes no DDL `0001` + `0015`. Esses ensaios usam digest sintético para não precisar de runtime Workerd; NÃO são execução Node/Vitest/Miniflare nem validação transacional no SQLite D1. A fonte Google continua mutável e o snapshot privado anterior tinha 466 registros: deve ser renovado na janela real.

### Gates de aceite antes do corte

1. Rodar suite Node/Vitest/Miniflare + TypeScript/Vite e migração SQL em SQLite/D1 local contra dados **sintéticos**; corrigir falhas e validar rollback, indices, FK e permissões.
2. Confirmar entidade/empresa de destino no D1 PROD; a primeira importação exige empresa **vazia** de registros operacionais (não mesclar cadastros manuais).
3. Habilitar somente Google via política Cloudflare Access restrita à operadora, JWT real e vínculo interno; sem convite/login próprio.
4. Backup D1 PROD reversível e 0015 aplicada após ensaio, sem reciclar migrações históricas.
5. Recapturar snapshot Google e anexos; comparar fingerprints/valores/contagens, proteger PII e links. Aplicar com flag/sha aprovada e acompanhamento.
6. Conferir D1 gravado com contagens, títulos, baixas, notificações históricas e anexos pendentes. Caso pós-commit falhe, **não reexecutar às cegas**; consultar lote e reconciliar.
7. Migrar bytes dos 17 links pelo Google Drive F8 OAuth com autorização e hash, sem apagar origem.
8. Ativar notificações somente após conferência financeira; jamais reativar avisos históricos/Gemini.

Nenhum arquivo real enviado ao GitHub. Nenhuma escrita externa ou produção.
