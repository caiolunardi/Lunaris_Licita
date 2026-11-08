# ADR F8 — documentos vinculados, íntegros e protegidos

- **Data:** 08/11/2026, America/Sao_Paulo.
- **Branch:** feat/frontend-f8-documentos-arquivo-20261108, [PR draft #29](https://github.com/caiolunardi/Lunaris_Licita/pull/29), sobre F7 4efb028689b46dd933a5d023b93b19ca707594dc.
- **Escopo:** interface intuitiva, API+R2/D1 *local* e testes; sem migração, merge, deploy ou conta Google conectada.

## Princípios não negociáveis

1. **Arquivo vinculado ao assunto:** documento sempre pertence à licitação, empenho, compra, envio, NF, título, baixa, parcela ou recebimento. A interface oferece um seletor de registros autorizados e um papel de documento permitido pelo modelo R7; não pede IDs técnicos nem aceita arquivo solto.
2. **Integridade antes de aceitar:** upload binário streaming limitado a 8 MiB, Content-Length conhecido, SHA-256 e MIME PDF/XML/JPEG/PNG/TXT. Reusar R7 uploadStreamToR2: somente após read-back R2 conferir tamanho e hash é que o D1 registra versão VERIFICADA. Sem link público nem HTML executável.
3. **Histórico preservado:** versão nova entra com número crescente, CAS na versão do documento, diário idempotente, D1.batch e read-back. Não reescrever a versão anterior, não fazer DELETE em D1 nem R2. Se ocorrer conflito D1 após R2.put, o blob pode ficar órfão; impedir retry automático sem inspeção.
4. **Permissão hierárquica e privada:** JWT Access RS256/JWKS, sessão ativa, tenant, papel, negativas ACL em documento, versões, vínculos, owner e ancestrais comerciais. Bloqueios nunca viram metadados em listagem, ficha ou download; o download comprova hash, tamanho e Content-Disposition attachment, com no-store e nosniff.
5. **Retenção com guarda, não limpeza automática:** 24 meses desde o último encerramento comercial é apenas o começo. Exigir zero pagamentos/recebíveis em aberto, nenhuma reabertura/bloqueio, Drive com hash verificado, **backup independente restaurado** e sobreposição de 30 dias, além de revisão humana. A decisão R7 devolve deleteR2Authorized=false sempre. Nunca habilitar um botão de exclusão; não chamar simulação de cópia Drive real.
6. **Retenção tributária F7:** upload como tipo COMPROVANTE_RETENCAO, dono conta_receber e papel COMPROVANTE_CREDITO. Só depois de versão e localização verificadas, administrador consegue atestar retenção pela F7. Prova de imposto retido não é crédito bancário.

## Limites da implementação e experiência de uso

Navegação /documentos: biblioteca, busca, seleção guiada em três passos, tipo, arquivo/tamanho, versão atual e histórico, download por hash e explicações de guarda para ADMIN. Demo Aurora/Horizonte em memória, nunca cria R2/Drive real. Os adaptadores R7 E4 para Drive e backup existem como contratos, mas não têm provedor externo provisionado. O BFF F8 retorna 503 para cópia sem adaptadores injetados por teste. R2.delete não aparece no Worker. A elegibilidade automática R7 é restrita a documentos vinculados diretamente à LICITAÇÃO; para os demais a UX não finge uma análise completa.

F8 não inclui quotas reais de 10 GB, antimalware/AV, OCR, cron de temporalidade, conexão OAuth Drive, backup fora da Cloudflare ou expurgo; essas tarefas exigem design operacional e E5/E6 antes de release. R7 E5 funcional e E6 auditoria independente seguem OPEN. A interface ainda exige pesquisa com pessoas leigas e testes de acessibilidade em campo.

[contrato F8](F8_API_CONTRACT_V1.md) · [provas](F8_TEST_MATRIX_V1.md) · [guia leigo](F8_USABILIDADE_DOCUMENTOS_V1.md) · [rodada 031](../../contexto/rodadas/LICITA-ROD-20261108-031-f8-documentos.md).
