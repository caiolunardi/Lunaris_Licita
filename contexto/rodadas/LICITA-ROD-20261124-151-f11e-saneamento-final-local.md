# R151 — F11E: saneamento final local

- **ID:** `LICITA-ROD-20261124-151`
- **Sistema:** `licita`
- **Protocolo:** `context/v1`
- **Estado da rodada:** `BLOQUEADA`
- **Detalhe operacional do estado:** `DADOS_APROVADOS_TESTES_PASS_DOCUMENTOS_BLOQUEADA_POR_FONTE_PRODUCAO_NAO_PRONTA`
- **Branch:** `feat/f11e-docker-migracao-20261124` (sobre a rodada R150)

## Mandato

F11E saneamento final local (24/11/2026): corrigir na causa as 8 falhas `unit`/`legacy-d1`, produzir
inventário documental privado dos 17 anexos, completar e testar localmente a sequência de promoção até
RELEASE com retomada e integridade, reforçar a prova do backup e reexecutar o pipeline Docker preservando
o volume. Sem deploy, migrations remotas, importação Cloudflare, flags, RELEASE produtivo ou Google Drive.

## Commits

- `1d80a54` test(f11): 8 expectativas obsoletas atualizadas (sem skip, sem afrouxar isolamento).
- `0c94029` fix(f11e): overlay `worktree` perdia o primeiro arquivo alterado (`git status` com trim).
- `ac2456c` feat(f11e): sequência completa F11D até RELEASE, prova de backup BK1–BK9 e inventário privado.

## Causa e correção das 8 falhas

- `legacy-d1` (4): o `before()` exigia 17 migrations; a M018 (F11D, `6c76e22`) é legítima → 18, com
  asserções explícitas de 0017/0018.
- E5 HML (3): `buildMigrationManifest` congelava a lista em 13 arquivos e lançava erro com 0014–0018.
  Agora aceita somente as 13 E5 mais um prefixo exato das 5 migrations revisadas, fixadas por nome e
  SHA-256 (qualquer outra, pulada ou alterada → `migration_list_changed_manual_review_required`); o
  manifesto continua cobrindo só as 13. Novo teste negativo (0019 desconhecida, conteúdo alterado, salto).
- F8/F9 (1): proibia qualquer F11 no roteador, mas a integração F11 é intencional e travada (R148). O
  teste agora exige a trava `f11ProdReleaseGate` antes de qualquer rota, `F11_PRODUCTION_ROUTES_LOCKED=true`
  e 503 para todas as rotas do painel; mutações (remover a trava ou desligá-la) reprovam o teste.

## Resultados reais (Windows, Docker, modo `head` em `ac2456c`, volume preservado)

- Suítes: unit 326/326, h1a, f11d 37/37 (Context diferencial PASS), legacy-d1 4/4, batches-d1 6/6,
  f11e 11/11, context-delta PASS; context-full informativo (244 erros históricos).
- Dados: 486 registros, 1486/1486 statements, R1–R14 e P1–P6 PASS, auditor 0 falhas críticas, revisão
  financeira 0 → **APROVADO**.
- Documentos: 17/17 localizadores de arquivo do Google Drive (15 Boletos.Arquivo, 1 comprovante,
  1 proposta), 17 IDs distintos, todos suportados pela F11D; nenhuma cópia local (fontes autorizadas: 0
  PDFs, XLSX sem objetos embutidos) → **BLOQUEADA_POR_FONTE**. Inventário completo apenas no volume e em
  `F11E_SAIDA_DIR/documentos` (privado).
- Ensaio local E1–E6 PASS (com PDFs sintéticos nos testes a sequência chega a `LIBERADO`);
  `promover --alvo cloudflare` recusado (11 motivos, incluindo `backup_sem_prova_de_restauracao`).
- Prontidão para produção: **NAO_PRONTA**.

## Dependências do responsável

1. Os 17 PDFs: download manual pela conta Google com acesso aos arquivos (ou autorização expressa para
   leitura `drive.readonly` limitada a esses arquivos) e cópia em `F11E\anexos-entrada` com o ID do Drive
   no nome; o mapa é gerado automaticamente.
2. Export do D1 PROD + metadados para `verificar-backup` (BK1–BK9).
3. Autorizações separadas: M016–M018 em PROD, deploy que destrave a trava F11 e flags, ID da empresa
   operadora em produção e sessão Access da operadora.

## Comando para repetir

`docker compose run --rm migrador validar`
