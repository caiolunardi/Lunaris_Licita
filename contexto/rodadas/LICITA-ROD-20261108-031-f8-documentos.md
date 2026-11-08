# LICITA-ROD-20261108-031 — F8 biblioteca e arquivos verificados

- **Sistema:** licita
- **Protocolo:** context/v1
- **ID:** LICITA-ROD-20261108-031
- **Estado da rodada:** EM_EXECUCAO — código local sob validação, encerrar após CI documental final.
- **Corte:** 08/11/2026, America/Sao_Paulo.
- **Mandato:** entregar F8 com UI acessível a pessoas leigas, Worker, D1+R2 sintéticos, testes e handoff para F9. Nenhuma promoção remota.
- **PR:** [#29](https://github.com/caiolunardi/Lunaris_Licita/pull/29) draft, branch feat/frontend-f8-documentos-arquivo-20261108, base F7 SHA 4efb028689b46dd933a5d023b93b19ca707594dc.
- **Âncora:** Licita-Round: LICITA-ROD-20261108-031.
- **Gates:** F8_REMOTO=BLOCKED; R7_E5_FUNCIONAL=OPEN; R7_E6=OPEN; MERGE=NO; DEPLOY=NO; MIGRACAO_LEGADO=NO.

## Entrega técnica

- Biblioteca /documentos com seleção por empresa, busca, lista, detalhe, histórico de versões, download verificado, botões orientados e guia "Anexar documento" com três passos. Tipos ligados a licitação, empenho, compra, envio, NF, conta a pagar e receber, pagamento/recebimento.
- React em web/ui/src/documents/DocumentsPage.tsx, types.ts, fixtures.ts; lazy no App.tsx, estilos responsivos. Demonstração apenas fictícia sem upload/backup real.
- BFF web/ui/worker/f8-files.mjs: GET acervo/owners/ficha/versão/conteúdo/revisão de guarda/ledger e POST stream de documento e nova versão. JWT RS256/JWKS, sessão não revogada, role, empresa, ACL negativa em documento/vínculo/versão/proprietários e ascendentes; stream R2 <=8 MiB, metadados, hash SHA-256 com read-back antes de confirmação D1.
- web/ui/worker/f8-version-stream.mjs: versão nova binária, D1.batch, journal idempotente e CAS, preserva bytes originais. A aferição do resultado do D1.batch requer mudanças numéricas positivas, não igualdade 1, pois gatilhos de auditoria podem elevar o total de alterações. Nenhuma exclusão por rollback remoto.
- Política de guarda: R7 reviewArchiveEligibility somente para vinculação à LICITAÇÃO, mínimo 24 meses desde encerramento + obrigações e bloqueios conferidos + Drive verificado + backup restaurado + sobreposição 30 dias. deleteR2Authorized=false sempre. Sem adaptadores externos reais, cópia Drive+backup retorna 503; nenhuma automação de 24m nem R2.delete foi implementada.
- Documento COMPROVANTE_RETENCAO com dono conta_receber, papel COMPROVANTE_CREDITO e versão íntegra é integrado com atestado financeiro ADMIN da F7; não representa crédito bancário.
- [decisão F8](../../docs/frontend/ADR_F8_DOCUMENTOS_ARQUIVO_V1.md), [contrato de API](../../docs/frontend/F8_API_CONTRACT_V1.md), [matriz](../../docs/frontend/F8_TEST_MATRIX_V1.md), [roteiro de leigos](../../docs/frontend/F8_USABILIDADE_DOCUMENTOS_V1.md), [handoff F8→F9](../HANDOFF_F8_F9_20261108.md).

## Provas e obrigações

- Workflow novo .github/workflows/f8-documents.yml (15 testes Workerd/R2/D1 no checkpoint 3c71f747b1cc8c43757005771cfbb56c5132370f; CI 42517594453 SUCCESS) cobre upload, versão, hash, ACL, tenant, políticas e retenção F7. UI Vitest/Chromium e regressões F1–F7 devem ser verificados na CI em HEAD funcional e novamente HEAD documental.
- Nenhum dado real, Access externo, OAuth Drive, backup independente, storage Cloudflare remoto, migration real, deploy ou merge foi feito.
- **Pendências de release:** R7 E5 funcional e E6 independente, integração Drive verdadeira/backup restaurado, política automática e cron, expurgo com revisão humana, 10 GB/quotas, análise de malware, pesquisa UX com usuários leigos, a11y e performance de campo, concorrência/volume. Não confundir CI local com autorização de produção.
- A rodada só pode mudar para ENCERRADA após 10/10 workflows SUCCESS no HEAD documental final, atualização do STATUS e verificador context/v1 zero erros.
