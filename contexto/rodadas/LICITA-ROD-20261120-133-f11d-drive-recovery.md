# LICITA-ROD-20261120-133 — F11D recuperação segura de upload Drive incerto

- **ID:** `LICITA-ROD-20261120-133`
- **Sistema:** `licita`
- **Protocolo:** `context/v1`
- **Estado da rodada:** `EM_EXECUCAO`
- **Corte:** `2026-11-20`
- **Branch:** `feat/f11d-reconciliacao-anexos-20261120`
- **PR:** 71 (draft, base PR 70)
- **Evidência anterior:** no SHA `50173f2`, 8/8 Node, 5/5 D1, TS/build/budget passaram. No SHA `a8fa717239a2f59ace0bc7a8b6201e64e1ef76ae`, novo log Windows atestou `F11_CONTEXT_DELTA_PASS`, `newErrors=0`, `baselineErrors=245`, `currentErrors=244`. Isso encerra somente o delta **anterior**; não valida as mudanças desta rodada.

## Alterações candidatas desta rodada
1. `f11-document-reconciliation.mjs`: `POST /legacy-attachments/recover` para intenção pendente, somente Admin Access do mesmo tenant, empresa inativa, lote `CONFERENCIA`, ator original, sem reupload. Reserva inicial agora salva plano mínimo de recuperação em `operacoes.plano_json` (doc/version IDs, ref/owner, nome, hash/tamanho, lote); janela mínima de assentamento 5 minutos.
2. `f11-drive-recovery.mjs`: pesquisa somente arquivos **criados pelo app** na pasta Drive configurada da empresa usando `appProperties` (company, document, version). Rejeita 0 cópias, múltiplas cópias, paginação, lixo, pasta/empresa/versão/nome/MIME/tamanho errados. Se e somente se encontrar um candidato, baixa o conteúdo até 8 MiB e recalcula SHA-256 e tamanho via adaptador F8; não lê link antigo, não apaga e não faz novo upload.
3. `f11-document-commit.mjs`: serviço D1.batch compartilhado para anexação normal e recuperação; atualiza operação, documento, versão, localização, vínculo de owner e referência legada apenas após prova de bytes.
4. `migrations/0018_f11d_intencoes_pendentes.sql`: UNIQUE parcial no D1 para **no máximo uma intenção F11D PENDENTE por empresa**, inclusive quando há requisições concorrentes.
5. `F11AttachmentPanel.tsx`: ação explícita de recuperação de intenção pendente, com consulta de progresso; nenhum reenvio automático de PDF.
6. Testes candidatos: `web/tests/f11-drive-recovery.test.mjs` (Google simulado: ausente, duplicada, paginação, metadata estrangeira, digest ruim), ampliação de `web/tests/f11-document-reconciliation.test.mjs` (recuperação API e negativos), `web/integration/f11-batches-d1.test.mjs` agora aplica M018 e testa UNIQUE. `tools/f11d-local-check.mjs` reúne Node, Miniflare D1, TS/build e delta contexto.

## Limites e riscos
- **Nenhum teste desta nova revisão foi executado no Windows ainda.** Sintaxe JS preliminar verificada apenas, não equivalente a Node/Miniflare PASS. Não considerar F11D liberada.
- Se um arquivo **não existir**, houver várias cópias, metadados incorretos ou download/hash divergente, a reserva persiste PENDENTE e mantém empresa bloqueada. **A resolução manual de ausência verdadeira** e o procedimento de auditoria humana permanecem necessários; nunca apagar Drive ou reexecutar upload às cegas.
- Para evitar colisões simultâneas, M018 torna-se parte do pacote de migrations necessário antes de habilitar F11D. D1 PROD ainda 0/4 tabelas F11 reportadas; **não aplicá-la agora**.
- Há risco residual de batch com resultado ambíguo/atualização com 0 linhas após commit: D1 externo deve ser consultado; sem replay de bytes. Requer teste E2E de falhas e integração real.
- Testes de CPU Free para 93 NEXT, Access JWT/Drive via Workerd, tamanho Content-Length de envio no browser, backup/restore, 17 PDFs reais e promoção dos PRs continuam pendentes.
- Nenhum deploy, BEGIN, flag, migração de DB, merge ou dado real alterado nesta rodada.

## Próxima execução local
```powershell
cd D:\Projetos\Lunaris_Licita
git pull --ff-only
node tools/f11d-local-check.mjs
```
Guardar log com SHA exato. Havendo falha, corrigir somente o módulo afetado; NÃO iniciar migração remota.
