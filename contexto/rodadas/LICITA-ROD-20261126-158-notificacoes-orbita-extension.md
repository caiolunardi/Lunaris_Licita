# R158 — Notificações operacionais por e-mail e recuperação da Orbita-Extension

- **ID:** `LICITA-ROD-20261126-158`
- **Sistema:** `licita`
- **Protocolo:** `context/v1`
- **Estado da rodada:** `ENCERRADA`
- **Detalhe operacional do estado:** `R158_PARTIAL_READY_FOR_REVIEW` — gates 6/8 PASS; E PARCIAL (habilitar Email Sending/DNS exige autorização humana); G PARCIAL (cliente Chromium não localizado). Homologação técnica do implementador; **não é auditoria independente**.
- **Branch:** `feat/r158-notifications-extension-recovery` (base `main` `756de3b`; sem merge, sem force-push)

## Mandato

Mandato R158 do gestor (26/11/2026): (1) recuperar as regras de notificação do Apps Script, corrigir e
completar o motor, interface, modelo de e-mail e agendador do Lunaris Licita, preparar o Cloudflare
Email Service e homologar localmente em Docker; (2) localizar, preservar e analisar a Orbita-Extension
(investigativa, sem implementar). Proibido: deploy, merge na `main`, cron produtivo, envio real,
flags de envio, materialização de títulos reais, alterações financeiras/conferência, migrations
remotas, DNS, serviços pagos, reabrir F11, alterar repositório antigo, instalar a extensão, Gabi/Gemini.

## Execução por gates

- **A — `R158_NOTIFICATION_CONTRACT_RECOVERED_PASS`:** 7/7 achados do supervisor confirmados no código
  (o legado era **omitido em silêncio**, não bloqueado) e 8 divergências adicionais (D8–D15); matriz de
  equivalência em [documento de notificações da R158](../../docs/operations/R158_NOTIFICACOES_EMAIL.md).
- **B — `R158_NOTIFICATION_ENGINE_PASS`:** `web/ui/worker/f9-notification-engine.mjs` (somente leitura):
  vencidos e hoje completos, próximos N sem limite de data, ordenação determinística, política explícita
  de legado (`pago_legado_status=NAO` elegível e sinalizado; ambíguos bloqueiam; nada promovido a
  `VALIDADO`), saldo de pagamento parcial legado, projeção sem escrita de recorrências ativas
  (encerramento, revisão de valor, sem duplicar competência), limites operacionais com bloqueio explícito.
- **C — `R158_NOTIFICATION_SETTINGS_PASS`:** prévia `POST /tools/notifications/preview` com valores não
  salvos e prova de zero efeitos (5 tabelas); estados operacionais distintos; `vigente_desde` ao salvar
  (salvar não envia); tela `NotificationsTool.tsx` com grupos, subtotais, diagnóstico, e-mail em iframe sandbox.
- **D — `R158_EMAIL_TEMPLATE_PASS`:** `f9-email-template.mjs` HTML+texto responsivo, escapado, sem
  scripts/pixels/anexos/URLs privadas; seis exemplos sintéticos em
  [r158-exemplos-email](../../docs/operations/r158-exemplos-email/LEIAME.md); conferência visual em 375 px.
- **E — PARCIAL:** documentação oficial (26/11) e leitura da conta via `wrangler` (somente leitura):
  Email Sending **não habilitado** para `lunaris.dev.br` (nenhum subdomínio de envio); DNS público sem
  MX/SPF/DMARC na raiz. Franquia Workers Paid 3.000/mês, US$ 0,35/1.000 excedente; estimativas 30–372/mês.
  Registros DNS exatos e configuração candidata R159 documentados; política de deploy **inalterada**
  (continua proibindo `triggers`, `send_email` e flags de e-mail).
- **F — `R158_NOTIFICATION_LOCAL_HOMOLOGATION_PASS`:** Docker `lunaris-licita-r158-hml` sem rede e sem
  volumes de dados, 12/12 etapas: 362/362 unitários, integração R158 13/13, F9 17/17, F3 25/25, F7 18/18,
  F1 13/13, R7 130/130, UI 113/113 + typecheck + build + orçamento F0, Context `newErrors=0`, dry-run
  local PASS, dry-run protegido **recusado** fora da `main` (esperado), rede externa bloqueada. Mesmos
  resultados no Windows nativo para unitários/R158/F9/F3/UI.
- **G — PARCIAL:** backend antigo localizado e preservado (`caiolunardi/Licita` `main` `7fd0d58`; bundle
  Git verificado e manifestos SHA-256 privados; 0 credenciais encontradas); cliente Chromium **não
  localizado** (GitHub, diretórios autorizados, metadados de extensões). Matriz de reaproveitamento e plano
  em [documento de recuperação da extensão](../../docs/extension/R158_ORBITA_EXTENSION_RECUPERACAO.md).
- **H — `R158_CONTEXT_AND_HANDOFF_PASS`:** commits por responsabilidade, push da branch, Context
  atualizado, pacote de evidências privado com SHA-256.

## Evidências privadas (fora do Git)

`%LOCALAPPDATA%\Lunaris\Licita\R158\` — `docker\r158-docker-*.json|log` (relatório e log sanitizado),
`orbita\preservacao\` (bundle e manifestos), `evidencias\` (pacote final e SHA-256).

## Produção

Inalterada: versão ativa `a3b035d8`, sem deploy, sem cron, sem flags, nenhum e-mail real, nenhum DNS,
nenhuma escrita no D1 remoto. Leituras remotas: `wrangler whoami`, `wrangler email sending list/settings`
e DNS público.

## Próxima autorização (R159)

1. Habilitar Email Sending em `lunaris.dev.br` (cria os registros DNS listados; decidir `p=reject` ou `p=none`).
2. Revisar e atualizar `tools/deploy/prod-deploy-policy.json` + testes do guard para `send_email`,
   `triggers` e flags de e-mail; merge na `main` e deploy protegido com envio desligado.
3. Envio controlado único para destinatário autorizado; ativação.
4. Decidir materialização automática de recorrências e a conferência/baixa de títulos legados (D15).

## Complemento 27/11/2026 — autorização, e-mail habilitado e financeiro do legado

Gestor autorizou prosseguir e pediu a rodada do financeiro. Feito: Email Sending habilitado em `lunaris.dev.br`
(DNS `cf-bounce` MX/SPF, DKIM, DMARC `p=reject`); manifesto com cron/binding/flags de e-mail e política de deploy
que só aceita esse formato exato (guard 12/12); conferência individual auditada de títulos migrados e listagem dos
abertos do legado (integração 6/6, UI 114/114); Docker 13/13. Preflight protegido na `main` aprovado; **push da main e
deploy aguardam confirmação explícita** (bloqueados pela proteção automática do executor). Produção ainda `a3b035d8`.

## Publicação (27/11/2026)

Gestor confirmou ("eu autorizo, vc consegue rodar tudo?"). `main` fast-forward `756de3b`→`30bf0a1`; `prod-deploy.mjs` dry-run e deploy APROVADOS (G1–G12), versão `209b62f0-a7b4-400e-8442-fdb60a8b5e6d` (anterior `a3b035d8`). Pós-deploy (leitura): envios 316 (inalterado), preferências ativas 0, domínio 302 para Access. Gate E passa a PASS (provedor pronto e publicado; nenhum envio real ainda).
