# R159 — Auditoria funcional de ponta a ponta e anexos dos boletos migrados

- **ID:** `LICITA-ROD-20261127-159`
- **Sistema:** `licita`
- **Protocolo:** `context/v1`
- **Estado da rodada:** `ENCERRADA`
- **Detalhe operacional do estado:** `AUDITORIA_FUNCIONAL_L1_L2_CORRIGIDAS_L4_L8_PENDENTES` — homologação técnica do implementador, não auditoria independente.
- **Branch:** `fix/auditoria-anexos-migrados-20261127` (a partir de `main` `19ae2f6`)

## Mandato

Pedido do gestor (27/11/2026): auditoria de ponta a ponta das funcionalidades do Lunaris Licita,
apontando lacunas; os anexos dos boletos migrados não aparecem.

## Execução

- Mapa tela → serviço → porta de produção para F1–F9 (F10 e F11 fora do ar por decisão).
- Docker sem rede: 362 unitários, **28/28 suítes de integração** (444 testes), UI 114, typecheck,
  build, Context sem erro novo, dry-run local.
- Produção: somente SELECT agregados (2 empresas; 39 títulos, 11 baixas, 3 licitações, 3 órgãos,
  3 fornecedores e 2 regras migrados pendentes de conferência; 17 documentos verificados; 0 inconsistências).
- **L1 corrigida:** a ficha do boleto passa a listar os PDFs migrados vinculados (16 em produção) com
  download pela rota oficial F8.
- **L2 corrigida:** títulos pagos no legado podem ser conferidos; o fluxo mensal de out/nov 2026
  deixa de ficar incompleto.
- Pendentes: L4 (cadastros/licitações migrados somente leitura), L5 (regras migradas), L6 (ativação
  dos avisos), L7 (chave Picker), L8 (smoke autenticado). Relatório:
  [relatório da auditoria](../../docs/operations/AUDITORIA_FUNCIONAL_20261127.md).

## Produção

Gestor confirmou ("pode publicar"). `main` fast-forward `19ae2f6`→`9e7104f`; `prod-deploy.mjs` dry-run e deploy APROVADOS (G1–G12), versão `4eced35a-3ec3-47aa-a935-79b81cbe1aae` (anterior `209b62f0`). Pós-deploy (leitura): diário de avisos 316 (inalterado), 16 vínculos de anexos a títulos, domínio 302 para Access.

## Incidente e correção (27/11/2026, 03:1x UTC)

O gestor não viu "Anexos e comprovantes": o deploy `4eced35a` levou o Worker novo com a **interface antiga**, porque `web/ui/dist` (não versionado) não havia sido reconstruído após a última alteração de UI. Interface reconstruída e reenviada pelo deploy protegido: versão `0e6eb8af-a630-442f-9f04-9154bad2afb4` (commit `3d68c1e`). Prevenção: novo gate G5b no `prod-deploy.mjs` recusa interface ausente ou mais antiga que o último commit de `web/ui` (guard 13/13).

## Complemento — visualizar anexos e fluxo mensal completo (27/11/2026)

Pedidos do gestor após testar: (1) visualizar os anexos sem baixar; (2) o fluxo mensal não contava
todos os compromissos do mês. Feito: botão "Visualizar" (janela com rolagem, PDF/imagem/texto, bytes
conferidos por SHA-256, URL temporária revogada) na ficha do boleto e em Documentos; fluxo mensal e visão
de caixa passam a contar os títulos migrados pelo que o legado declarou (Pago=NAO sem baixa ativa = em
aberto pelo saldo; Pago=SIM = pago), marcados como migrados e com aviso informativo; desconhecido,
inconsistente ou valor inválido seguem "incompletos". Testes: integração financeiro 8/8, viewer 2/2,
regressões F3/F7/R7 180/180, unitários 363/363.

Publicado em 27/11/2026: `main` `1d3cdf1`, Docker 28/28 integrações + 363 unitários + UI 116, deploy protegido (G1–G12, G5b) `0e6eb8af` → `4e9dbe8a-6b04-4e6b-9ecb-79a65b6821ab`. Pós-deploy (leitura): avisos 316, títulos 40, vínculos 17, domínio 302 para Access.

## Drive e Política de Privacidade (27/11/2026)

O acesso ao Drive parou de funcionar porque o app OAuth do Google estava em modo Teste (autorização expira em 7 dias); o gestor reconectou e iniciou a publicação do app. Publicados: mensagem "reconectar o Drive" (`drive_reconnect_required`) e página pública `/privacidade` (estática, visual do app). Deploy protegido `4e9dbe8a` → `20ecdccc-7c66-4bb2-b871-ea12b5c117c0` (commit `f6de66c`). Pendente do gestor: regra Bypass no Cloudflare Access para `licita.lunaris.dev.br/privacidade` e publicação do app OAuth.
