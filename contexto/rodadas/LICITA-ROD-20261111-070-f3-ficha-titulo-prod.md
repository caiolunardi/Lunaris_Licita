# LICITA-ROD-20261111-070 — F3 ficha de título aberta em produção

- Data: 2026-11-11 (São Paulo)
- Origem: screenshot do responsável da ficha de conta em `/contas-pagar`, empresa `Lunaris DEV`.
- Estado: **CONSULTA DE DETALHE APROVADA NO CENÁRIO; CANCELAMENTO AINDA NÃO EXECUTADO**.

## Evidência visual recebida

A lista ainda mostra um título de **R$ 100,00**, vencimento **2026-11-15**, situação **Em aberto**, com ação `Abrir ficha`. A ficha carregada mostra nome `Lunaris DEV`, **valor nominal R$ 100,00**, **versão 1**, vencimento **2026-11-15**, origem **NATIVO · VALIDADO** e histórico de pagamentos vazio: `Não existem baixas registradas para este título.` Estão disponíveis `Registrar pagamento`, `Revisar`, `Cancelar conta`, `Observações`.

O resultado sustenta que o detalhamento é recuperado e exibido, mas **não comprova** que esses comandos já funcionem em produção. As provas da rodada 069 sustentam o reflexo do título na competência mensal.

## Próxima ação

Tratando-se de título criado apenas para teste, solicitar ao responsável que clique **Cancelar conta** e envie screenshot do formulário **sem salvar**, para verificar confirmação e justificativa. Não clicar `Registrar pagamento`, pois não houve quitação real. Se a conta corresponder a obrigação legítima, não cancelar.

## Checagem pontual do código

- Frontend `web/ui/src/finance/FinancePage.tsx`: botão `Cancelar conta` abre ação de cancelamento; solicita justificativa mínima de 5 caracteres; envia POST de cancelamento com ID da intenção e versão esperada.
- Backend `web/src/r7/title-commands.mjs`: `cancelTitle` valida papel de escrita, origem NATIVO, versão, vínculo da empresa e ausência de pagamentos; altera `cancelado=1`, registra motivo e operação auditável. Este é o **comportamento programado**, não uma prova de execução remota.
- Após confirmação, verificar título no filtro `Canceladas` e resumo `Fluxo mensal` após F5. Não assumir antecipadamente valor do resumo sem prova.

Não repetir SQL bootstrap, migrações, secrets ou deploy. R7 E5/E6 e demais provas financeiras permanecem pendentes.
