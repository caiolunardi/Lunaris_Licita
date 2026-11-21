# LICITA-ROD-20261121-136 — F11D confirmação por readback da transação documental D1

- **ID:** `LICITA-ROD-20261121-136`
- **Sistema:** `licita`
- **Protocolo:** `context/v1`
- **Estado da rodada:** `EM_EXECUCAO`
- **Corte:** `2026-11-21`
- **PR:** `#71`, draft; branch `feat/f11d-reconciliacao-anexos-20261120`.
- **Último SHA confirmado como PASS funcional:** `fe97fdf1e160fc1d69e0fd262cb2717ac243d64f` (21 Node + 6 D1, build/context).
- **HTTP Workerd anterior:** `cb57f4a37cac0418842708a5aa6adb5aaf3eb646`, 7/8 PASS, 1 FAIL; sem produção.

## Evidência do Workerd HTTP (log 21/11)

- A rota de probe com JWT/RS256/JWKS, sessão, ADMIN e Origin passou.
- `list`, JWT inválido negado, tenant/origem inválidos negados, PDF inválido, replay e progresso passaram.
- `POST /legacy-attachments/upload` com PDF sintético válido **retornou 409 `f11_db_uncertain_check_progress`** em vez de 201.
- **Na sequência**, replay da mesma intenção retornou `replayed:true` e progresso confirmou `verified=1/1`, `remaining=0`, empresa ainda inativa. Isso é forte evidência de persistência da transação, mas **não revela qual entrada `meta.changes` divergiu** nem comprova sozinho causa exata do retorno 409.
- O código `finalizeF11DriveAttachment` havia exigido `result[].meta.changes===1` para as 9 statements. D1 pode reportar contagem afetada por gatilhos. A hipótese de contagem divergente exige observação, não afirmação sem evidência.

## Patch candidato, ainda NÃO testado pelo operador

1. `web/ui/worker/f11-document-commit.mjs`: preservada transação `D1.batch` atômica, com todos os nove comandos e ordenação intactos. Se faltar resultado ou alguma instrução informar `success!==true`, **409, sem retry**. Se as nove forem bem-sucedidas, mas alguma `meta.changes!==1`, executar **uma leitura de confirmação completa** com JOINS entre `operacoes`, `documentos`, `documento_versoes`, `documento_localizacoes`, `documento_vinculos`, `legado_anexos_pendentes`, `migracao_referencias`, `f11_migracao_jobs` e `empresas`. Conferir empresa, ator, intenção, fingerprint, documento e versão, tipo/título, SHA e tamanho, localização Drive e verificação, papel/owner, lote em CONFERENCIA e empresa INATIVA. **Somente leitura íntegra retorna 201**; ausência/erro mantém 409. Nenhuma operação Google Drive adicional.
2. `web/tests/f11-document-reconciliation.test.mjs`: dois casos para resposta D1 anômala com readback confirmado (201) e readback ausente (409), mantendo download/upload Drive sem repetição.
3. `web/ui/worker/f11d-http-local-entry.mjs`: captura exclusivamente local e sanitizada das 9 `success`/`changes` do batch. Não grava SQL/bindings, PDFs, chaves ou JWT. `web/integration/f11d-http-workerd.test.mjs` imprime `F11D_LOCAL_D1_BATCH_META` antes da asserção positiva.
4. `tools/f11d-http-local-check.mjs`: **agora inclui `tools/f11d-local-check.mjs` após o teste HTTP** porque o commit D1 produtivo mudou. Deve comprovar HTTP (esperados 8/8), **23/23 Node F11D**, **6/6 Miniflare D1**, TypeScript, build, F0 budget e contexto sem regressão; não foi executado ainda neste SHA.

## Critérios, escopo e segurança

- **NO-GO** enquanto não houver saída `F11D_HTTP_AND_LOCAL_SCOPED_GATES_PASS`. Não anunciar aprovação do novo código antes do log.
- Nenhum `BEGIN`, M016–M018 remota, flags, deploy, merge, Google Drive real, PDFs de produção, e-mails ou cutover.
- O banco local e o fake Drive são descartáveis. O hostname de produção consta apenas como string de `Miniflare.dispatchFetch`, sem acesso externo.
- Tempo total de Workerd/Miniflare **não prova CPU Free**. CPU observável, Access e Google Drive reais, backup/restauração e homologação isolada ainda são gates posteriores.
- Em erro do batch ou readback incompleto, **não fazer reupload automático**; consultar progresso / recuperar intenção por mecanismo de reconciliação.

## Retomada única no Windows

```powershell
cd D:\Projetos\Lunaris_Licita
git pull --ff-only
node tools/f11d-http-local-check.mjs
```

Aguardar evidencia real dos gates: não reexecutar importação e não repetir PDF real.
