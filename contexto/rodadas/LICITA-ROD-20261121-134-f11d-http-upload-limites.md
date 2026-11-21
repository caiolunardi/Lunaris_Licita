# LICITA-ROD-20261121-134 — F11D segurança de upload HTTP e leitura limitada

- **ID:** `LICITA-ROD-20261121-134`
- **Sistema:** `licita`
- **Protocolo:** `context/v1`
- **Estado da rodada:** `EM_EXECUCAO`
- **Corte:** `2026-11-21`
- **Branch:** `feat/f11d-reconciliacao-anexos-20261120`
- **PR:** 71 (draft, sem merge)
- **Base homologada:** SHA `5bdf4b32ec77d727d94b140fbf79e0cd91553020`

## Evidência anterior, não repetir sem mudança de código
Log Windows do operador, SHA `5bdf4b3`:
- `F11D_LOCAL_SCOPED_GATES_PASS`.
- Node F11D + Drive recuperacao **17/17 PASS**.
- Miniflare D1 F11B + M018 **6/6 PASS**.
- TypeScript/build/budget **PASS**.
- `F11_CONTEXT_DELTA_PASS`, 0 regressões; 244 falhas de contexto antigas não equivalem a aprovação global.
- Warning `DEP0190` do Node `shell:true` não impediu testes; correção do wrapper é melhoria separada.

## Alteração de código candidata nesta rodada (ainda NÃO testada)
- `web/ui/src/tools/F11AttachmentPanel.tsx`: UI envia `x-doc-size` (bytes do `File`); navegador não tenta definir o cabeçalho restrito `Content-Length`.
- `web/ui/worker/f11-document-reconciliation.mjs`: aceita `Content-Length` e/ou `x-doc-size`; se ambos existirem e forem diferentes, rejeita. Nunca trata a declaração como prova: `readBoundedPdf` lê o corpo clonado por chunks até **8 MiB**, compara quantidade efetiva, assinatura PDF e SHA-256 antes de reservar intenção D1 ou acionar Google Drive. Rejeita streams maiores que 8 MiB (413) mesmo que mintam no header. Em rejeição, cancela **ambas as ramificações** do `request.clone()`: esperar só o cancelamento da cópia poderia bloquear indefinidamente uma stream dividida (tee).
- `web/tests/f11-document-reconciliation.test.mjs`: quatro testes adicionais para cabeçalho ausente com fallback Blob, conflito de cabeçalhos, tamanho declarado divergente e corpo maior que limite. Testes candidatos, não contar como PASS ainda.
- Sintaxe JavaScript do Worker e testes validada preliminarmente; não comprova HTTP/Workerd nem execução dos testes.

## Riscos/gates pendentes
1. **Executar localmente** `node tools/f11d-local-check.mjs` no HEAD atualizado; esperar **21 Node + 6 Miniflare D1** e TS/build/context PASS. Em falha, corrigir o caso específico, não fazer deploy.
2. **Teste HTTP em Workerd** com navegador/Blob e Cloudflare Access JWT, empresa/dados inteiramente sintéticos; observar se `Content-Length` chega e resposta de erros. A confirmação do fallback na simulação Node não substitui o browser/Worker remoto.
3. **CPU Cloudflare Free** para 93 NEXT estimados (486 registros), com benchmark conservador, sem realizar BEGIN real ou importar planilhas privadas.
4. **Backup e restauração** D1; ensaio de migração e reconciliação com fluxo completo e migrações M016–M018; 17 PDFs reais e ligações ainda pendentes.
5. Não executar BEGIN PROD, migrar D1 remoto, enviar notificações, ativar flags, deploy ou merge com este checkpoint.

## Execução local isolada
```powershell
cd D:\Projetos\Lunaris_Licita
git pull --ff-only
node tools/f11d-local-check.mjs
```

Nenhuma alteração Cloudflare ou Google Drive real foi realizada nesta rodada.
