# R164D.4B — Plano de homologação isolada · H1 em andamento

**12/12/2026 · [H2 a H4 preparadas em laboratório](H2_H4.md).** Entradas desativadas, homologação real pendente. Retomar pela [H1](H1.md).

## Ponto de retomada · 0.5.10

A [HML-Prep 3](HML_PREP_3.md) preparou dois Workers isolados e o pacote de consulta. As rotas documentais da tabela abaixo continuam bloqueadas em H1 e H2. Os modelos de configuração começam desligados. [H0](H0.md) provisionou e verificou o D1 exclusivo em 12/12/2026. Não repetir a criação nem a carga. A cota do WAF adicional ficou sem confirmação. [H1](H1.md) foi autorizada. O Access individual foi configurado e testado no simulador. A prova de borda devolveu 429 e o Worker de autorização foi publicado. Após a interrupção por DNS, o ROG Ally resolveu o host de autorização e obteve HTTP 302 para o Access. A sessão do Wrangler no Ally estava expirada. Usar o [painel de Windows](H1.md) para conferir o ambiente antes da ativação. Não repetir os iniciadores anteriores. A identificação da conta e da pasta exclusivas do Drive foi adiada pelo gestor para antes de H3. As decisões anteriores estão preservadas abaixo para rastreabilidade.

## Atualização após a AUD-02 · 11/12/2026

A [revisão da AUD-02](LICITA_AUD_02_Revisao.md) registra o parecer sobre a 0.5.8. A preparação 1 e 2 gera a 0.5.9 somente para laboratório. A execução real continua sujeita aos marcos H0–H5. A autorização desta rodada cobre código e testes isolados. Nenhum host deste plano foi ativado nesta rodada.

| Caminho sob `/api/v1/extension/pncp/` | Contrato proposto, sempre POST JSON com bearer, escopo `pncp:import`, empresa e ACL |
|---|---|
| `documents-import` | Importação explícita dos anexos escolhidos. A extensão gera um UUID por tentativa antes de enviar. |
| `documents-status` | Consulta o resultado do UUID para o mesmo usuário, empresa, contratação e sequencial. Sem chamada ao Drive ou PNCP. Não inicia recuperação. |
| `documents-reconcile` | Recuperação explícita. Pode reenviar os mesmos bytes ao mesmo ID nas condições da recuperação. |
| `documents-pending` | Apenas ADMIN ativo da mesma empresa. Consulta a pendência. |
| `documents-abandon` | Apenas ADMIN ativo da mesma empresa, com UUID da pendência e confirmação `PRESERVAR_EFEITO_INCERTO`. Mantém o histórico e não apaga o arquivo. |

Antes de H0, revisar o CI da M023, obter autorização para provisionar e manter a origem de produção isolada. Antes de expor `/api/v1/extension/auth/exchange`, definir e testar a limitação por IP na borda da API. O limite por autorização continua necessário. Em H1 e H2 manter importação, recuperação e abandono desativados. Escrita no Drive de teste requer H1 e H2 aprovados e autorização separada. No H4 testar perda da confirmação após gravação, consulta pelo UUID, recuperação com ID reservado, corrida com encerramento administrativo e memória do isolate com PDF de 8 MiB.

## Contexto histórico anterior à primeira auditoria

Baseline congelado: 13f1456ce519f842a0ad832b6d7ef4608891d635; CI 48798607037 PASS 7/7, 1.207 execuções de testes e jornada Chromium. O pacote 0.5.4 continua local-only. Auditoria independente ainda não executada: mandato R164D4B_AUD_01.md. R162 adiada. Nenhuma alteração de Worker, D1, Access, Drive, DNS, OAuth ou produção.

## Decisão arquitetural candidata, sujeita à auditoria e aprovação
O cliente atual faz fetch com credentials:omit e Authorization Bearer próprio; proteger toda a API pelo Access interativo pode devolver redirect/login antes da validação do bearer. Não distribuir Access service token no MV3, não reaproveitar cookie de sessão, não desativar Access de produção. Cloudflare documenta aplicações e caminhos públicos; um override público pula TODA a autenticação Access. Assim, NÃO usar bypass/override amplo no Worker comercial. Proposta: dois hosts e Workers exclusivos HML, ambos sem workers.dev/preview, sem assets, R2, serviços financeiros, cron, e-mail, Gabi ou bindings produtivos. Não reutilizar o D1 HML anterior sem prova de isolamento; criar novo somente após autorização.

| Superfície | Proposta |
|---|---|
| licita-ext-auth-hml.lunaris.dev.br | Worker lunaris-licita-ext-auth-hml; Access obrigatório em todo o host, apenas contas de teste autorizadas, valida JWT/issuer/aud no Worker. Rotas /extensao/autorizar, receber, conectados, revogar. |
| licita-ext-api-hml.lunaris.dev.br | Worker lunaris-licita-ext-api-hml; sem login Access interativo, API estritamente allowlist; exchange autenticado por código único+PKCE, todas as demais rotas por bearer próprio, escopo, sessão, tenant e ACL. limite por IP na borda antes da exposição; nega demais paths. |
| D1 | Um D1 novo dedicado aos dois Workers HML; somente dados sintéticos e identidades de teste; M001–M023 após revisão e autorização; sem binding PROD. |
| Drive | Projeto OAuth/conta e raiz exclusivas de teste, drive.file, sem pasta da empresa, sem reutilizar credenciais produtivas. Segredos só no Worker. |

Os nomes foram conferidos no [inventário de H0](H0.md). Revalidar antes de ativar. O classificador tools/extension/r164d4b-hml-boundary.mjs testa somente a separação de rotas/métodos, formato de credencial e origem; NÃO valida criptografia, NÃO é Worker, NÃO autoriza nem implanta. JWT e bearer sintéticos que passam formato ainda devem ser recusados pelos handlers reais. A API comercial /pncp/import permanece fora da allowlist. A política de CORS deve ser específica; Origin não é autenticador e não se deve depender dele. Verificar no Chrome real a permissão de host e a presença/ausência de Origin, além de caminhos normalizados pelo proxy. A navegação /extensao/receber tem link relativo ao Radar no baseline; a futura HML precisa resolver esse destino explicitamente ou exibir indisponibilidade, sem apontar para produção.

### Antes de escrever runtime HML
- Receber parecer independente do SHA congelado, corrigir achados bloqueantes e retestar; revisar topologia. Definir validade máxima do bearer e vínculo com expiração/revogação do Access, inclusive commit atômico.
- Fixar ID da extensão HML e callback exato chromiumapp.org; separar AUTH_ORIGIN/API_ORIGIN por build revisado (sem edição manual do ZIP, sem host variável pelo usuário). Manifest só hosts HML previstos; sem service tokens. Verificar Google login dentro de launchWebAuthFlow, state/PKCE, cancelamento e troca de conta. Se IdP recusar user-agent, tratar como bloqueio e revisar fluxo; não contornar controles do Google.
- Privacidade: recomendação neutralizar indicadores empresariais no DOM público, mostrar resultado apenas em UI controlada pela extensão. Preservar botões de navegação/anexos; não usar Shadow DOM como fronteira de segurança. Decisão e implementação depois do parecer.
- Recuperação: avaliar generateIds e POST resumable contra ID persistido, compare-and-set, colisão/409, GET verificado; não reemitir upload após resultado incerto sem prova. Tratar timeout fim a fim e revogação. Não aumentar timeout indiscriminadamente sem medir.

## Etapas de execução real, sob autorização específica

**H0** — Inventariar recursos, distinguir IDs, conferir cobertura do Access, callback autorizado, limitador, backup e plano de retirada. Manter os segredos fora do Git e dos logs.

**H1** — Publicar apenas os Workers candidatos de HML com a trava de escrita comercial. Restringir o host de autorização pelo Access e testar o acesso permitido e negado. Verificar a rejeição de JWT inválido pelo próprio Worker. Provar o limite por IP antes da exposição. Testar ausência de cookie ou bearer, callback, exchange, PKCE incorreto, reutilização de código, expiração, escopos e revogação. Conferir 404 e 405 nas chamadas indevidas, sem redirecionamentos inesperados. Nenhuma credencial de serviço privilegiada no cliente.

**H2** — Conferir as páginas reais do PNCP e do Compras nos dois casos D.2. Testar seleção, privacidade, navegação SPA e identidade. Não efetuar lance, proposta ou importação comercial.

**Antes de H3** — Identificar a conta e a pasta exclusivas de teste no Drive, conforme decisão do gestor em 12/12/2026. Essa identificação não autoriza escrita.

**H3** — Exigir H1 e H2 aprovadas e autorização separada para escrita apenas no Drive de teste. Escolher PDFs públicos incluindo um caso ignorado. Reler o conteúdo e conferir SHA, versão, deduplicação, pasta, ficha e central. Não gravar na empresa.

**H4** — Interromper antes e depois do `fence`. Verificar recuperação, ACL, revogação e troca de conexão. Não reenviar às cegas nem excluir objetos automaticamente. Testar IDs, pastas de destino, MIME, tamanho, hash, concorrência, tempos e orçamento.

**H5** — Comparar inventários inicial e final, executar a reversão autorizada, preservar produção, revogar o token de teste e suspender HML conforme autorização. Registrar as evidências com SHA da candidata e o resultado de cada etapa.

H0 não autoriza deploy. As proteções de produção permanecem em vigor.

## Referências primárias verificadas em 11/12/2026
- https://developers.cloudflare.com/cloudflare-one/access-controls/policies/app-paths/ — separação de apps/paths e precedência; public override não autentica.
- https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/self-hosted-public-app/ — validação JWT na origem.
- https://developer.chrome.com/docs/extensions/reference/api/identity — launchWebAuthFlow e callback.
- https://developers.google.com/workspace/drive/api/guides/api-specific-auth — drive.file.
- https://developers.google.com/workspace/drive/api/reference/rest/v3/files/generateIds — IDs pré-gerados (proposta, não implementada).
- https://developers.google.com/workspace/drive/api/guides/manage-uploads — upload resumable.
