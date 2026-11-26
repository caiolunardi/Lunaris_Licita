# F8 — Google Drive primário por empresa

**Estado:** candidato de código, sem deploy e sem migrations remotas. Branch: feat/f8-drive-por-empresa-20261117. Sucessor do PR #49 R2.

## Decisões

- Google Drive escolhido pelo ADMIN é o destino físico principal dos documentos. Cloudflare D1 continua com metadados e relações.
- A conta Google do armazenamento é autorizada separadamente do login via Cloudflare Access; o usuário escolhe pasta com Google Picker. A conexão pertence à empresa e não ao usuário individual.
- R2 segue apenas para compatibilidade local/HML, sem binding ou flag produtiva obrigatória.
- Backup/exportação/importação dos dados SOMENTE da empresa, possivelmente em formato .licita, fica para outra fase. O Drive isolado não representa backup independente.
- Não automatizar exclusão de arquivos. Revisão LUX global permanece depois das funcionalidades.

## Escopo implementado no candidato

- Migration 0014_f8_drive_por_empresa.sql: conexão por empresa com tokens de renovação cifrados AES-GCM, identificador opaco da conta Google obtido pelo Drive about.get, versão CAS; estado OAuth PKCE com hash, ator, tenant, expiração, consumo único e limpeza limitada a estados vencidos há mais de 24h.
- Serviço OAuth code + PKCE, refresh somente no Worker e escopo drive.file, sem acesso irrestrito. Tokens temporários apenas para o Google Picker do ADMIN, resposta no-store.
- Google Picker escolhe a pasta, mas o backend valida ID, MIME folder, permissão de criar filhos e estado não excluído antes de salvar com versão CAS.
- Upload resumable até 8 MiB, download privado com stream limitado ao tamanho esperado, verificação SHA-256 dos bytes lidos do Drive antes do D1; versões append-only e identificação por drive_file_id no provedor DRIVE.
- Registro documental continua exigindo JWT, sessão ativa, empresa, papéis, ACL hierárquica, journal e idempotência D1; possível upload órfão após conflito D1 requer reconciliação manual.
- Interface em Configurações oferece conectar/reautorizar, selecionar pasta, consultar estado e informar backup futuro; biblioteca documental mostra o provedor corretamente.

## Google Cloud — configuração humana separada

1. No projeto Google Cloud adequado, habilitar Google Drive API e Google Picker API; configurar a tela de consentimento OAuth e usuários de teste/publicação conforme as exigências do Google.
2. Criar credenciais OAuth do tipo aplicativo Web, com origem autorizada https://licita.lunaris.dev.br e redirect URI exato https://licita.lunaris.dev.br/api/v1/drive/oauth/callback.
3. Criar API key para Google Picker, restringindo aos referenciadores https://licita.lunaris.dev.br/* e https://docs.google.com/* (iframe Picker), além das APIs pertinentes.  Obter Google Cloud Project Number para GOOGLE_DRIVE_APP_ID.
4. Não enviar credenciais no chat e não versionar valores reais no Git.
5. Na Cloudflare, configurar os secrets GOOGLE_DRIVE_CLIENT_ID, GOOGLE_DRIVE_CLIENT_SECRET e DRIVE_TOKEN_ENCRYPTION_KEY (32 bytes aleatórios, codificados em base64; guardar backup seguro da chave).
6. Adicionar na seção vars do Wrangler, por mudança revisada, DRIVE_PICKER_API_KEY e GOOGLE_DRIVE_APP_ID.
7. Habilitar conexões somente após gate: LICITA_DRIVE_CONNECT_ENABLED=f8_drive_connect_v1. Habilitar fluxo documental apenas após provas: LICITA_PROD_F8_DRIVE_ENABLED=f8_drive_live. Não habilitar conjuntamente o gate legado LICITA_PROD_F8_ENABLED de R2.
8. A migration 0014 exige autorização e execução supervisionada SEPARADAS do deploy, após exportação/backups, ensaio local/HML, verificação de schema e teste de recuperação. Não repetir 0001–0013.

## Provas exigidas na raiz do clone Windows

    node --test web/tests/f8-drive-service.test.mjs web/tests/f8-prod-runtime-gate.test.mjs web/tests/r7-e5-a3-gate.test.mjs
    node --test web/integration/f8-miniflare.test.mjs
    node --test web/integration/f6-miniflare.test.mjs web/integration/f7-miniflare.test.mjs
    npm --prefix web/ui test
    npm --prefix web/ui run build
    npm --prefix web/ui run test:e2e -- f8.spec.ts
    node tools/verify-context.mjs . context.config.json

**Evidência de 17/11/2026:** operador executou na nova branch o HEAD f213422d (14 Node + 17 F8 + 37 F6/F7 + 80 Vitest + 4 Playwright, build PASS), total 152 testes. Após isso houve alterações em OAuth, migration 0014 e leitura bounded: novos testes adicionados ainda não foram executados no Windows. SQL de sintaxe/trigger/CAS da migration 0014 foi testado em SQLite local isolado e passou; não substitui D1/Miniflare nem Google real.

## Aceite, rollback e riscos

- Validar negativamente JWT ausente, CONSULTA tentando escrever, ADMIN de outra empresa, folder forjado, conflito CAS, token revogado e arquivo adulterado.
- Confirmar Google Picker real, restrições de API key, consentimento e CSP em sessão autorizada. Google API e quotas podem falhar.
- Não criar arquivos falsos no D1 PROD; ensaios devem usar HML isolada. Se Google concluir e D1 falhar, não excluir a cópia: inventariar como órfão.
- Reautorização segura: a mesma conta Google (comprovada por user.permissionId da API about.get sob o escopo drive.file) pode renovar credenciais sem mudar a pasta ou perder documentos; outra conta não substitui a anterior quando há localizações Drive. Troca de pasta não move versões antigas. Perda definitiva da conta exige migração humana.
- Risco atual: backup/restauração de documentos e exportação .licita ainda não existem. Planejar continuidade contra exclusão manual de arquivos e revogação de autorização.
- Rollback: neutralizar LICITA_PROD_F8_DRIVE_ENABLED em deploy autorizado, sem apagar arquivos, conexão, tabelas, provas ou original.
- Nenhuma migração, secret, flag ou deploy é criada pelo merge Git, e nenhum teste local equivale a homologação real.

Referências oficiais:
- https://developers.google.com/identity/protocols/oauth2/web-server
- https://developers.google.com/workspace/drive/api/guides/api-specific-auth
- https://developers.google.com/workspace/drive/picker/guides/web-picker
- https://developers.google.com/workspace/drive/api/guides/manage-uploads

## Preflight da integração Google real (etapa 100, SEM PROD)

- App Google OAuth externo em Testing: refresh token offline do escopo drive.file pode expirar em 7 dias. Para o piloto, usar conta de teste e considerar limitação; para publicação, revisar consentimento/verificação.
- Identificação de conta usa GET https://www.googleapis.com/drive/v3/about?fields=user(permissionId), coberto por drive.file; armazena apenas identificador opaco por tenant.
- Reautorizar nunca deve trocar a conta depositária com documentos; se conta for perdida definitivamente, requer plano de migração manual, não substituição silenciosa.
- Confirmar Cloudflare Access entrega JWT para callback /api/v1/drive/oauth/callback com sessão do mesmo ADMIN; o Worker consome PKCE/state uma vez e redireciona para Configurações.
- Google Picker usa iframe https://docs.google.com/*; a API key com restrição de referenciador precisa permitir esse host. Revisar CSP e bloqueios de cookies de terceiros.
- Ensaiar em conta Google isolada com documentos fictícios. Conectar, escolher pasta, subir PDF sintético e comprovar versão/hash/consulta no app e presença no Drive, sem D1 produtivo.
- Provar falha segura de OAuth revogado, quota, upload interrompido, arquivo adulterado e conflito D1 antes de habilitar arquivos reais.
- Provas focadas posteriores ao HEAD testado: node --test web/tests/f8-drive-service.test.mjs ; npm --prefix web/ui run build. Não herdar PASS anterior para código novo.
- Google Cloud Console: https://console.cloud.google.com/apis/credentials ; OAuth clients: https://console.cloud.google.com/auth/clients ; Consentimento: https://console.cloud.google.com/auth/overview
- Nunca enviar client secret, refresh tokens, chave de cifra ou código OAuth no chat ou Git.

## HML Drive segregada: configuração exemplo (não executar em PROD)

- Código agora distingue prod_drive e hml_drive. HML exige origem exata https://licita-hml.lunaris.dev.br, A1/A2 sintéticos, D1 com documentos e empresas fictícias, flag específica LICITA_DRIVE_HML_ENABLED=f8_drive_hml_only e **R2 ausente**. Nenhuma flag de escrita de documentos PROD pode coexistir.
- Rotas de configuração Google continuam ADMIN; em HML a empresa também precisa passar pelo verificador sintético do A2. Anexos exigem cabeçalhos x-lunaris-synthetic-only: confirmed, intenção a3-test-* e nomes TESTE - ...; todas as relações da empresa devem conter apenas dados sintéticos.
- O arquivo tests/wrangler-f8-drive-hml.example.jsonc é SOMENTE referência. Ele contém placeholders inválidos de D1, Google Picker e project number, não representa deploy, nem substitui o wrangler.hml.jsonc legado existente.
- Antes de qualquer Cloudflare HML, confirmar D1 separado, host/rotas Access protegidos, Access JWT do HML, DNS, ausência de dados pessoais e plano de rollback. Não rodar Wrangler de produção nem reutilizar Client Secret/refresh de outra aplicação sem validação.
- Google OAuth Web client para HML precisa também de redirect URI exata https://licita-hml.lunaris.dev.br/api/v1/drive/oauth/callback e origem JavaScript https://licita-hml.lunaris.dev.br. A API key do Picker deve permitir referenciadores da HML e docs.google.com.
- HML Drive não executa archive-copy, não oferece delete nem exportação de D1. A configuração só se tornará utilizável após implantação supervisionada e teste remoto com conta Google de testes.

## Worker HML existente com binding R2 (compatibilidade sem exclusão)

O Worker real `lunaris-licita-hml` já possui `DB→lunaris-licita-hml`, `R2→lunaris-licita-hml-anexos`, domínio `licita-hml.lunaris.dev.br` e política Access `Administradores HML` exigindo login em todas as URLs (confirmado por capturas do operador em 17/11/2026). **Não remover o binding R2 e não criar outro Worker automaticamente.**

O roteador `web/ui/worker/index.mjs` agora usa `requestEnvironment`: para hostname HML Drive EXATO com flag exclusiva `LICITA_DRIVE_HML_ENABLED=f8_drive_hml_only`, sem flags PROD/A3 concorrentes, injeta cópia do ambiente com `R2:undefined` a todos os handlers. Não desconfigura R2 no Cloudflare nem acessa o bucket. Fora desse modo, mantém env original. O runtime Drive só ativa quando A1/A2 HML sintéticos confirmam; demais modos continuam fechados por seus próprios gates. As flags antigas A3 de uso de R2 precisam estar ausentes no modo Drive; não ativar ambos por engano.

**Importante:** o Worker HML atualmente publicado usa historicamente `web/src/hml/index.mjs`. Trocar para o Worker unificado `web/ui/worker/index.mjs` pode modificar APIs/rotas existentes e requer plano de implantação, backup e testes próprios. A existência de domínio/Access/DB por si só NÃO comprova prontidão de runtime. Não executar deploy antes de revisar esse impacto.

## Preflight D1 HML identificado pelo operador — 17/11/2026

- `wrangler whoami` indicou conta Cloudflare **09ad7e248022291c478341825459526c**, autenticada como lunarisgestaodetrafego@gmail.com. Conta e ID **não** são credenciais de autenticação.
- `wrangler d1 info lunaris-licita-hml`: ID **27baeb94-1561-4737-85b0-96c86c92e4bd**, 49 tabelas, 1.27 MB, ENAM, 0 gravações em 24 h. Esse identificador corresponde à conexão D1 HML observada no painel, sem evidência de vínculo ao D1 PROD.
- D1 PROD tem UUID diferente `8f844480-af15-4917-9d48-1a0b40e9f7ec`. Bloquear explicitamente comandos que apontem para esse ID.
- O `wrangler.hml.jsonc` **ainda** contém UUID e R2 fictícios e entrypoint `web/src/hml/index.mjs` que só retorna 503. **NÃO USAR** para publicação nem aplicar migration com ele.
- O template `tests/wrangler-f8-drive-hml.example.jsonc` **ainda** contém placeholders e não é configuracão executável. Para planejar a configuração final, usar o ID HML acima, nome Worker existente `lunaris-licita-hml`, DB binding `DB`, R2 legado `lunaris-licita-hml-anexos` e `keep_vars: true` para preservar variáveis do painel. Revisar assets e entrada unificada antes de criar config de publicação; os gates continuam desabilitados até aprovação.
- Backup operacional local de HML ANTES de escrever: exportar SQL completo em pasta **fora do Git**, usando o nome explícito `lunaris-licita-hml`, `--remote` e `--output` para arquivo de data única. Não incluir `--no-data`; o objetivo é capturar esquema **e dados**. Confirmar tamanho/hash e presença de tabelas sem publicar ou anexar o SQL ao chat. A exportação é leitura remota, mas pode bloquear brevemente consultas concorrentes no D1.
- Após export: comparar `_cf_KV`/tabelas, preparar ensaio de restauração em banco descartável e criar um plano de rollback. Somente então propor migration 0014 em HML; não misturar `wrangler d1 execute` e deploy. `migrations apply` não é automaticamente seguro porque há migrations 0001–0013 históricas já existentes; conferir registro de migrações primeiro.

### Exemplo de backup somente leitura (PowerShell, sem compartilhar arquivo)

```powershell
$backupDir = Join-Path $env:USERPROFILE 'Documents\LunarisLicita\backups'
New-Item -ItemType Directory -Force -Path $backupDir | Out-Null
$backupPath = Join-Path $backupDir ('lunaris-licita-hml-before-0014-'+(Get-Date -Format 'yyyyMMdd-HHmmss')+'.sql')
npx wrangler d1 export lunaris-licita-hml --remote --output "$backupPath"
if ($LASTEXITCODE -ne 0) { throw 'Falha no export D1 HML. Não prosseguir.' }
Get-Item -LiteralPath $backupPath | Select-Object Name,Length
Get-FileHash -Algorithm SHA256 -LiteralPath $backupPath | Select-Object Algorithm,Hash
```

Fonte Cloudflare: https://developers.cloudflare.com/d1/best-practices/import-export-data/

## Backup HML criado e candidato de configuração (17/11/2026)

**Comprovante do operador:** `npx wrangler d1 export lunaris-licita-hml --remote --output ...` retornou sucesso para UUID `27baeb94-1561-4737-85b0-96c86c92e4bd`, arquivo local `lunaris-licita-hml-before-0014-20261117-132544.sql` de **209.011 bytes**, SHA-256 `21AF63C4065F62B7CF431A4203D588EB492E38B423B488D3910800AA1E1FE725`. Dados exportados para pasta privada fora do Git. O conteúdo ainda NÃO foi restaurado/testado: um export e hash corretos não equivalem a prova de recuperação. **Não enviar dump nem URL assinada de exportação ao chat.**

**Candidato novo, NÃO DEPLOYAR:** `tests/wrangler-f8-drive-hml.verified-candidate.jsonc`, com nome de Worker HML existente, UUID real do D1 HML, bucket R2 HML já presente, `account_id` conferido, entrada UI unificada e `keep_vars:true`. Sem segredos, sem `vars`, sem ativar `LICITA_DRIVE_HML_ENABLED`. Mesmo assim, publicar o arquivo alteraria a implementação HML: `web/src/hml/index.mjs` hoje retorna 503 e a nova entrada possui APIs. É obrigatório testar reversibilidade da publicação, JWT/Access, compatibilidade de rota, isolamento multiempresa e persistência das variáveis do painel. A presença do R2 é somente física: o runtime `requestEnvironment` filtra R2 antes dos handlers quando HML Drive for habilitado com flags coerentes.

**Restauração local recomendada (PowerShell):** usar Python 3.12 já disponível no Windows para executar o dump num SQLite `:memory:`, contar 49 tabelas e verificar os registros esperados. Isso **não** acessa Cloudflare nem modifica banco remoto. A semântica SQLite local não substitui uma prova D1 Workerd/Time Travel. Não executar migration 0014, Wrangler deploy ou secrets nesta etapa. As tabelas Drive ainda não existem em HML.

## Restauração do backup validada localmente — 17/11/2026

O operador comprovou restauração integral do export D1 HML no SQLite `:memory:` via script Python temporário no Windows: **`PRAGMA integrity_check = ok`**, **49 tabelas**, **empresas=3, usuarios=1, usuarios_empresas=3, documentos=0, documento_versoes=0, documento_localizacoes=0** e marcador **`BACKUP_LOCAL_VALIDADO`**. SHA-256 do backup já conferido: `21AF63C4065F62B7CF431A4203D588EB492E38B423B488D3910800AA1E1FE725`. Script temporário excluído. A primeira tentativa `python -c` teve erro de quoting PowerShell 5.1, corrigida via arquivo `.py`.

**Limite:** a prova confirma legibilidade, integridade e contagens do dump SQLite; não equivale a restauração remota D1, uso Google OAuth, nem execução de migration. Nenhuma escrita remota ocorreu.

**Próximo gate só leitura:** inventariar tabelas F8 e qualquer controle de migrations antes de aplicar 0014 no HML. Verificar UUID HML `27baeb94-1561-4737-85b0-96c86c92e4bd`, abortar se mostrar PROD `8f844480-af15-4917-9d48-1a0b40e9f7ec`. Se tabela F8 já existir, não reaplicar. Não rodar migrations 0001–0013 nem wrangler.hml.jsonc legado (IDs falsos).

```powershell
npx wrangler d1 execute lunaris-licita-hml --remote --command="SELECT type, name FROM sqlite_master WHERE name IN ('f8_drive_conexoes','f8_drive_oauth_pending') OR name LIKE '%migration%' ORDER BY type,name;"
```

## R157 — F8 Drive ativado em produção (25/11/2026)

- **Configuração mínima:** além das vars/secrets já presentes (Access, `LICITA_DRIVE_CONNECT_ENABLED`,
  client OAuth, chave de selagem), apenas a var pública `LICITA_PROD_F8_DRIVE_ENABLED=f8_drive_live`,
  aplicada pelo deploy protegido (`flagsDeDeploy` da política; não versionada em `wrangler.jsonc`,
  preservada por `keep_vars`). O caminho R2 (`LICITA_PROD_F8_ENABLED`/bucket) continua proibido.
- **Escopo:** inalterado (`drive.file`); nenhuma chamada de permissão/compartilhamento; respostas de conteúdo
  `private, no-store` + `attachment`; IDs do Drive nunca expostos na API.
- **Documentos migrados (F11D):** metadados compatíveis sem correção (17 documentos, versões e localizações
  `VERIFICADO`, vínculos de dono único). Produção 17/17 listados e abertos com SHA-256/tamanho iguais.
- **Testes:** `web/integration/f8-drive-prod-miniflare.test.mjs` (suíte `f8-drive`, Drive simulado,
  dados sintéticos) e `migrador ensaiar-f8 --pacote … --backup /privado/backup/<R156>.sql` (cópia
  descartável dos metadados reais). Conferência em produção: `node tools/f11e/prod-r157.mjs f8 …`
  (somente GET/SELECT, bytes não gravados).
- **Rollback de código:** `wrangler rollback <versão anterior> --name lunaris-licita` (não reverte D1;
  exige autorização).

## R157 — Auditoria da chave Picker (26/11/2026)

Classificação: **ADEQUADAMENTE RESTRITA**, com base na inspeção pessoal do gestor no Google Cloud Console
(projeto Lunaris Licita), confirmada por captura de tela. O valor da chave não foi registrado.

- Tipo: API key pública de navegador (não é OAuth Client Secret nem token).
- Restrição de aplicativo: Sites (HTTP referrer).
- Restrição de API: somente Google Picker API.
- Referenciadores: `https://docs.google.com/*` (necessário: iframe do Picker), `https://licita.lunaris.dev.br/*`
  (necessário: origem produtiva) e `https://licita-hml.lunaris.dev.br/*` (necessário enquanto a mesma chave for
  compartilhada com a HML; a UI trata essa origem em `DriveStoragePanel.tsx`).
- O nome da chave («Lunaris Licita — Google Picker HML») não corresponde ao uso em produção.

Recomendação de endurecimento (não executada na R157): chaves distintas para PROD e HML; na de produção,
apenas a origem produtiva e `docs.google.com`. Rotação ou alteração de restrições exige autorização.
