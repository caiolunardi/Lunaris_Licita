# R158 — Recuperação da Orbita-Extension (investigação e preservação)

Rodada: [rodada R158](../../contexto/rodadas/LICITA-ROD-20261126-158-notificacoes-orbita-extension.md).
Frente investigativa: **nenhum código novo de extensão foi implementado, instalado ou executado**;
o repositório antigo não foi alterado.

## 1. Fontes examinadas

| Fonte | Resultado |
|---|---|
| `github.com/caiolunardi/Licita` (espelho `clone --mirror` privado, somente leitura) | 8 branches; `main` `7fd0d58` (06/09/2026 09:58 BRT); `feat/orbita-extension-auth` `3a4a4e0` (06/09/2026 08:35) **já contida na `main`** (`main..feat` vazio); `homologacao` `2434c01` |
| `github.com/lunarisgestaodetrafego/Licita` | Mesmo repositório (mesmos refs; `main` `7fd0d58`) |
| Repositórios separados `Orbita-Extension`, `orbita-extension`, `Licita-Extension`, `Orbita`, `Orbita_Extension`, `lunaris-orbita-extension` nas duas contas | **Inexistentes ou inacessíveis** (`Repository not found`) |
| `D:\Projetos\Licita\Licita` (clone local de 07/08/2026, anterior à extensão) | Sem código de extensão |
| `D:\Projetos`, `D:\Claude`, `D:\Backups`, `D:\Lunaris` (busca por `manifest.json` com `manifest_version`, `.crx`, `.zip` de extensão, pastas `*orbita*`/`*extens*`) | **Nenhum cliente Manifest V3** encontrado |
| Metadados de extensões instaladas (Chrome/Edge/Brave: só `manifest.json` de pacotes, sem cookies, sessões, histórico ou armazenamento) | Nenhuma extensão Órbita/Lunaris/PNCP instalada |
| Histórico Git completo (410 commits, todas as branches) | Únicos `manifest.json` são fixtures PNCP de teste; nenhum `manifest_version` |

**Conclusão:** backend **LOCALIZADO**; cliente Chromium **NÃO LOCALIZADO**. A própria documentação
antiga registra o cliente como fase seguinte ("Futuro (Fase 3B): Cliente Orbita-Extension…";
"`chrome.identity`, storage, UI PNCP — Orbita-Extension (fase seguinte)"), o que indica que o cliente
provavelmente nunca foi versionado.

## 2. Preservação (privada, fora do Git)

Diretório: `%LOCALAPPDATA%\Lunaris\Licita\R158\orbita\preservacao` (gerado por
`node tools/r158/orbita-preservacao.mjs <espelho> <ref> <saída>`):

| Artefato | Conteúdo |
|---|---|
| `Licita-espelho-7fd0d58.bundle` (+ `.sha256`) | Bundle Git **de todas as branches**, verificado com `git bundle verify`; SHA-256 `f564e7057040d809ccfc1eb00d0dd3746a413b6fac8efe57accf942f8aa26ede` |
| `orbita-backend-manifesto-7fd0d58.json` / `SHA256SUMS` | 77 arquivos do backend/integração/documentação (`main`); SHA-256 do manifesto `a003556a5bd8e0f0a3b727295e552f41b731f44ad4190674b2c5408a483a886c` |
| `orbita-backend-manifesto-3a4a4e0.json` / `SHA256SUMS` | 69 arquivos (`feat/orbita-extension-auth`); manifesto `3b72c268bb0675d7663cef55ed4d7ce4f66f14c786b79f2430cabda3a0ca77cc` |
| Varredura de credenciais | **0 ocorrências** (chaves privadas, Google API key, JWT, segredo Supabase, token GitHub, atribuições secretas); o único segredo citado é um literal de teste (`orbita-extension-test-secret-min-32-chars!!`) |

## 3. Inventário funcional do backend antigo (Next.js + Supabase + Vercel)

| Componente | Arquivos | Função |
|---|---|---|
| Autorização PKCE S256 | `app/(public)/extensao/autorizar`, `app/actions/extensao-auth.ts`, `lib/extensao/{pkce,redirect-uri,solicitacao,tokens}.ts` | Código JWT 90 s, troca por Bearer HS256 7 dias; redirect só `https://{id}.chromiumapp.org` com allowlist |
| Bearer + membership ao vivo | `lib/extensao/{bearer,autenticar-requisicao,membership-live,scopes}.ts` | Escopos `extension:identify`, `pncp:import`; organização do token |
| `GET /api/extensao/me` | `app/api/extensao/me` | Identidade/organização |
| `POST /api/extensao/pncp/status` | `lib/extensao/pncp-status.ts` | Até 50 IDs PNCP, só banco, isolado por organização |
| `POST /api/extensao/pncp/importar` | `lib/extensao/pncp-importar.ts`, `lib/processos/adicionar-contratacao-pncp.ts` | Valida ID, deduplica por organização (`extimp_<sha256(org+pncp)[:40]>`), consulta PNCP oficial, cria processo com todos os itens selecionados |
| Adaptador PNCP | `lib/integracoes/pncp/*`, `pncp-busca/*` | Consulta/itens/arquivos (`pncp.gov.br/api/consulta` e `/api/pncp`), normalização, erros, fixtures |
| Documentos PNCP → Drive | `lib/processos/documentos-drive/*`, `app/actions/processos-documentos-drive.ts`, `components/processos/ProcessoDocumentosDrivePncp.tsx` | Descoberta, prévia, **seleção explícita**, download seguro (allowlist de hosts, anti-SSRF, timeouts, tamanho, SHA-256), pastas canônicas, versões, retomada por lotes |

Portais efetivamente suportados: **somente PNCP** (`pncp.gov.br`). A integração direta com
Compras.gov.br/SIASG **não foi implementada** (a auditoria `COMPRAS_GOV_API_DISCOVERY.md` deixou SIASG
fora do MVP; amostra `compras.dados.gov.br` respondeu 404). Domínios referenciados: `pncp.gov.br`,
`www.gov.br`, `compras.dados.gov.br`, `drive.google.com`, `orbita.lunaris.dev.br`,
`licita-ipusp.vercel.app` (antiga produção) e domínios de teste. Não há content script, popup ou
service worker no repositório.

## 4. Matriz de reaproveitamento

| Componente | Classificação | Observação |
|---|---|---|
| Identificação PNCP (`parseNumeroControlePncp`, `validarPncpIdExtensao`) | Reutilizável diretamente | TypeScript puro; portar para `.mjs` com testes |
| Integração Compras.gov.br | **Não localizado / não implementado** | Só PNCP; SIASG/Compras.gov exige descoberta nova |
| Content script | Não localizado | Cliente inexistente |
| Botão de importação | Não localizado | Só o contrato `/status` → `/importar` está documentado |
| Consulta de status em lote | Reutilizável mediante adaptação | Trocar Supabase por D1 (`licitacoes` + chave externa por empresa) |
| Autenticação PKCE/Bearer | Específico da infraestrutura antiga → adaptar | Cloudflare Access protege o domínio; ver 5 |
| Itens e lotes | Reutilizável mediante adaptação | Mapear para `licitacao_itens` (F4) e lotes; sem "selecionar todos" implícito |
| Descoberta documental | Reutilizável mediante adaptação | Adaptador `arquivos` do PNCP |
| Pré-visualização | Reutilizável mediante adaptação | Integrar ao F8 (Drive por empresa) |
| Download seguro | Reutilizável mediante adaptação | Reescrever com `fetch` + streams do Workers (sem `fs`/`tmpdir`), mantendo allowlist/timeouts/SHA-256 |
| Deduplicação | Reutilização conceitual | Chave determinística por empresa + número de controle |
| Versionamento documental | Reutilização conceitual | Usar `documentos`/`documento_versoes`/localizações do D1 (F8/F11D) |
| Persistência Supabase/RPC/RLS | Obsoleto | Substituído por D1 + IAM R7 |

## 5. Arquitetura-alvo e plano de adaptação (proposta para rodadas futuras — não implementado)

Princípio aprovado: a extensão é **porta de entrada** do Lunaris Licita, sem motor próprio, sem
acesso direto ao D1, sem credenciais do Drive, sem Gemini, sem ações no portal sem confirmação.

1. **Cliente MV3**: `service_worker` + content script restrito às páginas de contratação do PNCP (padrão de URL a confirmar na rodada de implementação)
   (identifica o número de controle no DOM **e** na URL; o backend revalida) + popup;
   `host_permissions` só `https://licita.lunaris.dev.br/*` e `https://pncp.gov.br/*`;
   permissões `storage`, `identity`.
2. **Autenticação de escopo limitado sob Cloudflare Access**: aplicação Access dedicada a
   `/api/v1/extension/*` com **service token por instalação** ou fluxo PKCE próprio emitido pelo
   Worker após sessão Access do usuário (código 90 s → token opaco curto armazenado com hash no D1,
   escopos `extension:status`, `extension:import`), revogação individual ("aplicativos conectados").
   Nunca contornar Access; a credencial da extensão não acessa outras APIs.
3. **Endpoints Worker** (novos, futuros): `POST /api/v1/extension/pncp/status` (≤50 IDs, só D1,
   isolado por empresa), `POST /api/v1/extension/pncp/preview` (dados oficiais + documentos
   disponíveis, sem gravar), `POST /api/v1/extension/pncp/import` (idempotente por
   `intentId` + chave `empresa+numeroControle`, cria licitação/itens pelo domínio F4 e agenda
   documentos **selecionados** no F8).
4. **Schema** (migration futura): `licitacoes.identidade_externa` (provedor, id externo) com
   `UNIQUE(empresa_id, provedor, id_externo)`; tabela `extensao_credenciais` (hash, escopos,
   expiração, revogação, usuário, empresa); `extensao_importacoes` (diário idempotente).
5. **Documentos**: download seguro no Worker com allowlist `pncp.gov.br`, limite de bytes, SHA-256 e
   gravação pela infraestrutura F8 da empresa; seleção explícita obrigatória (decisão histórica 3.6A).
6. **Retificações e prazos**: consulta periódica de `atualizacao` do PNCP para licitações importadas
   (Cron do Worker, idempotente), sem ações automáticas no portal.

## 6. Proposta de versionamento seguro no GitHub

- Não publicar o bundle integral (contém histórico Supabase/Vercel e dados de homologação antiga).
- Criar, quando autorizado, diretório `extension/` **neste** repositório (ou repositório privado
  `Lunaris_Licita_Extension`) apenas com código novo; portar do antigo somente os módulos puros
  listados como reutilizáveis, com referência ao commit `7fd0d58` e SHA-256 do arquivo de origem
  (tabela `SHA256SUMS`), após sanitização (sem URLs de produção antigas, sem fixtures com dados
  reais de órgãos além dos públicos do PNCP).

## 7. Resultado

Backend antigo: **LOCALIZADO** (commit `7fd0d58`, manifesto e bundle preservados).
Cliente Chromium: **NÃO LOCALIZADO** (busca em GitHub, diretórios autorizados e metadados de
extensões). Gate G: **PARCIAL** — `R158_ORBITA_EXTENSION_RECOVERY_PARTIAL` (backend recuperado e
analisado; cliente inexistente nas fontes acessíveis).
