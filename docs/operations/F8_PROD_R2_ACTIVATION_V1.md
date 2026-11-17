# F8 — Runbook de ativação controlada de documentos D1/R2 em produção

**Corte:** 17/11/2026 · **Estado:** preparação versionada, não executada em Cloudflare.
**Escopo:** F8 upload/download/versionamento com JWT+ACL/empresa, integridade R2 e metadados D1.
**Fora do escopo:** Google Drive, cópia externa/restauração, deleção física R2, migração do legado, rotinas de temporalidade, antimalware e liberação financeira automática.

## 1. Estado conhecido e riscos

A F8 já possui Workerd/R7 com upload binário de até 8 MiB, read-back SHA-256/tamanho, journal D1, idempotência, versões imutáveis, vinculação à origem comercial, downloads privados e ACL hierárquica. Até esta rodada só permitia Workerd local e HML A3.1 sintética.

O `wrangler.jsonc` produtivo atual **não contém `r2_buckets`**. Seu D1 está conectado e F1–F7 são usados em produção. **NÃO inserir binding R2 de homologação no Worker PROD, não alterar migrations, não fazer bootstrap, não subir anexos reais sem confirmar o bucket.** A existência do código F8 na main não significa que o storage está provisionado.

O novo gate `web/ui/worker/f8-prod-runtime-gate.mjs` exige simultaneamente:
- HTTPS e origem exata `https://licita.lunaris.dev.br`, D1 `DB` com batch e binding `R2` com get/put;
- `APP_ORIGIN` de produção, flags normais F1/F2 e F3–F7, e `LICITA_PROD_F8_BUCKET=lunaris-licita-docs-prod` (nome declarado do bucket exclusivo, a comprovar no painel);
- `LICITA_PROD_F8_ENABLED=f8_r2_read_only` **ou** `f8_r2_write_live`;
- nenhuma configuração HML, JWKS pin, runtime local, token Drive ou backup fake.

Sem essas condições, F8 responde **503**, sem ler ou gravar documentos. `GET /files/capabilities` exige JWT, sessão válida e vínculo na empresa; anuncia o modo e bloqueia `Anexar documento` no navegador se não houver escrita autorizada. **Flags não comprovam que o bucket está certo, que há backup ou que o ambiente está seguro**; isso requer operação e evidência fora do código.

## 2. Gate local e HML antes de provisionar R2 remoto

No clone Windows, sobre a branch `feat/f8-r2-gate-ativacao-controlada-20261117`, preservar `web/ui/package-lock.json` alterado localmente:

```powershell
cd D:\Projetos\Lunaris_Licita
git fetch origin
git switch --track origin/feat/f8-r2-gate-ativacao-controlada-20261117

npm --prefix web/ui test
npm --prefix web/ui run build

$env:LICITA_PYTHON = (& py -3 -c "import sys; print(sys.executable)").Trim()
node --test web/tests/f8-prod-runtime-gate.test.mjs web/tests/r7-e5-a3-gate.test.mjs
node --test web/integration/f8-miniflare.test.mjs
node --test web/integration/f6-miniflare.test.mjs web/integration/f7-miniflare.test.mjs
```

Se Chromium estiver disponível, executar `npm --prefix web/ui run test:e2e -- f8.spec.ts`. Não atribuir PASS sem saída do operador; as 75 provas Vitest da F7 são de HEAD anterior.

Os testes novos exercitam modo read-only (POST 503), write (documento/versão R2+D1), JWT/ACL/tenant, download histórico, bloqueio de archive-copy e continuidade F3–F7 com R2. Toda gravação usa D1/R2 de Miniflare. HML A3.1 permanece estritamente sintética e com flags específicas; **não usar flags de produção na HML**.

## 3. Preparação do bucket — somente após provas e autorização

1. Conferir identidade da conta Cloudflare correta no Windows, política de Access e a configuração real do Worker publicado. Verificar que nenhum bucket produtivo existente foi nomeado HML ou compartilhado.
2. Consultar no painel Cloudflare **R2 > Buckets** (ou `npx wrangler r2 bucket list` no ambiente autorizado) e registrar o nome/conta. Se ainda não houver bucket exclusivo, criar **após autorização explícita** com nome `lunaris-licita-docs-prod`, acesso público totalmente desligado, sem custom domain/R2.dev público. A criação de bucket tem implicações financeiras/operacionais, não é executada por esta PR.
3. Antes de habilitar escrita, documentar responsáveis, estratégia de cópia independente, recuperação, capacidade operacional (objetivo 10 GB), custo/alertas de consumo e contingência de R2 indisponível; manter os originais dos clientes até restaurabilidade comprovada.
4. Criar PR operacional separado para adicionar à configuração **somente após confirmar bucket**:

```json
"r2_buckets": [
  {"binding":"R2","bucket_name":"lunaris-licita-docs-prod"}
]
```

Na seção `vars` existente, acrescentar **inicialmente só leitura**:

```json
"LICITA_PROD_F8_BUCKET": "lunaris-licita-docs-prod",
"LICITA_PROD_F8_ENABLED": "f8_r2_read_only"
```

O exemplo mostra **campos a inserir** em `wrangler.jsonc`, não um JSON completo. Preservar D1 PROD e flags existentes, `APP_ORIGIN`, domínio, segurança Access e `keep_vars`. Nunca associar `R2` de HML.

5. Executar build/revisar diff/implantar em janela autorizada, confirmar `wrangler deployments status --name lunaris-licita` na versão enviada e tráfego ativo. Conferir, com sessão autorizada, `GET /api/v1/companies/<empresa-autorizada>/files/capabilities`: `mode:"prod_read"`, `writeEnabled:false`; listar documentos não cria itens. Consultas não autorizadas, de outra empresa e não autenticadas devem falhar; não compartilhar JWT em logs ou chat.
6. **Somente após backup/prova de recuperação e aprovação de release F8** abrir PR operacional para trocar a flag para `f8_r2_write_live`. Confirmar `mode:"prod_write"`, `writeEnabled:true` e testar upload/versionamento com **documento legítimo autorizado**, sem criar papéis duplicados, mantendo hash/versão e download íntegro. Para testes fictícios usar D1/R2 local ou HML isolada, jamais o D1 PROD.

## 4. Reversão e controles que permanecem fechados

- Para suspender novas gravações mantendo leitura, voltar `LICITA_PROD_F8_ENABLED=f8_r2_read_only` e promover a configuração sob controle. Para desabilitar todas as rotas F8, remover a flag no próximo deploy autorizado (ou neutralizá-la) sem mexer em R2 ou no D1.
- **Jamais usar `R2.delete` ou SQL `DELETE` para reverter deploy ou testes**. Objetos órfãos após conflito de D1 exigem inventário/conciliação, sem expurgo automático.
- Archive-copy/Drive real permanece explicitamente 503 em PROD. Elegibilidade de guarda de 24 meses exige pagamentos/recebíveis encerrados, ausência de reabertura/bloqueio, Drive hash verificado, backup externo restaurado, 30 dias de sobreposição e avaliação humana. O runtime nunca autoriza exclusão R2.
- O limite individual 8 MiB está aplicado. **A meta operacional de 10 GB agregados NÃO possui quota automática no código atual**; o controle de medição/alerta deve ser projeto próprio antes de uso intensivo.
- Antivirus/AV, verificação de conteúdo, backup off-cloud restaurado, migração automática Drive e quotas permanecem gates funcionais independentes. Não alegar armazenamento permanente seguro nem conformidade sem eles.
- A revisão visual integral seguirá LUX pós-funcional; erros de upload, autorização, perda de dados e acesso essencial são correções imediatas, não dívida cosmética.

## 5. Evidência e aceite

Anexar à rodada de ativação: SHA da branch, nome da conta/bucket (sem credenciais), config exata, flags, resultados de Vitest/build/Workerd/HML, HTTP status/capabilities sem token, SHA do deployment e rollback, verificação de acesso autorizado e negativo, restauração de backup. **Não habilitar escrita F8 em produção com a simples aprovação desta PR**, e não inferir publicação pelo merge Git.

[ADR F8](../frontend/ADR_F8_DOCUMENTOS_ARQUIVO_V1.md) · [API F8](../frontend/F8_API_CONTRACT_V1.md) · [Matriz F8](../frontend/F8_TEST_MATRIX_V1.md) · [LUX futuro](https://github.com/caiolunardi/Context/blob/main/lunaris-dev/v1/FRONTEND_UX_STANDARD.md)
