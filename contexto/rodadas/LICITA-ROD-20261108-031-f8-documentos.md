# LICITA-ROD-20261108-031 — F8 biblioteca e arquivos verificados

- **Sistema:** `licita`
- **Protocolo:** `context/v1`
- **ID:** `LICITA-ROD-20261108-031`
- **Estado da rodada:** `ENCERRADA` — exclusivamente código e testes locais; E5/E6, UX humana e release não homologados.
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

## Provas do checkpoint funcional

**Checkpoint de F8 no SHA 3c71f747b1cc8c43757005771cfbb56c5132370f:** [F8 R2/Workerd/D1 15/15](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/42517594453); [F0 UI 42/42 Vitest, Chromium 36/36 em 390/768/1280 e performance](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/42517594259); [f1](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/42517594277), [f2](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/42517594286), [f3](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/42517594357), [f4](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/42517594287), [f5](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/42517594208), [f6](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/42517594218), [f7](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/42517594285) e [CI raiz/context/v1](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/42517594290) **10/10 workflows SUCCESS**. Raiz 165/165 testes Node, 130/130 Workerd, zero erros de contexto. Transferência gzip: 71399/122880 JS inicial, 11247/40960 maior chunk sob demanda, 143013/245760 JS total, 9426/32768 CSS. **Revalidar também os 10 CIs no SHA documental final.**

## Provas e obrigações

- Workflow novo .github/workflows/f8-documents.yml (15 testes Workerd/R2/D1 no checkpoint 3c71f747b1cc8c43757005771cfbb56c5132370f; CI 42517594453 SUCCESS) cobre upload, versão, hash, ACL, tenant, políticas e retenção F7. UI Vitest/Chromium e regressões F1–F7 devem ser verificados na CI em HEAD funcional e novamente HEAD documental.
- Nenhum dado real, Access externo, OAuth Drive, backup independente, storage Cloudflare remoto, migration real, deploy ou merge foi feito.
- **Pendências de release:** R7 E5 funcional e E6 independente, integração Drive verdadeira/backup restaurado, política automática e cron, expurgo com revisão humana, 10 GB/quotas, análise de malware, pesquisa UX com usuários leigos, a11y e performance de campo, concorrência/volume. Não confundir CI local com autorização de produção.
- A rodada ENCERRADA registra implementação local com 10/10 CI no SHA funcional; o HEAD documental final deve ser validado novamente antes de iniciar F9. Nunca confundir com liberação de produção.
