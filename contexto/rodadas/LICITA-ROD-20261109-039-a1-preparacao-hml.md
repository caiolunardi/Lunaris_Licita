# LICITA-ROD-20261109-039 — preparação operacional A1 HML

- **Sistema:** `licita`
- **Protocolo:** `context/v1`
- **ID:** `LICITA-ROD-20261109-039`
- **Estado da rodada:** `PREPARADA`
- **Corte:** 2026-11-09, America/Sao_Paulo.
- **Âncora:** Licita-Round: LICITA-ROD-20261109-039.
- **Branch:** `prep/a1-hml-20261109`; base A0 privada `a0-consolidacao-20261109`.
- **PR:** [#38](https://github.com/caiolunardi/Lunaris_Licita/pull/38), draft documental empilhada sobre PR #37.
- **Dependência:** rodada `LICITA-ROD-20261109-038` ENCERRADA no escopo, sem merge.
- **Escopo:** documentação e preparação de homologação F1/F2, sem deploy HML/produção.

## Mandato e resultado

O responsável autorizou expressamente “registre o aceite de a0 e prepare A1”. A1 foi **preparada documentalmente**, não executada remotamente. O candidato A1 está no código consolidado da PR #37 e a suíte sintética no laboratório público foi registrada com 507/507 PASS. Não extrapolar para E5/E6 ou HML real.

O plano [plano A1 HML](../../docs/operations/R7_E5_A1_PREPARACAO_HML_20261109.md) detalha gates G0–G6, invariantes de segurança, evidências, matriz HTTP positiva/negativa, plano de rollback 503, pré-requisitos Cloudflare Access/D1 e necessidade de autorização operacional distinta. O [handoff](../HANDOFF_A1_HML_PREPARACAO_20261109.md) mantém a continuidade no privado.

## Evidências e pendências

- **A0:** PR #37 (draft) consolidou #33–#36; verificador local do operador reportou 36 rodadas/44 arquivos/0 erros antes dos commits documentais; revisão do diff registrada na rodada 038.
- **CI pública:** PR #12, SHA `08c675b7fd1396e7517f472ee03b3b9d1df6a690`, runs 42694285035 e 42694295239, SUCCESS 507/507.
- **HML remoto:** DNS e Access All traffic não verificados nesta rodada; bindings D1 HML, issuer/audience, snapshot, duas empresas sintéticas, testes 200/401/403/409/503 e rollback 503 ainda pendentes.
- **Proibido:** publicar com `wrangler.hml.jsonc` placeholder ou manifests de testes, merge automático na main, rodar Actions privados bloqueados, migration remota, dados legados, anexos reais, Drive/backup real, Gemini/e-mails.
- **Próximo gate:** confirmar pré-requisitos externos G0–G5, solicitar autorização separada G6 para homologação HML real. Sem G6, estado permanece `PREPARADA`.

## Estado de saída

`A1_PREPARACAO=CONCLUIDA_DOCUMENTALMENTE`; `A1_HML_REMOTE=NAO_EXECUTADA`; `E5_FUNCIONAL=ABERTA`; `E6_INDEPENDENTE=ABERTA`; `PRODUCAO=VISUAL_ONLY`. Nenhuma PR desta rodada deve ser interpretada como autorização de deploy. 
## Evidência visual G1/G2/G4 — capturas do painel Cloudflare fornecidas pelo responsável (09/11/2026)

- **G1 — configuração vista, teste negativo pendente:** Worker separado `lunaris-licita-hml`, hostname customizado `licita-hml.lunaris.dev.br` presente, Access do Worker marcado `All traffic`, política `Administradores HML` em `Allow`, hostname policy da mesma família e indicação explícita de proteção Access na URL alternativa `workers.dev`. Previews `workers.dev` aparecem desligados; URL `workers.dev` de produção continua habilitada. Domínio customizado aparece como `Production and Preview`, com indicação de wildcard; conferir destinos efetivos. Capturas não comprovam recusa real de sessão não autorizada, nem prioridades de regras, nem ausência de bypass. **G1=PARCIAL.**
- **G2 — bindings visíveis, destino não atestado:** Settings mostra bindings `DB` (D1) e `R2` (bucket), mas valores estão truncados na impressão; não há comprovação ainda de nomes/IDs exclusivos de homologação, esquema 0013 ou snapshot. **G2=PENDENTE.**
- **G3 — dados da aplicação visíveis, não validados:** Access mostra campo AUD tag e link JWKS, sem comprovação de `ACCESS_TEAM_DOMAIN`/`ACCESS_AUD` corretos no Worker ou JWT real. Não registrar valores em Git/chat. **G3=PENDENTE.**
- **G4 — variáveis ausentes:** seção `Runtime variables and secrets` aparece vazia no PDF, sem `APP_ORIGIN`, `A1_HML_ORIGIN`, `A1_HML_STAGE`, `A1_HML_ENABLED` ou `ACCESS_*` configuradas. Não ativar candidato antes dos gates. **G4=PENDENTE.**
- **Outros:** impressão mostra sem integração Git do Worker HML, sem cron e sem consumidores de queue; isso não prova configurações invisíveis ou ausência de triggers fora do painel exibido.
- **Fonte de evidência:** screenshots e PDF fornecidos no chat; apenas observações sanitizadas registradas aqui. Não foram versionados prints, e-mails, AUD tag, JWT, JWKS URL completa, resource IDs ou dados pessoais. Nenhuma alteração foi feita na Cloudflare.
- **Próximo passo supervisionado, somente leitura:** abrir janela anônima/sessão não autenticada e testar URLs HML customizada e `workers.dev`, confirmando que Access solicita login/bloqueia antes de responder 503/200 do Worker; repetir com identidade não incluída na allow-list e conferir eventuais URLs preview/wildcard. Nenhuma alteração de Worker neste teste.

## Recuperação de evidências históricas HML — 09/11/2026 (sem novos testes)

Após orientação do responsável de que os testes de acesso já haviam sido executados, foram conferidos os registros históricos da rodada 020 e os runbooks de E5. **Não refazer testes remotos previamente aceitos por falta de leitura de contexto.**

- **G1: evidências prévias reaproveitadas.** Policy tester do Access `licita-hml`: uma identidade Allow e outra Block. Navegação real no Worker `workers.dev`: identidade autorizada recebeu `Hello World!`, identidade não autorizada recebeu `That account does not have access`; janela anônima redirecionou ao login Google; Worker Access `All traffic` / `Administradores HML` foi confirmado em captura posterior aos bindings. Domínio customizado HML associado e exigência de login confirmados posteriormente. O responsável atesta que os acessos foram testados antes. G1 = **ACEITO COM EVIDÊNCIAS HISTÓRICAS**, sem afirmar novo teste integral de todas as variantes de domínio em 09/11.
- **G2: banco/armazenamento previamente homologados no escopo básico.** D1 remoto `lunaris-licita-hml`: execução supervisionada e validação de migrations 0001–0013, `49 tabelas`, `FK OK`, `quick_check OK`, canário remoto read-only `schema=0013`, `business_data=empty`, rollback da rota temporária com HTTP 503. Binding HML `DB -> lunaris-licita-hml` registrado em Settings. R2 HML `R2 -> lunaris-licita-hml-anexos` privado; canário remoto sintético `put/get/SHA/delete` confirmou `bytes_verified=true`, `sha256_verified=true`, `cleanup=confirmed`; rollback 503 comprovado. **Não reaplicar migrations nem repetir canário R2.** G2 = **EVIDÊNCIA HISTÓRICA VÁLIDA PARA PRÉ-REQUISITO**, com snapshot/restore operacional ainda exigido antes das primeiras gravações de bootstrap.
- **G3/G4: próximos gates.** Settings mais recente indica variáveis de execução ausentes. Precisamos configurar no Worker **HML apenas**: `ACCESS_TEAM_DOMAIN`, `ACCESS_AUD`, `APP_ORIGIN`, `A1_HML_ORIGIN`, `A1_HML_STAGE`, `A1_HML_ENABLED`. Os valores Access devem ser obtidos na aplicação HML em painel privado, sem transcrevê-los ao Git/chat. Nenhum código candidato A1 foi publicado nesta atualização.
- **Risco residual:** evidências históricas documentam o estado de 08/11 e screenshots atuais confirmam Access/host/bindings presentes, porém não são uma auditoria independente da configuração Cloudflare atual. Homologação IAM real F1/F2, bootstrap fictício, rollback transacional e E5/E6 permanecem abertos.

## Captura posterior — seis runtime variables cadastradas no Worker HML (09/11/2026)

O responsável enviou imagem de `Workers & Pages > lunaris-licita-hml > Settings > Runtime variables and secrets > Production` exibindo seis variáveis: `A1_HML_ENABLED=f1_f2_only`, `A1_HML_ORIGIN=https://licita-hml.lunaris.dev.br`, `A1_HML_STAGE=a1_hml_synthetic_only`, `APP_ORIGIN=https://licita-hml.lunaris.dev.br`, `ACCESS_TEAM_DOMAIN` com formato HTTPS `*.cloudflareaccess.com` e `ACCESS_AUD` preenchido. **Não registrar valores AUD completos, tokens nem JWT no Git.**

**G4=CONFIGURADO_POR_CAPTURA (não homologado em runtime).** O valor `ACCESS_AUD` aparenta ter sido copiado do cartão Application values do Worker; existe também app Access específica de hostname `licita-hml`. Cloudflare documenta prioridade da policy mais específica no hostname, e o JWT exige audience correspondente à aplicação emissora. Antes de declarar G3 PASS, confirmar o audience do JWT efetivamente emitido para o domínio HML por mecanismo que não exponha JWT/PII, ou fazer prova funcional pós-deploy observando apenas status autenticado/negado. **G3=AGUARDA_VALIDACAO_AUDIENCE**; não inferir aud correto pelo preenchimento da variável.

A captura mostra alerta do dashboard sugerindo sincronizar alterações no `wrangler.jsonc`; **não copiar esse bloco para os Wranglers versionados** (produção, HML placeholder e laboratório preservados). Uma publicação futura exclusivamente HML por manifesto local não versionado deve preservar as seis variáveis, os bindings segregados e o rollback 503. Nenhum deploy ou alteração D1/R2 foi executado pelo agente.

## Tentativa de export pré-bootstrap D1 HML — falha OAuth/API 10000 (10/11/2026 UTC)

Operador executou `npx wrangler d1 export lunaris-licita-hml --remote --output=.wrangler/a1-prebootstrap.sql` no Windows PowerShell 5.1 e Wrangler 4.135.0. A API Cloudflare respondeu `Authentication error [code: 10000]` antes de retornar download/conclusão; **backup novo A1 não comprovado, nenhuma mutação de dados de negócio foi demonstrada e A1 não pode ativar a escrita ainda**. `whoami` mostrou login OAuth, privilégio Super Administrator e escopo `d1 (write)`, o que não comprova autorização da chamada export. O mesmo código 10000 já ocorreu historicamente na migration 0003 e foi resolvido depois de renovar acesso/estado, sem repetição automática do SQL. Consultar [Cloudflare D1 Debug](https://developers.cloudflare.com/d1/observability/debug-d1/): 10000 é erro de autenticação/escopo; export D1 requer D1 Write porque bloqueia consultas temporariamente, não classificar como operação estritamente read-only.

**Próxima ação segura:** executar `npx wrangler login` para renovar a sessão OAuth; então `npx wrangler d1 info lunaris-licita-hml` para diagnóstico somente leitura. Se não renovar e indicar sessão já existente, fazer logout/login explícitos somente após confirmação. Só tentar export novamente após autenticação D1 válida. Não alterar Workers, migrations, bindings, dados, secrets ou production. Não versionar credenciais/logs de autenticação nem export.

## Recuperação do Wrangler OAuth; consulta D1 HML bem-sucedida — 10/11/2026 UTC

O operador executou `npx wrangler login` (sucesso), `npx wrangler d1 info lunaris-licita-hml` (sucesso), depois `npx wrangler logout` e novo `npx wrangler login` (sucesso), seguido de segunda consulta `d1 info` (sucesso) com Wrangler 4.135.0 no Windows PowerShell. Metadados confirmados duas vezes: banco HML esperado, 49 tabelas, tamanho ~1,27 MB, consultas/leitura/gravação nas últimas 24h exibidas como zero. **Isso comprova autenticação para o endpoint de info, não comprova que a operação export passará nem valida novo backup.**

Próximo passo seguro: repetir uma única vez `npx wrangler d1 export lunaris-licita-hml --remote --output=.wrangler/a1-prebootstrap.sql` no mesmo ambiente após renovar OAuth. Cloudflare informa que export pode interromper temporariamente a disponibilidade de consultas. Ao concluir, verificar arquivo local não vazio e SHA256 sem publicar SQL/URLs assinadas. Se o erro 10000 persistir, não insistir nem partir para bootstrap; investigar autorização específica do export/versão Wrangler. Nenhuma migration, deploy ou D1 mutável foi executado por esta atualização.

## Backup D1 pré-bootstrap obtido após renovação OAuth (09/11/2026 local; 10/11 UTC)

O responsável executou uma nova exportação supervisionada com Wrangler 4.135.0 após `login`/`logout`/`login` e duas consultas `d1 info` bem-sucedidas. Comando: `npx wrangler d1 export lunaris-licita-hml --remote --output=.wrangler/a1-prebootstrap.sql`. Resultado literal: `Downloaded to .wrangler/a1-prebootstrap.sql successfully!`. Banco remoto verificado como `lunaris-licita-hml`, 49 tabelas, ~1,27 MB em `d1 info`.

**Evidência do arquivo LOCAL, não do conteúdo restaurado:** `Get-Item` reportou **206233 bytes**; `Get-FileHash -Algorithm SHA256` reportou `74E8A2A74490EA1541B2D93CCCD8E10CBA8B5355036595407FB19FC0E3182B4C`. Export **OBTIDO**, erro 10000 superado nessa operação. Ainda não foi feita restauração independente, verificação de integridade do dump nem cópia protegida fora do mesmo disco. O dump e seu URL temporário assinado não foram copiados para Git e não devem ser compartilhados.

**Próxima prova offline, sem D1 remoto:** restaurar SQL em banco SQLite descartável/em memória e verificar contagem de 49 tabelas de aplicação (conforme critério de schema), `PRAGMA quick_check` = `ok` e `PRAGMA foreign_key_check` sem linhas; em caso de falha, investigar compatibilidade SQLite sem alterar o dump original. Conferir e guardar segunda cópia protegida antes de qualquer bootstrap sintético HML. Além disso, validar audiência JWT do hostname HML, plano de manifesto/rollback e autorização separada para deploy. **A1 HML REMOTA NÃO HOMOLOGADA**; sem mudanças em produção/migrations ou dados reais nesta atualização.

## A1 — restauração local em memória do backup D1 aprovada (09/11/2026 local)

**Evidência recebida do PowerShell Windows 5.1:** o primeiro ensaio via Python não iniciou porque `python` não está instalado/disponível. O operador então executou `node --experimental-sqlite -` com `DatabaseSync(':memory:')`, lendo o dump local `.wrangler/a1-prebootstrap.sql`, validando SHA256, aplicando o SQL em memória e executando as verificações. A saída literal foi:

```text
SHA256_OK: true
TABELAS: 49
QUICK_CHECK: ok
FK_ERRORS: 0
BACKUP_LOCAL_VALIDADO
```

**Veredito rigoroso:** `A1_D1_EXPORT=PASS`; `A1_D1_HASH=PASS`; `A1_D1_LOCAL_RESTORE_EM_MEMORIA=PASS` (49 tabelas de aplicação, integridade SQLite, nenhum órfão FK). Este ensaio verifica que o dump restaura com sucesso no SQLite Node local e preserva seu esquema; **não prova restore remoto do Cloudflare D1, fidelidade operacional de todos os serviços, nem segunda cópia fisicamente independente**. Nenhum banco real, migration ou Worker remoto foi modificado pelo teste. Não pedir instalação do Python, nem repetir o teste sem mudança do artefato.

**Próximo gate operacional:** armazenar uma cópia protegida e restrita do dump validado fora do mesmo disco (não publicar em Git, Drive de acesso amplo ou chat). Depois concluir a revisão do manifesto exclusivo do HML e a compatibilidade AUD/issuer; solicitar autorização específica para o deploy controlado de `a1-candidate.mjs` e preparar bootstrap somente sintético. A1 remoto, E5 e E6 continuam abertos.
