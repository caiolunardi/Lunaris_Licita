- **ID:** `LICITA-ROD-20261121-137`
- **Sistema:** `licita`
- **Protocolo:** `context/v1`
- **Estado da rodada:** `RELATORIO_RECEBIDO`

# LICITA-ROD-20261121-137 — H0: inventário isolado Workers Paid (sem deploy)

- **Rodada:** `LICITA-ROD-20261121-137`
- **Data:** 21/11/2026
- **Estado:** `H0_D1_INVENTORY_ACCEPTED`; H0 global pendente de CPU/Access/Drive/R2/backup
- **Repositório:** `caiolunardi/Lunaris_Licita`
- **PR:** #71, draft; branch `feat/f11d-reconciliacao-anexos-20261120`
- **Último gate funcional completo:** SHA `9fc69dec36c539589e7c4c061fd177a49375a9cd`, 8/8 HTTP + 23/23 Node + 6/6 D1 + TS/build/contexto PASS.

## Decisão de infraestrutura

Conforme informação expressa do gestor, a conta Cloudflare é **Workers Paid de US$ 5/mês**, não Free. O limite pretendido é **60 s CPU/request**. Cloudflare Paid documenta 30 s padrão, configurável até 300 s. No `wrangler.jsonc` versionado **não há `limits.cpu_ms`**, portanto **não há comprovação pelo Git de que 60 s estão aplicados no deployment**, mesmo que já tenha sido alterado no dashboard. O H0 deve distinguir plano declarado de plano verificado e limite pretendido de limite realmente publicado.

## Inspeção do Git (já realizada, sem chamada Cloudflare)

- `wrangler.jsonc` PROD aponta para Worker `lunaris-licita`, D1 `lunaris-licita-prod` com UUID real e `APP_ORIGIN` produtiva.
- `wrangler.hml.jsonc` é propositalmente **inativo**: Worker `lunaris-licita-hml`, `workers_dev=false`, `preview_urls=false`, sem assets/rotas, D1 `lunaris-licita-hml` com **UUID placeholder `00000000-0000-4000-8000-000000000000`**, bucket R2 placeholder **`lunaris-licita-hml-r2-not-provisioned`**.
- `web/src/hml/index.mjs` responde HTTP 503 `hml_not_ready` a todas as rotas, sem usar DB, R2 ou OAuth. Os canários HML antigos estão inativos, não foram substituídos.
- `tools/check-hml-isolation.mjs` possui validações fail-closed e CI `--dry-run` sem deploy HML. O verificador foi executado logicamente com arquivos reais consultados via GitHub: **`staticSafety=PASS`**, `issues=[]`. A variante com HML D1 apontando para UUID de produção foi rejeitada corretamente, `staticSafety=FAIL`. **Isto não é execução do script Node no Windows.**
- Nenhum recurso Cloudflare, D1 ou Google Drive foi consultado/alterado por esses passos.

## Ferramentas novas (ainda sem resultado Windows)

1. `tools/f11-h0-paid-inventory.mjs`: executa somente inspeção estática local com o guarda HML já existente, imprime `F11_H0_OFFLINE_INVENTORY` sem IDs/segredos, `F11_H0_STATIC_SAFETY_PASS`, `F11_H0_REMOTE_NOT_READY`. Não confunde `limits.cpu_ms` ausente com plano Free nem afirma 60 s configurados no deployment.
2. `tools/f11-h0-paid-inventory.test.mjs`: **7 testes Node** para HML inativa, placeholder obrigatório, plano Paid informado sem prova de deploy, possível `limits.cpu_ms=60000` versionado sem atestação de runtime, D1 compartilhado bloqueado, R2/endpoint público bloqueado, e código ativo no HML bloqueado.
3. `tools/f11-h0-cloudflare-readonly.ps1`: única porta de verificação remota autorizada pela decisão de prosseguir **somente em modo leitura**. Primeiro roda os 7 testes, depois inventário offline, depois usa Wrangler local já instalado em `d1 list --json`. Compara presença do D1 PROD com UUID já esperado e identifica se existe um banco `lunaris-licita-hml` separado, sem mostrar UUIDs, credenciais, usuários ou registros de negócio. **Não instala pacotes automaticamente, não faz SELECT/DDL/backup/export/deploy/migration/flag ou upload.**
4. `docs/operations/F11D_PLANO_HOMOLOGACAO_REMOTA_ISOLADA.md` permanece como plano H0–H3. H1 (93 NEXT, CPU Paid), H2 (Access/Drive/navegador), H3 (backup/restore/cutover) **não começaram**.

## Próximo comando (único, Windows PowerShell 5.1)

```powershell
cd D:\Projetos\Lunaris_Licita
git pull --ff-only
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\tools\f11-h0-cloudflare-readonly.ps1
```

O relatório mostrará apenas os estados da HML/PROD D1, se o projeto local manteve isolamento e se a conta conectada pelo Wrangler corresponde ao D1 produtivo conhecido. **Não comprovam plano Paid nem 60 s no deployment**; para isso consultar Cloudflare Dashboard `Workers & Pages > lunaris-licita > Settings > CPU Limits` na conta autenticada, sem alterar configuração e sem enviar dados sensíveis.

## Primeiro log Windows H0 — isolamento estático 7/7 PASS; D1 remoto inconclusivo

O gestor executou `git pull --ff-only` e `powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\tools\f11-h0-cloudflare-readonly.ps1` no HEAD **`7141badd4d4b3b709d3ad41e547890f92cca0afe`**. Resultado: **7/7 testes Node PASS**, `F11_H0_STATIC_SAFETY_PASS`, `staticSafety=PASS`, `issues=[]`; D1/R2 HML ainda placeholders e CPU 60 s sem comprovação.

A CLI `wrangler d1 list --json` retornou código de execução zero, mas o script emitiu `F11_H0_ACCOUNT_MISMATCH` após converter JSON por PowerShell 5.1. **O script anterior agrupava numa mensagem só** produção ausente da listagem, UUID diferente e dados JSON aninhados/interpretados de maneira incompatível; **não é possível afirmar que a conta errada estava conectada**. Nenhum dado SQL ou recurso remoto foi alterado.

**Patch de diagnóstico, ainda sem novo log Windows:**
- `tools/f11-h0-d1-list-diagnostic.mjs`: recebe JSON Wrangler somente pelo STDIN, faz parse tipado com `name`/`uuid` e retorna apenas status/booleans/total. Distingue `PROD_NOT_LISTED`, `PROD_UUID_MISMATCH`, `HML_SHARED_WITH_PROD`, `HML_NOT_LISTED`, `HML_EXISTS_SEPARATE`, `UNEXPECTED_RECORD_SHAPE` e `UNRECOGNIZED_FORMAT`. Nunca imprime UUID, account_id, JWT, nomes de outros bancos ou payload JSON.
- `tools/f11-h0-d1-list-diagnostic.test.mjs`: **10 testes fictícios**, para leitura de lista, arrays JSON, wrapper, avisos, banco ausente, nome repetido, UUID divergente, HML compartilhada. Os 10 cenários foram **avaliados diretamente sobre o código obtido do GitHub e passaram**, mas **ainda não foram executados no Windows**.
- `tools/f11-h0-cloudflare-readonly.ps1` agora executa 7 + 10 testes antes do inventário e substitui `ConvertFrom-Json` por parser Node. A única operação externa segue `wrangler d1 list --json`; não há login/logout automáticos, escrita D1, deploy, flag ou alteração de recursos.

**Próxima ação focada:** repetir após pull apenas `powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\tools\f11-h0-cloudflare-readonly.ps1`. O novo campo `status` determinará se é ausência de banco PROD na conta da CLI, UUID divergente, JSON inesperado ou sucesso/ausência de HML. Em caso de `PROD_NOT_LISTED`, investigar conta/escopo/permissão do Wrangler, sem mudar conta automaticamente. H1/H2/H3 e PROD seguem bloqueados.

## Segundo log Windows H0 — inventário D1 REMOTO APROVADO (21/11/2026)

O gestor executou `git pull --ff-only` (Already up to date) e `powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\tools\f11-h0-cloudflare-readonly.ps1` com o parser corrigido. **Evidências reais**, não expectativas:

- **7/7** testes de isolamento e plano Paid **PASS**, **10/10** testes do parser D1 **PASS**; `F11_H0_STATIC_SAFETY_PASS`, `staticSafety=PASS`, `issues=[]`.
- `F11_H0_D1_LIST_DIAG {"status":"HML_EXISTS_SEPARATE","totalListed":3,"prodFound":true,"prodUuidMatch":true,"hmlFound":true,"hmlSeparate":true}`.
- `F11_H0_REMOTE_D1_INVENTORY_PASS` e `F11_H0_NO_REMOTE_WRITE: apenas wrangler d1 list --json`.
- A conta autenticada pelo Wrangler é compatível com a base produtiva versionada, **D1 PROD identificado exatamente pelo UUID esperado**. A lista da mesma conta contém um **D1 HML com nome `lunaris-licita-hml` e UUID diferente**, provando segregação de identidade de banco. **Não criar outro banco HML por engano**.
- **NENHUMA** leitura de conteúdo da HML, prova de banco vazio, prova de schema/migrations, verificação de R2/Access/Google Drive, deploy ou configuração de 60 s CPU foi realizada. A configuração versionada do Worker HML continua **bloqueada com placeholders/503**, inclusive UUID dummy, enquanto o banco HML remoto já existe.
- O erro anterior `F11_H0_ACCOUNT_MISMATCH` deve ser tratado como **falso positivo/resultado ambíguo do parser PowerShell antigo**, não como evidência de conta errada.

**Veredito de escopo:** `H0_D1_INVENTORY_ACCEPTED` (17/17 testes; produção/HML D1 separados). **H0 global parcialmente concluída**: Access/Worker remoto, plano/CPU efetivo, R2, Drive e backup ainda precisam de inventário. H1 (carga/CPU remota) NÃO INICIADA. PR #71 draft, sem merge/deploy/BEGIN/M016–M018/flags/arquivos reais.

## Bloqueios mantidos

- **NO-GO** criar/associar HML D1, mudar `wrangler.hml.jsonc`, provisionar bucket, ativar Access/Drive, habilitar F11, mexer em PROD ou fazer deploy nesta rodada. Dependem de conclusão H0 e de decisão explícita depois do inventário.
- **NO-GO** M016–M018 remotas em qualquer banco, BEGIN, upload dos 17 PDFs reais ou migração de 486 registros; preservar planilhas, Google Drive e Worker atual.
- A aprovação da F11D **é exclusivamente local** e continua válida no SHA `9fc69de`, pois a rodada H0 só introduziu ferramentas e documentos. Não repetir 37 testes sem mudança no código produtivo.
- `H0_STATIC_SAFETY_PASS` significa HML **segura por estar desabilitada**, não que HML está pronta para rodar F11 ou que o plano Cloudflare já foi verificado.
