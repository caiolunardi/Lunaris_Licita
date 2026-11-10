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
