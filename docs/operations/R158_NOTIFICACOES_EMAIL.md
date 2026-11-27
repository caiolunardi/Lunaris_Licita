# R158 — Notificações operacionais por e-mail (contrato, motor, interface, provedor e homologação)

Rodada: [rodada R158](../../contexto/rodadas/LICITA-ROD-20261126-158-notificacoes-orbita-extension.md).
Branch: `feat/r158-notifications-extension-recovery` (base `main` `756de3b`). Produção **não alterada**:
sem deploy, sem cron, sem flags de e-mail, sem envio real, sem DNS, sem migrations remotas.

## 1. Contrato funcional recuperado (Gate A)

Fontes lidas: `historico/apps-script-v0.7.0/appsscript/Notificacoes.gs`, `InterfaceNotificacoes.html`,
`NotificacoesUI.html`, `Recorrencias.gs`, `docs/NOTIFICACOES_BOLETOS_0_6_0.md`, `0_6_1.md`,
`CONTAS_RECORRENTES_0_7_0.md`. Implementação anterior: `web/ui/worker/f9-email-scheduler.mjs`,
`f9-email-sender.mjs`, `f9-tools.mjs`, `NotificationsTool.tsx`, `src/r7/notification-outbox.mjs`,
`src/r7/notifications.mjs`, migrations 0001/0002/0003 (`v_titulos_situacao`, `notificacoes_*`).

### 1.1 Achados preliminares do supervisor — confirmação no código

| Regra | Apps Script 0.7.0 | Lunaris Licita antes da R158 (código) | Achado |
|---|---|---|---|
| Vencidos | Todos os abertos com vencimento < hoje | `upcoming()` filtrava `vencimento BETWEEN hoje AND hoje+N` | **Confirmado** |
| Vencem hoje | Todos | Mesma lista única com `LIMIT` = quantidade | **Confirmado** |
| Próximos | Próximos N, sem limite de data | Horizonte `alertas_dias_antecedencia` (padrão 7, máx. 60 dias) | **Confirmado** |
| Nenhum aberto | Envia "Não há boletos em aberto cadastrados no sistema." | `if(!rows?.length)continue` — nada enviado | **Confirmado** |
| Beneficiário | Nome, tipo/categoria, descrição | Texto só com data e valor | **Confirmado** |
| Recorrências | `sincronizarRecorrencias_` antes do resumo | Nenhuma integração | **Confirmado** |
| Registros legados | Usados normalmente (Pago/Cancelado) | Legado tem `conferencia=PENDENTE` → a view devolve `PENDENTE_CONFERENCIA`, nunca `ABERTO`; o agendador consultava só `ABERTO` | **Confirmado com nuance:** não bloqueava, **omitia em silêncio** todo título migrado (pior que bloquear) |

### 1.2 Divergências adicionais encontradas

| # | Divergência | Impacto |
|---|---|---|
| D8 | Janela de 5 min (Apps Script: 30 min) e `dueSlot` devolvia `null` quando 2 horários caíam na janela | Atraso do cron ≥5 min perdia o horário; horários próximos não enviavam nenhum |
| D9 | Sem vigência: salvar às 08:02 com horário 08:00 podia enviar imediatamente | Contraria "salvar não envia" |
| D10 | Só texto simples, assunto sem data/horário/empresa | Modelo pobre |
| D11 | Mais de 50 títulos no horizonte ou qualquer não `VALIDADO` → nenhum e-mail e nenhum registro | Falha silenciosa (sem diagnóstico) |
| D12 | Prévia ignorava valores não salvos e respondia 409 sem diagnóstico | Gate C |
| D13 | Falhas do provedor: tudo virava `INCERTO`, inclusive rejeições explícitas antes do aceite | Bloqueio desnecessário de horários |
| D14 | Pagamento parcial: o domínio de contas a pagar não tem baixa parcial nativa (uma `QUITACAO` ativa = quitado, qualquer valor). Só o legado guarda `valor_pago_legado_cent` com `Pago=NAO` | Ver 2.3 |
| D15 | A tela de títulos `state=active` (F3) também filtra `situacao='ABERTO'` e o pagamento nativo (`recordPayment`) exige `NATIVO` ou `VALIDADO` | **Fora do escopo R158**; registrado como pendência (legado aberto não aparece na lista "ativos" nem pode ser baixado pela tela) |

### 1.3 Matriz de equivalência funcional (Apps Script → R158)

| Regra | Apps Script | R158 | Estado |
|---|---|---|---|
| Três grupos numa mensagem por destinatário/horário | Sim | Sim (`buildSummary`, `renderSummaryEmail`) | Equivalente |
| Vencidos e hoje sem limite | Sim | Sim | Equivalente |
| Próximos N (1–50, padrão 5) sem limite de data | Sim | Sim; ordenação antes do recorte | Equivalente |
| Ordenação vencimento → beneficiário (pt-BR) → ID | Sim | Sim | Equivalente |
| IDs distintos nunca deduplicados | Sim | Sim | Equivalente |
| Pagos/cancelados fora; anexo não quita | Sim | Sim (baixa ativa / `pago_legado_status`) | Equivalente |
| Subtotais e total só dos exibidos; "Mostrando X de Y" | Sim | Sim + aviso explícito no total | Equivalente |
| Resumo vazio informativo na mesma frequência | Sim | Sim | Equivalente |
| Inconsistência bloqueia (nunca total inventado) | Sim (`BLOQUEADO_DADOS`) | Sim, com diagnóstico por código na prévia e no diário | Equivalente |
| Operação financeira em conferência bloqueia | Sim | Sim (operações `NATIVO` financeiras em `REGISTRADA/EM_ANDAMENTO/PENDENTE`) | Equivalente |
| Recorrências consideradas antes do resumo | Gera títulos | **Projeção sem escrita** (ver 2.4) | Equivalência funcional documentada |
| Limite de tamanho → bloqueio explícito | 180.000 bytes | 180.000 bytes (HTML+texto) | Equivalente |
| Escape HTML de dados do banco | Sim | Sim (+ política de HTML no adaptador) | Equivalente |
| Link do boleto no e-mail | Sim (Drive) | **Não** — proibido pelo mandato (URLs privadas); link só para a plataforma | Divergência intencional |
| Janela de atraso | 30 min | 20 min (cron a cada 5 min: até 4 tentativas) | Divergência intencional (documentada) |
| Reserva antes do envio; INCERTO nunca reenviado | Sim | Sim (RESERVADO → INCERTO → ENVIADO) | Equivalente |
| SEM_COTA/BLOQUEADO_DADOS retentados na janela | Sim | Sim (reserva reaproveitada por UPDATE condicional) | Equivalente |
| Rejeição explícita do provedor | — | `FALHA` (nada aceito; sem reenvio) | Novo |
| Vigência impede horário anterior ao salvamento | Sim (`vigenteDesde`) | Sim (`notificacoes_preferencias.vigente_desde`) | Equivalente |
| Destinatários: e-mail individual, nenhum exposto aos outros | Sim | Sim; diário guarda só hash do destinatário | Equivalente |

`R158_NOTIFICATION_CONTRACT_RECOVERED_PASS`.

## 2. Motor (Gate B) — `web/ui/worker/f9-notification-engine.mjs`

Somente leitura do D1. Usado igualmente pela prévia e pelo agendador. Não cria segundo motor
financeiro: lê `titulos_pagar`, `titulo_baixas` (mesma regra de "baixa ativa" da view
`v_titulos_situacao` e de `payments.mjs`), `recorrencias`, `recorrencia_revisoes` e reutiliza
`dueDateForCompetence` do domínio.

### 2.1 Classificação de cada título (`classifyTitle`)

| Situação | Resultado |
|---|---|
| `cancelado=1` | Fora |
| `conferencia=INCONSISTENTE` | **Bloqueia** `titulo_inconsistente` |
| Baixa `QUITACAO` ativa `NATIVO` | Fora (pago) |
| Só baixa `QUITACAO` ativa `LEGADO` e `pago_legado_status=SIM` | Fora (pago no legado) |
| Só baixa legada e status ≠ `SIM` | **Bloqueia** `quitacao_legada_divergente` |
| `LEGADO`, sem baixa, `pago_legado_status=SIM` | Fora (aviso `pagos_legado_sem_baixa`) |
| `LEGADO`, status `DESCONHECIDO`/nulo | **Bloqueia** `situacao_legada_desconhecida` |
| `LEGADO`, `pago_legado_status=NAO`, sem baixa | **Entra**, marcado "migrado do sistema anterior" |
| `NATIVO` sem `VALIDADO` | **Bloqueia** `titulo_nativo_nao_conferido` |
| Valor/vencimento inválidos | **Bloqueia** `valor_ou_vencimento_invalido` |

### 2.2 Política de elegibilidade dos registros legados (fundamentação)

A migração F11 (R155/R156) preservou `Pago`, `Cancelado`, `Valor` e `Vencimento` do legado com
auditoria financeira de divergência zero; o Apps Script usava exatamente esses campos para o
resumo. Portanto, `LEGADO` + `pago_legado_status='NAO'` sem baixa ativa é **obrigação em aberto
declarada pelo legado** e participa do resumo. **Nenhum registro é promovido a `VALIDADO`**, nenhuma
proteção histórica é alterada; o e-mail e a prévia sinalizam a origem e trazem a observação
"conferência individual ainda pendente". Estados sem interpretação inequívoca bloqueiam com
diagnóstico. Ação de regularização: conferir no financeiro o título indicado (pendência D15).

### 2.3 Pagamentos parciais

Contas a pagar nativas não têm baixa parcial (uma `QUITACAO` ativa quita o título; valor pago menor
que o nominal é quitação com desconto — regra existente de `payments.mjs`, não alterada). O único
pagamento parcial representável é o **legado** (`Pago=NAO` com `valor_pago_legado_cent>0`): o resumo
mostra o **saldo** (`nominal − pago`) e o nominal; pago ≥ nominal com `Pago=NAO` bloqueia
(`pagamento_legado_ambiguo`). Centavos inteiros; soma em `BigInt` com bloqueio acima de
`Number.MAX_SAFE_INTEGER`.

### 2.4 Recorrências (projeção sem escrita)

O domínio atual materializa competências por comando explícito (`materializeRecurrence`, só mês
atual/futuro). A R158 **não materializa** (autorização prevista para a R159). Para que a operadora
não precise abrir a plataforma, o motor **projeta** as competências ainda não geradas das regras
`ATIVA` (`NATIVO` ou `VALIDADO`):

- a partir do mês seguinte a `ultima_competencia` (ou do `primeiro_vencimento`);
- mesmo calendário (`dueDateForCompetence`, dias 29–31 no último dia do mês);
- valor por competência respeitando revisões `VALOR` (`valor_antes_cent` antes de `vigente_a_partir`);
- encerramento `ENCERRAR.fim_depois` inclusivo;
- nunca duplica competência já existente (em qualquer estado);
- no máximo N futuras por regra (garante exatidão dos "próximos N") e 24 vencidas por regra (acima: bloqueio);
- itens marcados "prevista pela regra mensal (ainda não gerada)" e ID determinístico `prevista:<regra>:<AAAA-MM>`.

Regras `LEGADO_PENDENTE` não são projetadas (não conferidas); os títulos já migrados delas entram
normalmente. Se uma regra legada ainda em curso pode ter competências além das migradas dentro do
recorte de futuros, o resumo traz o aviso `futuros_possivelmente_incompletos` (não se apresenta como completo).

### 2.5 Limites operacionais

Até 20.000 títulos e 500 regras por empresa por leitura; acima: bloqueio explícito
(`limite_operacional_*`). Mensagem > 180.000 bytes: `BLOQUEADO_DADOS` `resumo_excede_tamanho`.
Até 20 empresas e 20 destinatários por execução (contrato F9 existente). CPU: leitura em 5 consultas
agregadas por empresa (Workers Paid, `cpu_ms=60000` versionado).

`R158_NOTIFICATION_ENGINE_PASS`.

## 3. Configurações e interface (Gate C)

- `GET /tools/notifications`: preferências, destinatários, histórico (com código de erro, sem e-mail
  em claro), `operational` com estados distintos: `provedor_nao_configurado`, `agendador_desativado`,
  `configuracao_incompleta`, `pausado_pela_operadora`, `envio_habilitado`; fuso `America/Sao_Paulo`.
- `POST /tools/notifications/preview` (ADMIN, Origin conferida): recebe `days/times/quantityProximos`
  **não salvos**; somente leitura — não envia, não persiste, não materializa, não grava diário
  (teste compara contagens de 5 tabelas antes/depois). Resposta `sent=false`, `sendAuthorized=false`,
  `persisted=false`, resumo, diagnóstico e e-mail renderizado (HTML exibido em `iframe sandbox`).
- `PATCH /tools/notifications/schedule`: até 3 horários (≥5 min entre si), dias, quantidade 1–50;
  grava `vigente_desde` quando a programação muda (salvar idêntico conserva); **nunca envia**; ativar
  continua recusado (503) enquanto provedor/agendador não estiverem habilitados.
- Destinatários: cadastro/desativação auditados (contrato F9 existente). **Nenhum destinatário ou
  preferência do legado foi migrado** (a F11 arquivou `Configuracoes` como `legacy_settings_not_enabled`);
  nada é reativado automaticamente.
- Tela `NotificationsTool.tsx`: estado operacional, formulário, "Ver prévia com estes valores",
  grupos/subtotais/total/recorte, diagnóstico de bloqueio, observações, histórico com significado de
  cada estado; layout responsivo (CSS `f9-preview*`, `f9-email-frame`). Reformulação visual: LUX.

`R158_NOTIFICATION_SETTINGS_PASS`.

## 4. Modelo de e-mail (Gate D) — `web/ui/worker/f9-email-template.mjs`

HTML em tabelas com estilos inline (compatível com clientes comuns, sem JavaScript, sem imagens,
sem pixels, sem anexos) + texto simples. Cabeçalho Lunaris Licita, empresa, data de referência e
horário; vencidos em vermelho discreto, hoje em âmbar, próximos neutros; valores alinhados à direita
com `tabular-nums`; subtotais, total dos exibidos com ressalva, observações, orientação para conferir
antes de pagar, botão para `https://licita.lunaris.dev.br/` (ambiente autenticado) e rodapé
automático. Assunto `[Lunaris Licita] Boletos — DD/MM/AAAA — HH:MM — Empresa`. Escape de `& < > " ' \` =`;
assunto/linhas de texto sem caracteres de controle. O adaptador recusa HTML com
`script/iframe/object/embed/img/form/link/base/meta http-equiv`, `on*=` e `javascript:` em `href/src`.

Exemplos sintéticos (HTML e `.txt`): [r158-exemplos-email](r158-exemplos-email/LEIAME.md) — três grupos,
sem vencidos, vazio, pagamento parcial, futuros além do limite e diagnóstico de bloqueio na prévia.
Conferido visualmente em 375 px.

`R158_EMAIL_TEMPLATE_PASS`.

## 5. Cloudflare Email Service (Gate E)

Documentação oficial consultada em 26/11/2026 (páginas datadas 17–26/11/2026):
[visão geral](https://developers.cloudflare.com/email-service/),
[preços](https://developers.cloudflare.com/email-service/platform/pricing/),
[limites](https://developers.cloudflare.com/email-service/platform/limits/),
[domínios](https://developers.cloudflare.com/email-service/configuration/domains/),
[autenticação](https://developers.cloudflare.com/email-service/concepts/email-authentication/),
[Workers API](https://developers.cloudflare.com/email-service/api/send-emails/workers-api/),
[Cron Triggers](https://developers.cloudflare.com/workers/configuration/cron-triggers/).

| Item | Diagnóstico |
|---|---|
| Serviço | **Email Sending** (beta), distinto de Email Routing. Workers Free: só destinatários verificados; **Workers Paid (plano do projeto): qualquer destinatário** com domínio de envio |
| Conta (leitura `wrangler`, 26/11 22h BRT) | Autenticada; token com `email_sending (write)`; `wrangler email sending list` → **nenhum subdomínio de envio**; `settings lunaris.dev.br` → **não habilitado** |
| DNS público (`lunaris.dev.br`, NS Cloudflare) | Sem MX na raiz, sem SPF, **sem `_dmarc`**, sem `cf-bounce` |
| Franquia | Workers Paid: **3.000 e-mails/mês por conta**, depois **US$ 0,35 / 1.000**; contam os aceitos (inclusive hard bounce); rejeitados na API não contam |
| Limites | 50 destinatários por mensagem; 25 MiB por mensagem; assunto 998; cota diária inicial conservadora **sem número publicado** (`E_DAILY_LIMIT_EXCEEDED`); taxa `E_RATE_LIMIT_EXCEEDED` |
| Binding | `"send_email": [{ "name": "EMAIL" }]`; `env.EMAIL.send({to, from, subject, html, text, replyTo?, headers?})` → `{ messageId }`; erros com `.code` `E_*` |
| HTML + texto | Suportados no mesmo envio |
| Entrega incerta | Exceção sem código, `E_DELIVERY_FAILED`, `E_INTERNAL_SERVER_ERROR` ou resposta sem `messageId` → `INCERTO` (sem reenvio) |
| Cron Triggers | UTC; propagação de alterações até 15 min com possíveis execuções perdidas; sem garantia documentada de pontualidade → janela de 20 min + vigência |

### 5.1 Registros DNS que a habilitação criará (exigem autorização — **não executada**)

`wrangler email sending enable lunaris.dev.br` (ou Dashboard → Email Service → Email Sending →
Onboard Domain) cria, segundo a documentação:

| Nome | Tipo | Valor |
|---|---|---|
| `cf-bounce.lunaris.dev.br` | MX | `route1/route2/route3.mx.cloudflare.net` (prioridades automáticas) |
| `cf-bounce.lunaris.dev.br` | TXT | `v=spf1 include:_spf.mx.cloudflare.net ~all` |
| `cf-bounce._domainkey.lunaris.dev.br` | TXT | DKIM `v=DKIM1; h=sha256; k=rsa; p=…` (gerado pela Cloudflare) |
| `_dmarc.lunaris.dev.br` | TXT | `v=DMARC1; p=reject;` (só se não existir DMARC — **hoje não existe**) |

Justificativa: SPF/DKIM no subdomínio de retorno autenticam o remetente `avisos@lunaris.dev.br`;
DMARC protege o domínio. **MX da raiz não é alterado** (não há MX hoje); nenhum outro serviço envia
e-mail por `lunaris.dev.br` (sem SPF/MX), logo `p=reject` não afeta terceiros — se o gestor preferir
observar primeiro, editar para `p=none` após a criação. Propagação: 5–15 min (até 24 h).

### 5.2 Configuração técnica preparada (não aplicada)

Código pronto: adaptador `f9-email-sender.mjs` (html+texto, classificação `FALHA/SEM_COTA/INCERTO`),
agendador `f9-email-scheduler.mjs` (handler `scheduled` já existente exige `*/5 * * * *`).
Remetente proposto `avisos@lunaris.dev.br` (só após domínio verificado; Gmail nunca é remetente).
Para a R159, o manifesto e a **política de deploy protegida** precisam de alteração revisada —
hoje `tools/deploy/prod-deploy-policy.json` **proíbe** `triggers`, `send_email`,
`LICITA_PROD_EMAIL_ENABLED` e `LICITA_PROD_EMAIL_CRON_ENABLED` (mantido intacto na R158):

```jsonc
// wrangler.jsonc — CANDIDATO R159 (não aplicado)
"send_email": [{ "name": "EMAIL", "allowed_sender_addresses": ["avisos@lunaris.dev.br"] }],
"triggers": { "crons": ["*/5 * * * *"] },
"vars": { "LICITA_EMAIL_FROM": "avisos@lunaris.dev.br",
          "LICITA_PROD_EMAIL_ENABLED": "email_notifications_v1",
          "LICITA_PROD_EMAIL_CRON_ENABLED": "email_cron_v1" }
```

(Conferir na R159 o nome exato do atributo de restrição de remetente na página "send bindings",
não lida nesta rodada.) Sequência R159 sugerida: (1) autorizar a habilitação/DNS; (2) atualizar
política + testes do guard; (3) deploy protegido com cron e flag de envio **desligada** e preferências
pausadas; (4) envio controlado único para destinatário autorizado; (5) ativar.

### 5.3 Estimativa de consumo (30 dias; 31 dias entre parênteses)

Uma mensagem por destinatário e horário, inclusive resumo vazio.

| Destinatários | 1 envio/dia | 2 envios/dia | 3 envios/dia |
|---|---|---|---|
| 1 | 30 (31) | 60 (62) | 90 (93) |
| 2 | 60 (62) | 120 (124) | 180 (186) |
| 4 | 120 (124) | 240 (248) | 360 (372) |

Todos os cenários ficam abaixo da franquia documentada de 3.000/mês do Workers Paid **desde que**
outras aplicações da mesma conta não consumam a franquia; excedente custaria US$ 0,35 por 1.000.
Não se promete gratuidade: franquia e cota diária são da conta e a cota diária inicial não é publicada.
Custo de invocações do Cron (≈ 8.640/mês) não foi verificado na página de preços do Workers nesta rodada.

**Estado:** `R158_EMAIL_PROVIDER_READY` **PARCIAL** — código e configuração preparados; depende de
autorização humana para habilitar Email Sending em `lunaris.dev.br` (criação de registros DNS).

## 6. Agendamento e homologação (Gate F)

- Execução exclusiva pelo `scheduled` do Worker (UTC → `America/Sao_Paulo` por `Intl`); nenhuma rota
  HTTP aciona o envio (teste estático + rotas inexistentes); sem dependência de navegador, Gabi ou Gemini.
- Idempotência: `UNIQUE(preferencia_id,data_referencia,horario,destinatario_hash)` + `INSERT … ON CONFLICT DO NOTHING`;
  concorrência testada com execuções simultâneas; isolamento por `empresa_id` em todas as consultas.
- Janela de 20 min; horário mais recente vence; sem disparo retroativo (dia seguinte, após janela,
  antes da vigência); virada de dia/mês/ano por calendário civil de Brasília.
- Diário: RESERVADO → INCERTO (antes do provedor) → ENVIADO (com `messageId`); FALHA (rejeição explícita);
  SEM_COTA e BLOQUEADO_DADOS retentáveis na janela; INCERTO nunca reenviado.

### 6.1 Resultados

| Suíte | Windows nativo | Docker (`lunaris-licita-r158-hml`, sem rede) |
|---|---|---|
| Unitários Node (`web/tests/*.test.mjs`, inclui guard de deploy 12/12) | 362/362 | 362/362 |
| Motor R158 (unitário) | 13/13 | incluído |
| Modelo/adaptador R158 (unitário) | 8/8 | incluído |
| Integração R158 Miniflare/D1 M001–M018 | 13/13 | 13/13 |
| Regressão F9 / F3 / F7 / F1 / R7 Miniflare | 17/17 (F9), 25/25 (F3) | 17/17, 25/25, 18/18, 13/13, 130/130 |
| UI Vitest (inclui 3 novos de notificações) | 113/113 | 113/113 |
| Typecheck + build + orçamento F0 | PASS | PASS |
| Context diferencial | — | `F11_CONTEXT_DELTA_PASS` newErrors=0 |
| Dry-run local (`wrangler deploy --dry-run`, D1 PROD no bundle, F11 `ENCERRADO`, motor presente, sem cron/send_email/flags no manifesto) | — | PASS |
| Dry-run **protegido** (`prod-deploy.mjs --modo dry-run`) | — | **RECUSADO** `BRANCH_NAO_AUTORIZADA` antes de qualquer chamada Cloudflare (esperado fora da `main`) |
| Rede externa no contêiner | — | bloqueada (provado) |

Comando: `docker compose -f docker/homologacao/compose.yaml run --rm homologacao` →
`R158_DOCKER_HOMOLOGATION_PASS` (12/12 etapas). Relatório e log: `%LOCALAPPDATA%\Lunaris\Licita\R158\docker`.
Ferramentas: Node 24.18.0, miniflare 4.20260730.0, wrangler 4.135.0 (raiz) / 4.158.0 (UI), Vitest 5.1.0,
TypeScript 5.9.3, Python 3.

Falhas corrigidas durante a rodada: teste F9 antigo exigia "não enviar resumo vazio" (contrato
substituído pelo Apps Script 0.6.1 — asserção atualizada, não removida); teste de janela de 5 min
atualizado para a janela de 20 min; executor Docker ajustado (contagem Vitest com ANSI; identidade de
branch para o guard).

`R158_NOTIFICATION_LOCAL_HOMOLOGATION_PASS` (homologação técnica do implementador, não auditoria independente).

## 7. Limitações e riscos remanescentes

1. Provedor não habilitado (DNS) — envio real impossível até a R159.
2. Títulos legados abertos entram no resumo, mas continuam fora da lista "ativos" do F3 e sem baixa
   pela tela (D15) — precisa de rodada própria de conferência/baixa de legado.
3. Projeção de recorrências não materializa; quando a R159 autorizar materialização automática,
   reutilizar `materializeRecurrence` (o motor já ignora competências materializadas).
4. `messageId` do provedor não é persistido (não há coluna; evitar migration nesta rodada).
5. Cota diária inicial da conta não publicada — `SEM_COTA` é tratado e visível no histórico.
6. Horário próximo da meia-noite com atraso que cruze o dia é perdido (sem retroativo, por desenho).

## 8. Complemento de 27/11/2026 — autorização do gestor, e-mail habilitado e financeiro do legado

O gestor autorizou o prosseguimento ("autorizo o que for necessário") e pediu a rodada do financeiro.

### 8.1 Email Sending habilitado (DNS criado pela Cloudflare)

`wrangler email sending enable lunaris.dev.br` (02:12 UTC): `Enabled: true`, seletor DKIM `cf-bounce`,
return-path `cf-bounce.lunaris.dev.br`. Registros criados: MX `cf-bounce` → `route1/2/3.mx.cloudflare.net`;
TXT `cf-bounce` `v=spf1 include:_spf.mx.cloudflare.net ~all`; TXT `cf-bounce._domainkey` (DKIM RSA);
TXT `_dmarc` `v=DMARC1; p=reject;`. MX da raiz não existia e não foi tocado.

### 8.2 Manifesto e proteção de deploy

`wrangler.jsonc`: cron `*/5 * * * *`, `send_email` `EMAIL` com `allowed_sender_addresses: ["avisos@lunaris.dev.br"]`,
`LICITA_EMAIL_FROM`, `LICITA_PROD_EMAIL_ENABLED=email_notifications_v1`, `LICITA_PROD_EMAIL_CRON_ENABLED=email_cron_v1`.
`prod-deploy-policy.json` ganhou `emailNotificacoes`: esses itens só são aceitos no formato **exato**; após o deploy
os bindings introduzidos passam a ser obrigatórios. Guard 12/12 com novos negativos (binding sem restrição de remetente,
remetente divergente, flag alterada, tipo errado). Dry-run local lista `env.EMAIL (senders: avisos@lunaris.dev.br)`.

Produção (leitura, 27/11): 1 preferência de avisos **pausada**, 0 destinatários ativos, 316 envios históricos do legado,
28 títulos migrados declarados em aberto, 0 inconsistências/ambiguidades que bloqueariam o resumo, 2 regras mensais
nativas ativas e 2 legadas. Portanto o deploy não envia nada até a operadora cadastrar destinatário e ativar.

### 8.3 Financeiro dos títulos migrados

- Lista "Em aberto" inclui os migrados declarados em aberto (selo "Migrado · em aberto, a conferir", saldo parcial);
  novo filtro "Migrados a conferir"; "Pagas" inclui os pagos no legado.
- `POST /finance/titles/:id/confirm-legacy` (`web/src/r7/legacy-title-review.mjs`): conferência **individual** com
  motivo, operação `CONFERIR_TITULO_LEGADO` e evento de auditoria; só `conferencia` PENDENTE→VALIDADO, sem tocar valor,
  vencimento, partes ou metadados históricos; recusa com motivo objetivo (`situacao_legada_nao_aberta`,
  `classificacao_diversa_incompleta`, `titulo_com_baixa_legada` etc.).
- Depois de conferido, o pagamento usa o comando oficial `recordPayment`; o título sai do resumo de avisos.
- Testes: integração 6/6 (`r158-financeiro-legado-d1`), UI 114/114.

### 8.4 Homologação Docker final

13/13 etapas PASS: 362 unitários, integração R158 13, financeiro 6, F9 17, F3 25, F7 18, F1 13, R7 130, UI 114 +
typecheck + build, Context delta, dry-run local com e-mail conforme a política, dry-run protegido recusado fora da `main`.

### 8.5 Publicação

Preflight protegido na `main` local (`2f8732d`) **APROVADO** (G1–G10). O push da `main` e o deploy foram
**bloqueados pela proteção automática do ambiente do executor** e aguardam confirmação explícita do gestor.
