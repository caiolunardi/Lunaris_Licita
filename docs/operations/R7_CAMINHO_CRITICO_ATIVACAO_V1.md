# R7 — sequência de ativação mais curta sem colocar os dados reais em risco

**Objetivo:** transformar F0–F10 de UI publicada em aplicativo útil e migrar integralmente o legado. Primeiro homologar no `lunaris-licita-hml` com dados sintéticos; só depois de E6 independente e prova de backup, conectar D1/R2 produtivos. A configuração atual da main deve continuar servindo as telas; não substituir visual pelo canário HML.

### Linha de execução

| Rodada | Trabalho realizável imediatamente | Critério mensurável |
| --- | --- | --- |
| A1 — Runtime | Adaptar F1/F2 a HML, distinguindo host confiável por ambiente, flags e origin; nunca reutilizar `test_local_only` em produção | JWT RS256 válido/inválido/revogado, acesso negado, duas empresas sintéticas, nenhuma API aberta via hostname alternativo |
| A2 — Financeiro | Conectar F3/F4/F5/F6/F7 sob HML e autenticação já homologada | 58 contratos R7 E2E remotos + pagamentos/estornos/recorrências/caixa em centavos; idempotência e atomicidade |
| A3 — Documentos | F8 sob R2 HML privado + ACL, Drive OAuth real de homologação + backup independente | 16 anexos sintéticos/modelados, versões, SHA, recuperação, falhas parciais e prova de restore |
| A4 — Migrador | Exportador read-only Sheets/Drive, reconciliação por ID, versões, competência e estado; importador paginado em HML | 21 abas/350 campos e todas as linhas/links do **novo snapshot consistente**, sem alterações no legado |
| A5 — Segurança | E6 auditoria adversarial independente sobre candidato final de A1–A4 | Sem achado alto/crítico; replay/race/ACL/segredos/egress/ameaças GPT/Gemini e logs revisados |
| A6 — Corte | Backup/checkpoint; janela de sincronização/dual-write bloqueado; migração de lotes, contas, arquivos; testes humanos | origem=destino por entidade, montante, datas, vinculação e SHA; rollback documentado e fonte intocada |

**Adiar fora do caminho crítico sem perder dados:** Gabi Gemini real, disparo de e-mails, cron para alertas e guarda automatizada R2→Drive após 24 meses. **Não adiar** backup/restore, IAM, valores/recorrências, R2 de documentos vinculados ou prevenção de dupla importação.

### Primeiro trabalho de código após esta pré-auditoria

Criar branch de remediação A1 que **não modifique a main produtiva**: Worker HML isolado, manifest sem placeholders, gate por ambiente, Access obrigatório e testes de API 403/401/503/200; seguir com A2 somente após A1 remoto. Não executar uma migration já aplicada no D1 HML, não sobrescrever código de produção, não usar `--remote` contra D1 real antes de autorização e backup.

### Dependências humanas/integradores

- Cloudflare: confirmação da policy Access **All traffic** e origem/hostname HML, provas de duas identidades e a negação de acesso externo; jamais usar URL workers.dev pública.
- Google Drive: consentimento OAuth próprio `drive.file` para uma pasta de homologação/arquivo, não confundir com o login do Google/Access.
- Provedor de backup independente: conta e domínio de falha distintos dos dados em Cloudflare e Google Drive, API HTTPS de put/get/restore.
- Origem antiga: manter Apps Script ativo e somente leitura para esta pré-auditoria, depois escolher janela de corte e rotina de delta; não desligar ou migrar automaticamente agora.

### Atualização A1 — 08/11/2026
Implementação **local** em [PR #34](https://github.com/caiolunardi/Lunaris_Licita/pull/34): Worker candidato F1/F2 HML, host literal, JWT/roles e entidades sintéticas. **A1 remota NÃO atestada**, precisa [runbook](R7_E5_A1_HML_RUNBOOK_V1.md). Permanecem 503 todas as demais rotas; manifest HML versionado continua dummy e main produtiva permanece visual sem D1/R2. A2 financeiro só depois de comprovar IAM real no HML.

### Atualização A2 — 08/11/2026
Código do candidato financeiro F3–F7 e testes estão na [PR #35](https://github.com/caiolunardi/Lunaris_Licita/pull/35), porém **não foram homologados localmente**: na primeira CI, todos os jobs falharam antes de receber runners (steps=[], 0ms). [Runbook A2](R7_E5_A2_HML_RUNBOOK_V1.md), [matriz](R7_E5_A2_TEST_MATRIX_V1.md), [ADR](../architecture/ADR_R7_E5_A2_FINANCEIRO_HML_V1.md). HML permanece 503, F1/F2 A1 remoto aberto. Programação A3 pode ser preparada OFFLINE, mas A2 não deve avançar a publicação sem CI e prova mínima A1. O usuário escolheu agrupar homologação humana após A3/A4. Todos os 58 contratos R7 E5 remoto e E6 seguem pendentes.
