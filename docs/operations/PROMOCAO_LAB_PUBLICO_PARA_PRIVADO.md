> **ATUALIZAÇÃO DE POLÍTICA (10/11/2026):** este procedimento permanece como referência histórica para casos em que se escolha usar o laboratório público, mas **não é mais um gate obrigatório** para interfaces visuais. O responsável determinou entrega contínua direta de UI para `main` e produção, com auditorias abrangentes no final. Regras sobre PRs empilhadas, CI pública obrigatória e autorização individual de cada UI release cedem lugar à [POLÍTICA DE ENTREGA CONTÍNUA](POLITICA_ENTREGA_CONTINUA_MAIN_PRODUCAO.md). Para operações reais e migração, continuam necessários controles mínimos de autenticação/integridade e procedimento explícito de alteração remota.

# Promoção do laboratório público para o repositório privado

**Estado:** processo aprovado; laboratório e produção permanecem separados.  
**Laboratório:** `caiolunardi/Lunaris_Licita_Public` (público).  
**Fonte oficial:** `caiolunardi/Lunaris_Licita` (privado; contexto, continuidade e origem Cloudflare).  
**Deploy:** exclusivamente Cloudflare Workers Builds ligado ao repositório privado, branch `main`.

## Responsabilidades

- Público: laboratório de desenvolvimento, CI, testes automatizados, revisão de código e evidências técnicas.
- Privado: fonte de verdade, contexto, decisões, rodadas, handoffs, auditorias, documentação operacional e histórico.
- Toda continuidade é gravada no privado. O público não recebe o contexto interno.
- Nunca versionar credenciais, IDs reais de recursos privados, dados pessoais/financeiros, documentos ou exports reais no laboratório.
- Worker público isolado: `lunaris-licita-lab`; Worker de produção: `lunaris-licita`. O CI público executa `tools/check-lab-safety.mjs`.

## Fluxo de desenvolvimento

1. Registrar o SHA privado que serviu de base para sincronizar o laboratório.
2. Criar branch de trabalho no repositório público; não desenvolver diretamente em `main`.
3. Implementar UI, Worker/API, domínio, contratos, migrations e testes pertinentes em conjunto.
4. Usar somente fixtures sintéticas, Workerd/Miniflare e D1/R2 locais. Não conectar serviços reais.
5. Executar CI pública integral: secret scan do histórico, testes Node/Workerd, SQLite/migrations, UI/Chromium, build e dry-runs Wrangler.
6. Revisar o diff, dependências, imports, migrations, flags, bindings, rotas, Wrangler e ausência de segredos/dados reais.
7. Candidata à promoção somente quando a CI estiver verde no SHA exato. Falhas, skips e limitações devem ser explícitos.

## Promoção seletiva para o privado

A promoção transfere arquivos selecionados; nunca espelha a árvore pública sobre a privada.

1. Registrar SHA base privado e SHA aprovado público.
2. Comparar árvores e diffs; classificar código, testes, migrations, dependências, configuração e documentação.
3. Transferir apenas os arquivos necessários. Não copiar `contexto/`, `STATUS.md`, `AGENTS.md`, `context.config.json`, auditorias/runbooks privados, histórico, secrets, configs Wrangler do laboratório ou workflows públicos.
4. Preservar nomes e ordem de migrations; verificar caráter aditivo e registrar que promoção não autoriza aplicação remota.
5. Preservar o `wrangler.jsonc` privado. Nunca substituir a configuração de produção pela configuração do laboratório.
6. Conferir package manifests/lockfiles, scripts, imports, caminhos, assets e compatibilidade de runtime. Promover dependências/arquivos gerados somente com justificativa.
7. Criar branch de promoção no privado e PR para `main`. A descrição deve registrar SHA público, SHA base privado, lista de arquivos, diffs, CI, migrations, riscos e evidências.
8. Revisar a PR privada e confirmar ausência de mudanças não autorizadas em bindings, rotas, secrets, Access, D1/R2 ou flags de produção.
9. Integrar somente após aprovação humana. Merge não significa autorização para deploy, migrations remotas ou ativação de serviços reais.
10. Registrar SHA privado resultante e atualizar contexto, rodada, CONTINUIDADE e STATUS no privado.

## GitHub Actions e Cloudflare

- CI pública automática em push/PR: local padrão de testes e validações.
- Workflows GitHub Actions privados em `workflow_dispatch` somente, evitando execução duplicada durante promoções.
- Quando uma auditoria exigir CI privada, disparar manualmente apenas o workflow necessário, no SHA exato, e registrar o resultado.
- Cloudflare Workers Builds é independente de GitHub Actions; continua ligado ao privado/`main`.
- Nenhum deploy automático a partir do laboratório; nenhuma credencial Cloudflare no repositório público.

## Checklist por promoção

- [ ] CI pública integral verde no SHA candidato.
- [ ] Secret scan verde no histórico alcançável.
- [ ] Diff e lista de arquivos revisados.
- [ ] Nenhuma credencial, dado real ou contexto privado no conjunto.
- [ ] Wrangler privado preservado; configuração lab não promovida.
- [ ] Migrations revisadas, ordenadas e não executadas remotamente.
- [ ] Regressões dos módulos e contratos afetados aprovadas.
- [ ] PR privada revisada e aprovada.
- [ ] Continuidade atualizada no privado.

## Segurança, falha e rollback

- Nunca force-push para substituir a história privada.
- Nunca fazer merge automático apenas porque CI está verde.
- Nunca copiar o snapshot público inteiro sobre o privado.
- Nunca executar `wrangler deploy`, `wrangler d1 migrations apply --remote`, operações R2 reais ou importação histórica como parte implícita da promoção.
- Se falhar, não alterar produção; corrigir no laboratório e preservar evidências.
- Em divergência, o privado é autoridade para contexto, decisões e configuração operacional. Código candidato só entra após reconciliação explícita.

## Registro de cada rodada

Registrar no contexto privado: identificador/escopo, SHA privado base, SHA público candidato, links de CI, arquivos transferidos/diffs, migrations/impacto, revisão de segurança, PR/SHA privado integrado, estado real do deploy e pendências.

**Regra central:** código nasce e é validado no público; contexto, continuidade, decisões, histórico e auditorias são sempre gravados no privado.
