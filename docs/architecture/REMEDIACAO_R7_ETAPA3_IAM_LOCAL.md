# R7 — Etapa 3/6: IAM, revogação e autorização granular no runtime LOCAL

**Data/corte:** 07/11/2026, America/Sao_Paulo. **Rodada:** `LICITA-ROD-20261107-020`. **PR:** [#19](https://github.com/caiolunardi/Lunaris_Licita/pull/19), draft, empilhada sobre R6 (#18), sem merge. **Evidência de CI técnica:** [execução 42412122405](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/42412122405), **SUCCESS** no commit de implementação `e2bbea9e7303e3f9a2fe1881691224f9e1ad5257`; toda alteração documental posterior exige CI própria.

## Veredito delimitado

**`R7_E3_IAM_LOCAL_CONCLUIDA_COM_RESSALVAS_EXTERNAS`**: fluxo privado `createR7Handler` foi endurecido e testado em Workerd/Miniflare + D1/R2 **locais**, com JWT de teste RS256 e sessão identificada pelo hash SHA-256. **Não** há aceite E2E de Cloudflare Access real ou de provedores externos. **R7 global aberta**; próximo escopo **E4/6 (Drive real, backup/restauração em infraestrutura distinta, política de transferência/retencão e streaming)**.

**Gate de release permanece `READY_PARA_D1_REMOTO=NO`.** Nenhuma migration foi aplicada em D1 HML/PROD, nem houve merge, deploy, binding remoto, alteração no Worker público, R2/Drive/Sheets/Apps Script real ou migração histórica. `web/src/index.js` segue **bootstrap**, sem importar `web/src/r7/http.mjs`.

## Entregas com provas locais

1. **IAM e sessão:** JWT requer algoritmo RS256, assinatura verificada contra JWKS, emissor, público, `sub`, `iat`, `exp`; a API também verifica empresa ativa e a existência de vínculo ativo no D1 a cada requisição. O SHA-256 do JWT (nunca o token bruto) identifica a sessão em `r7_sessoes_revogadas`. `POST .../access/logout` revoga a sessão usada. Teste com o *mesmo* JWT retorna 401; token distinto permanece autorizado se o vínculo permitir. O IdP Cloudflare real **não foi acessado**.
2. **Revogação por empresa:** `usuarios_empresas.versao` permite CAS de `POST .../access/revoke-member` por ADMIN, motivo obrigatório, proibição de autorrevogação, journal e `eventos_auditoria` no mesmo `D1.batch`. Corrida de duas revogações com versão idêntica termina em **uma** operação efetiva; a concorrente recebe 409 sem novo evento. Uma requisição seguinte com JWT ainda não expirado de membro revogado recebe 403.
3. **Permissões por entidade:** `r7_acl_bloqueios` é ACL **negativa** (READ/WRITE/ALL), por empresa, pessoa, tipo e ID, com trilha imutável; não cria concessões positivas. Exclusões, mudanças e inserções fora do ADMIN autorizado falham. A autorização do backend verifica escopo empresa/papel e o registro alvo; o router verifica ACL antes de executar comandos, inclusive IDs de itens internos `items[].parentItemId` e retificações, e impede leitura de título restrito na listagem. Prévia mensal sem cobertura de todos os títulos/recorrências fica bloqueada, não retorna totais parciais disfarçados de completos.
4. **Documentos:** o download verifica não só o documento mas também cada vínculo ativo ao dono e a **versão** (atual/histórica); ACL negativa do processo ou da versão impede leitura de bytes R2 mesmo conhecendo o ID ou caminho. Testes Workerd com objeto real em R2 **local** exercitam 403/404 e acesso ADMIN.
5. **Atomicidade e auditoria:** operações sensíveis geram `operacoes` + `eventos_auditoria`; correção após teste adversarial eliminou evento órfão quando o CAS de revogação falha. Os testes comprovaram que contar eventos de auditoria não basta: é preciso associá-los ao efeito da transação.
6. **DDL aditiva `0012_ddl_v1r_r7_etapa3_iam.sql`:** adiciona `versao` a `usuarios_empresas`, duas tabelas STRICT, dois índices e cinco triggers de imutabilidade/autorização. Aplicação sequência `0001`–`0012` somente em SQLite/Workerd/Wrangler locais. Total acumulado previsto/validado: **48 tabelas, 57 índices explícitos, 249 triggers, 4 views**. Estruturas históricas preservadas.

**Testes:** 113 Node, 123 HTTP Workerd (115 anteriores + 8 adversariais E3), 342 SQLite anteriores + 5 novos casos SQLite IAM; `npm run check`, verificador de contexto e aplicação completa no Wrangler D1 `--local` aprovados em [42412122405](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/42412122405). A CI confirma execução local, não segurança de produção. O HEAD documental posterior requer run verde específico.

## Riscos que E3 não homologa

- **Cloudflare Access vivo:** revogação de token é controle do Worker/D1 e não prova encerramento da sessão do IdP; validar chaves/issuer/audience, expiração, rotação, bypass de hostname, múltiplas sessões e integração real em E5.
- **Concorrência além dos cenários sintéticos:** as rotas têm guardas IAM antes dos serviços, mas revogação concorrendo com **transação financeira já iniciada**, serviços invocados fora do router, e outros fluxos assíncronos exigem revisão independente de TOCTOU antes do deploy. ACL negativa não é gestão completa de permissões positivas/reconcessão.
- **Drive/backup e arquivos grandes:** upload HTTP é JSON curto na E2; streaming, Drive real, backup externo, recuperação órfã, autorização operacional de transferência e política de exclusão R2 pertencem à **E4**. Não habilitar expurgo.
- **Workers Builds/runtime remoto:** ainda há check separado de Workers Builds com falhas anteriormente observadas; diagnóstico e CI de deploy pertencem à **E5**. `R7_RUNTIME_ENABLED=test_local_only` nunca deve ser tratado como flag de produção.
- **Reauditoria externa:** todas as PRs empilhadas R1–R7 e E3 devem passar por revisor independente (E6). Nenhum dos 58 contratos E2 recebeu `APROVADO_E2E`.
- **Migração real final:** manter 100% dos registros/anexos legados e reconciliação, somente após app completo/homologado, autorização humana e plano de corte.

## Handoff

Não refazer E1, E2 ou E3 local do zero. Continuar na **PR #19**, mesma rodada 020, com **E4/6**; manter `main`, Worker publicado e D1 HML/PROD intactos. Contexto: [STATUS](../../STATUS.md), [CONTINUIDADE](../../contexto/CONTINUIDADE.md), [matriz E2](MATRIZ_R7_58_CONTRATOS.md), [rodada 020](../../contexto/rodadas/LICITA-ROD-20261107-020-r7-fundacao-worker-parcial.md).
