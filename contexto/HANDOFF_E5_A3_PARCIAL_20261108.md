# Handoff canônico — A3.1 código pronto para teste; A3.2 ainda aberta

Data 08/11/2026. Branch feat/r7-e5-a3-documentos-hml-local-20261108 baseada em A2 4a4f9d3. [Rodada 037](rodadas/LICITA-ROD-20261108-037-e5-a3-documentos-hml.md) EM_EXECUCAO; não há teste remoto nem local Workerd executado por esta implementação.

## Ordem de retomada
1. Rodar [runbook A3](../docs/operations/R7_E5_A3_HML_RUNBOOK_V1.md) no Windows, registrar resultados e corrigir eventuais defeitos no SHA novo. Verificar F8 original e A2 regressão, além das negativas de upload/ACL.
2. Confirmar que o namespace R2 no HML e o D1 contêm somente fixtures e que Access está protegendo toda a aplicação; A1 JWT real ainda não atestado.
3. Em A3.2, implementar adaptadores Drive OAuth segregado e backup independente em domínio de falha distinto, com prova byte-a-byte SHA-256, restore testado, falhas INCERTA e reconciliação sem reenvio nem exclusão de arquivos.
4. A4: migrador idempotente das 21 abas/350 cabeçalhos/355 linhas observadas e 16 PDFs referenciados, mantendo origem intacta até E5/E6 e corte autorizado.
5. Não publicar a candidata A3 sem CI local efetiva, IAM mínimo HML e autorização; nunca tratar flags TESTE como prova de não-Pii em arquivos binários.
6. Não atualizar workers de produção, migrations --remote, segredos, e-mail/Gemini, dados/URLs de Drive ou reconfigurar IAM sem aprovação.

[ADR A3.1](../docs/architecture/ADR_R7_E5_A3_DOCUMENTOS_HML_V1.md) · [Matriz A2](../docs/operations/R7_E5_A2_TEST_MATRIX_V1.md).
