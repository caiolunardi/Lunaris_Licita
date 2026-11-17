# LICITA-ROD-20261117-100 — F8 Drive, recuperação de conexão e HML real segregada

- **ID:** `LICITA-ROD-20261117-100`
- **Sistema:** `licita`
- **Protocolo:** `context/v1`
- **Estado da rodada:** `PREPARADA`
- **Corte:** `2026-11-17`
- **Branch:** `feat/f8-drive-por-empresa-20261117`
- **PR:** `#50` (draft, não integrada)
- **Natureza:** revisão técnica, correções preventivas e preparo de homologação sem alterar bancos/Cloudflare/Google reais.

## Decisão preservada

Google Drive administrado pela empresa é armazenamento principal. Cloudflare D1 contém registros e metadados. R2 não é obrigatório. Exportação/importação e backup dos dados de uma empresa em formato .licita foram expressamente adiados. UX LUX integral somente após funcionalidades.

## Mudanças de código após o HEAD já testado f213422d

1. OAuth: reautorização da mesma conta Google passa a ser permitida mesmo com documentos, identificando conta por Drive about.get user.permissionId sob o escopo mínimo drive.file, mantendo pasta e arquivos. Troca para outra conta é negada quando existem localizações Drive, inclusive com verificação atômica no update D1.
2. Migration 0014 (ainda não aplicada): acrescenta drive_user_permission_id (ID opaco da conta) e protege o estado OAuth; apenas estados vencidos há mais de 24h podem ser expurgados, evitando crescimento eterno de pendências criptografadas.
3. Downloader Drive: deixa de usar arrayBuffer sem limite; lê o stream remoto até o tamanho declarado no D1 (máximo 8 MiB), rejeitando excedente, parcial ou divergência SHA-256. Upload continua sem apagar objeto externo incerto.
4. HML Google Drive: runtime hml_drive exige https://licita-hml.lunaris.dev.br, A1/A2 HML sintéticos, D1 HML separado, flag específica LICITA_DRIVE_HML_ENABLED=f8_drive_hml_only e nenhum binding R2 ou flags PROD concorrentes. Rotas ADMIN de storage também exigem empresa sintética no HML.
5. HML uploads: x-lunaris-synthetic-only: confirmed, x-doc-intent com prefixo a3-test- e nome TESTE - ...; relações e documentos HML devem continuar sintéticos, guardas contra documentos LEGADO/R2.
6. UI: HML expõe Documentos e Configurações apenas com mensagens de teste; a tela de configurações HML não aciona ferramentas F9 que não estejam habilitadas. Contrato de capabilities distingue hml_drive e prod_drive.
7. Testes adicionados: identificação de conta, reautorização da mesma conta, recusa de troca, expiração de estados OAuth, download remoto acima do limite e gate HML; contrato UI ampliado.
8. Config exemplo tests/wrangler-f8-drive-hml.example.jsonc, com placeholders, nunca para deploy direto. Runbook Google/HML atualizado.

## Evidências e limites

- Evidência anterior do operador, no HEAD f213422d: 14 Node + 17 F8 Miniflare + 37 F6/F7 + 80 Vitest + 4 Playwright = 152 PASS; build PASS. Essa prova é válida para aquele HEAD, não homologação automática das mudanças desta rodada.
- Nesta rodada, verificada **sintaxe** de três módulos Worker, um arquivo de testes e JSON do template HML. Isso NÃO executa funções de runtime nem substitui Node/Vite.
- Ensaio isolado SQLite executado com sucesso para SQL de criação de tabelas/triggers da migration 0014 modificada; confirmado que OAuth recente não pode ser deletado, estado vencido pode ser limpo e versão CAS avança. Não é execução D1/Miniflare.
- NÃO foram executados Node/Vitest/Playwright posteriores à refatoração, nem Google OAuth/Picker reais, Cloudflare HML/PROD, migration 0014 remota, secrets, DNS, alterações no GitHub main ou arquivos reais.
- Validador context/v1 integral havia retornado 205 achados majoritariamente históricos; saneamento editorial separado sem maquiar evidência. Rodada 100 usa metadados no formato esperado.

## Gates seguintes

1. Em conta Google Cloud para piloto, habilitar Google Drive API + Google Picker API, configurar consentimento de teste, autorização drive.file e OAuth Web client com redirect HML e PROD; credenciais não podem ir para Git/chat.
2. Preparar worker HML realmente segregado: confirmar D1 HML real, domínio/Access, migration 0014 **só HML**, secrets próprios, projeto Google de testes e flag hml_drive. O template fornecido possui placeholders inválidos e não é deployável.
3. Rodar provas focadas do novo HEAD (Node Drive, build/Vitest e pelo menos F8 Miniflare), depois E2E real com documento inteiramente fictício; não usar dados de produção.
4. Só após homologação real: revisar PR #50, discutir merge sem ativação, e gates PROD separados. Nunca habilitar escrita PROD apenas por teste local.
5. F9/F10, gates R7 E5/E6 e migração LEGADO seguem planejados; LUX transversal depois das funcionalidades.

Runbook: docs/operations/F8_DRIVE_EMPRESA_IMPLANTACAO_V1.md.

## Evidência adicional de infraestrutura e compatibilidade (17/11/2026)

O operador confirmou em capturas do Cloudflare: Worker `lunaris-licita-hml`, D1 `lunaris-licita-hml` (3 empresas de teste, uma ADMIN; 0 documentos), binding R2 já existente `lunaris-licita-hml-anexos`, rota `licita-hml.lunaris.dev.br` e proteção Access `Administradores HML`, com autenticação requerida em todas as URLs e valores AUD/JWKS exibidos. Capturas de painel não substituem teste de callback OAuth autenticado.

**Correção na branch (commit 1bce6df):** `web/ui/worker/f8-drive-hml-env.mjs` cria visão filtrada do ambiente com R2 ausente somente para requisições no host HML exato, flag exclusiva Drive, e sem flags PROD/A3. O binding real R2 continua preservado no Worker, mas nenhum handler no modo Drive o recebe. `f8-drive-service` exige A1/A2 HML sintéticos e ausência de flags A3 concorrentes. Teste de isolamento acrescentado à suíte Node; **ainda não executado pelo operador**. Não criar segundo Worker nem remover R2 sem um novo motivo verificável.

**Risco de implantação:** o Worker atualmente publicado possivelmente usa entrada HML legada `web/src/hml/index.mjs`, enquanto o novo fluxo Drive está em `web/ui/worker/index.mjs`. Preparar revisão do diff de implantação e preflight; não executar deploy sobre o Worker existente sem demonstrar preservação das rotas e Access.

## Correção focal após testes Windows (17/11/2026)

O operador executou o HEAD `14e95ff` e obteve **11/12 testes Node**, com falha apenas no caso de reautorização da mesma conta: uma asserção considerava toda ocorrência de `FROM documento_localizacoes` como consulta independente, embora a string SQL do `UPDATE f8_drive_conexoes` incluísse corretamente uma subconsulta atômica `NOT EXISTS` de proteção. O TypeScript do `DocumentsPage.tsx` também apontou TS2367 por redundância da comparação `hml_drive` em ramo já estreitado. O build foi bloqueado antes do Vite.

Correções no commit `8bc8a0a2`: teste agora distingue consultas `first` independentes de subconsultas embutidas no `UPDATE` e continua exigindo o `NOT EXISTS` de proteção; JSX remove condição redundante sem alterar mensagem para HML Drive. **Não houve mudança na regra OAuth nem em banco, Worker remoto ou credenciais.** Reexecutar apenas `node --test web/tests/f8-drive-service.test.mjs` e `npm --prefix web/ui run build` no novo HEAD; ainda não declaramos PASS dessa correção.

## Evidência local focal recebida — 17/11/2026

Após a correção da PR #50 (código no commit `8bc8a0a2`; documento posterior `dceffb06`), o operador enviou novo retorno do Windows:
- `node --test web/tests/f8-drive-service.test.mjs`: **12/12 PASS, zero falhas**, incluindo reautorização mesma conta, negação de troca, integridade, limites e isolamento R2 físico/HML.
- `npm --prefix web/ui run build`: **TypeScript PASS + Vite Worker PASS + Vite client PASS + F0_BUDGET_PASS**. Worker 400,11 kB; client inicial gzip 72.576/122.880 bytes; JS total gzip 177.980/245.760 bytes; CSS gzip 11.092/32.768 bytes.
- O retorno não inclui saída de `git rev-parse HEAD`; atribuir a prova à correção funcional observada, sem inventar SHA do checkout. Nenhuma nova suíte integral Miniflare/Playwright foi executada após as modificações.
- Google OAuth real, D1 HML migration 0014, cliente Picker, secrets, deploy e teste real de upload **ainda pendentes**. Proteção Access HML e bindings DB/R2 foram inspecionados visualmente, não substituem prova E2E.

**Próximo gate:** obter identidade completa do D1 HML via comando somente leitura ou painel Cloudflare; revisar config Wrangler HML (atual tem UUID placeholder e entrypoint 503), realizar backup reversível antes de qualquer migration remota; não executar `wrangler deploy` ou `d1 migrations apply` por padrão.

## Identidade D1 HML e próximo gate

O operador confirmou com `wrangler whoami` e `d1 info`: conta 09ad7e248022291c478341825459526c; banco HML 27baeb94-1561-4737-85b0-96c86c92e4bd, 49 tabelas, 1,27 MB, 0 writes/24h. Preparar backup SQL **fora do Git** antes da migration 0014; `wrangler.hml.jsonc` ainda contém UUID placeholder/entrypoint 503 e não serve para deploy. Ver runbook; nenhuma ação remota executada por este commit documental.

## Evidência: export SQL pré-0014 concluído

O operador apresentou export remoto do D1 HML, com caminho local fora do Git, **209011 bytes**, SHA-256 `21AF63C4065F62B7CF431A4203D588EB492E38B423B488D3910800AA1E1FE725`. Export concluído com sucesso; restauração ainda não comprovada. Novo arquivo somente candidato `tests/wrangler-f8-drive-hml.verified-candidate.jsonc` com ID real D1 e bucket R2 HML existente, sem secrets e sem flags Drive habilitadas. NENHUM deploy/migration remota realizado. Próxima prova: restauração do dump em SQLite local isolado e verificação do schema/linhas; não compartilhar SQL/URL assinada.

## Restauração do backup validada localmente — 17/11/2026

O operador comprovou restauração integral do export D1 HML no SQLite `:memory:` via script Python temporário no Windows: **`PRAGMA integrity_check = ok`**, **49 tabelas**, **empresas=3, usuarios=1, usuarios_empresas=3, documentos=0, documento_versoes=0, documento_localizacoes=0** e marcador **`BACKUP_LOCAL_VALIDADO`**. SHA-256 do backup já conferido: `21AF63C4065F62B7CF431A4203D588EB492E38B423B488D3910800AA1E1FE725`. Script temporário excluído. A primeira tentativa `python -c` teve erro de quoting PowerShell 5.1, corrigida via arquivo `.py`.

**Limite:** a prova confirma legibilidade, integridade e contagens do dump SQLite; não equivale a restauração remota D1, uso Google OAuth, nem execução de migration. Nenhuma escrita remota ocorreu.

**Próximo gate só leitura:** inventariar tabelas F8 e qualquer controle de migrations antes de aplicar 0014 no HML. Verificar UUID HML `27baeb94-1561-4737-85b0-96c86c92e4bd`, abortar se mostrar PROD `8f844480-af15-4917-9d48-1a0b40e9f7ec`. Se tabela F8 já existir, não reaplicar. Não rodar migrations 0001–0013 nem wrangler.hml.jsonc legado (IDs falsos).

```powershell
npx wrangler d1 execute lunaris-licita-hml --remote --command="SELECT type, name FROM sqlite_master WHERE name IN ('f8_drive_conexoes','f8_drive_oauth_pending') OR name LIKE '%migration%' ORDER BY type,name;"
```

## Inventário remoto final e pausa deliberada (17/11/2026)

O operador executou `wrangler d1 execute lunaris-licita-hml --remote --command="SELECT type, name FROM sqlite_master WHERE name IN ('f8_drive_conexoes','f8_drive_oauth_pending') OR name LIKE '%migration%' ORDER BY type,name;"`. O Wrangler confirmou banco D1 HML `27baeb94-1561-4737-85b0-96c86c92e4bd`, execução de 1 query em 0,38 ms, **nenhuma linha exibida**. Isso indica ausência das duas tabelas F8 e de objetos de schema contendo "migration" nos nomes; não estabelece por si só presença/ausência de registros de tracking com outros nomes. **Migration 0014 não foi aplicada nesta rodada**.

Decisão de fluxo em resposta ao desgaste do operador com PowerShell: pausar a ativação real do Google Drive e não exigir novos comandos nem prints de Cloudflare. Preservar PR #50 como draft, backup HML validado (hash, SQLite restore), código focal 12/12 PASS, build PASS, deployment/secrets/Google OAuth reais pendentes. **Retomar a produção de funcionalidades**: F9 é próximo candidato para integração de ferramentas/preço/notificações/equipe/auditoria; F10 Gabi após priorização. A fase de integração remota F8 não bloqueia edição de código das demais features. Não confundir pausa de homologação com F8 pronta para uso real.
