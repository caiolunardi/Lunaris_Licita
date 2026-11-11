# R7 — caminho de ativação funcional A0–A6 sem arriscar os dados reais

**Premissa:** F0–F10 já foram implementadas como interface e componentes visuais e integradas à `main` pela PR #32. Isso não equivale à homologação funcional. A1–A6 são a sequência para transformar essa interface em um sistema operacional, com backend, identidade, documentos, migração e segurança.

## Sequência consolidada

| Etapa | Trabalho | Critério de saída |
| --- | --- | --- |
| **A0 — Consolidação** | Reconciliar PRs #33–#36 sobre a `main` atual; preservar commits posteriores; alinhar contexto, CI pública de laboratório e handoffs privados. | Branch/PR revisável, sem alteração de produção, sem perda de histórico, CI pública 507/507 PASS e verificador de contexto privado sem erros. |
| **A1 — Identidade** | Homologar F1/F2 no Worker HML isolado: JWT RS256, Access, membership, papéis, tenant, revogação, CAS, Origin e cadastros sintéticos. | Provas HTTP remotas positivas e negativas, duas empresas sintéticas, rollback 503 e nenhuma rota alternativa pública. |
| **A2 — Financeiro** | Homologar F3–F7 no HML após A1: títulos, recorrências, pagamentos, estornos, compras, remessas, notas, recebíveis e caixa. | Matriz R7 de 58 contratos E2E remotos, dinheiro em centavos, idempotência, atomicidade, concorrência e segregação entre empresas. |
| **A3.1 — Documentos HML** | Homologar F8 com D1/R2 privado, JWT/ACL, upload, download, versões, read-back e SHA-256. | Testes Workerd/D1/R2, replay, Origin, tenant e falhas aprovados; nenhuma referência real/LEGADO ou exclusão indevida. |
| **A3.2 — Drive e backup** | OAuth Drive segregado para pasta de HML, provedor de backup em domínio de falha independente e recuperação real. | Upload/download byte a byte, SHA, idempotência, falha parcial, restore comprovado e retenção sem apagar prematuramente o R2. |
| **A4 — Migrador** | Exportador read-only e importador paginado/idempotente em HML; mapeamento dos 350 campos, IDs, históricos, recorrências, anexos e quarentena. | Snapshot consistente da origem, reconciliação integral por entidade/valor/data/vínculo/hash e reexecução sem duplicidade nem efeitos colaterais. |
| **A5 — Auditoria E6** | Auditoria adversarial independente sobre o candidato completo A1–A4 e evidências. | Parecer independente; nenhum achado alto/crítico aberto; IAM, concorrência, segredos, egress, documentos, dinheiro, backup, migração e rollback examinados. |
| **A6.1 — Ensaio de corte** | Simular snapshot, delta/freeze, backup, migração completa em HML, conferência humana e rollback. | Reconciliação 100% do snapshot de ensaio e rollback reproduzível, sem alterar a origem. |
| **A6.2 — Corte produtivo** | Após autorização humana específica, backup final, snapshot/delta, migração para D1/R2 produtivos, smoke e acompanhamento. | Origem=destino por registros, saldos, datas, vínculos e SHA; aceite formal; plano de retorno executável. |

**Correção de nomenclatura:** A5 corresponde à auditoria independente **E6**. F6 é a fase visual de remessas e notas fiscais e não deve ser confundida com E6.

## Estado comprovado em 09/11/2026

- A0: PRs #33–#36 estão empilhadas. A branch de consolidação usa a `main` atual `5d13569d43ec1d9cbdfd3375f71fdf8431d8c7cb` e incorpora o HEAD A3 `4dccdd1d554baa001ae32fe9eb53b2893ffa8997`; PR draft #37. Testes integrados ainda precisam ser executados no SHA consolidado.
- A1: implementação local e CI verde no SHA da PR #34; nenhuma prova remota de IAM/Worker candidato.
- A2: candidato local; integração 12/12 PASS após remediação de fixture. Actions da PR #35 falhou antes das etapas; não houve execução dos testes nesses jobs.
- A3.1: gate Node 5/5, Workerd/D1/R2 6/6 e regressões F8/R7 pós-patch aprovadas na CI pública (507/507 suíte total). A3.2 Drive/backup/restore não implementada.
- A4: inventário read-only preliminar de 21 abas, 350 campos, 355 linhas observadas e 16 PDFs por metadados. Bytes/SHA dos PDFs não verificados; importador real ausente.
- A5/E6 e A6: não iniciadas.

## Paralelização segura

Enquanto A0 fecha a consolidação e as regressões locais, A3.2 e A4 podem ser projetadas offline e com fixtures sintéticas. A homologação remota continua em ordem: A1 antes de A2; A3 remota após IAM; A4 em HML após os serviços necessários. A5 só audita o candidato completo. A6 só começa depois de E6 e backup/restore comprovados.

## Fora do caminho crítico inicial

Gabi com Gemini real, SMTP/e-mails, cron e arquivamento automático R2→Drive após 24 meses podem permanecer desligados durante a homologação do núcleo. Não podem ser adiados: backup/restore, IAM, integridade financeira, recorrências, documentos vinculados e prevenção de dupla importação.

## Regras de segurança

- Manter `wrangler.jsonc` da produção visual sem D1/R2/flags e `wrangler.hml.jsonc` fail-closed/dummy até provisionamento supervisionado.
- Não remover `test_local_only` por conveniência nem montar o roteador R7 em produção antes de gates específicos.
- Não repetir migrations já aplicadas no D1 HML; nunca executar `--remote` sem plano/backup/aceite específico.
- Não importar, baixar, copiar ou alterar Sheets/Drive reais durante A0–A5; origem continua preservada.
- Histórico de notificações não deve gerar novos envios; importação é sem side-effects.
- Merge em `main`, deploy, D1/R2 produtivos e cutover são decisões separadas; CI verde não autoriza nenhuma delas.

## Dependências humanas

- Cloudflare: Access All traffic, hostname HML, binding exclusivo D1/R2 HML, contas permitidas/negadas e rollback.
- Google Drive: consentimento OAuth separado e pasta de homologação.
- Backup: provedor e domínio de falha distintos de Google/Cloudflare, com restore verificável.
- Origem: snapshot consistente e janela de delta/freeze somente na fase final.
