# Auditoria funcional de ponta a ponta — 27/11/2026

Rodada: [rodada R159](../../contexto/rodadas/LICITA-ROD-20261127-159-auditoria-funcional.md).
Escopo: todas as telas do menu de produção e seus serviços (F1–F9), com F10 (Gabi) e F11
(migração) fora do ar por decisão anterior. Homologação técnica do implementador, **não é
auditoria independente**.

## 1. Método

1. Mapa tela → serviço: menu de produção (`App.tsx`) e roteadores de cada módulo do Worker.
2. Portas de produção: cada módulo só responde em produção com as flags publicadas (`wrangler.jsonc`
   + política de deploy); conferidas módulo a módulo.
3. Execução de **todas** as 28 suítes de integração versionadas (Miniflare/Workerd + D1 local
   M001–M018) e das suítes unitárias/UI em Docker sem rede.
4. Leitura **somente SELECT agregada** do D1 de produção para medir o estado real dos dados
   (sem nomes, valores ou identificadores pessoais no relatório).
5. Teste de navegação autenticada em produção: **não executado** — exige login Google interativo
   do usuário no Cloudflare Access (o navegador do executor não tem sessão).

## 2. Resultado por módulo

| Módulo (menu) | Serviço | Porta em produção | Testes (Docker) | Situação |
|---|---|---|---|---|
| Identidade e acesso, Equipe | F1 identidade/contas | `LICITA_PROD_F1F2_ENABLED`, `…ACCOUNT_MANAGEMENT…` | F1 13/13, contas 4/4 | OK |
| Órgãos, Fornecedores | F2 cadastros | F1F2 | 17/17 | OK; **migrados somente leitura** (L4) |
| Licitações | F4 | F3F7 | 21/21 | OK; **licitações migradas não avançam** (L4) |
| Empenhos, Compras | F5 | F3F7 | 21/21 | OK (sem dado migrado) |
| Envios, Notas fiscais | F6 | F3F7 | 19/19 | OK; notas fiscais sem uso (0 registros) |
| Fluxo mensal, Contas a receber | F7 | F3F7 + `…INCOME…` | 18/18, 7/7, 3/3 | OK após L2 |
| Contas a pagar, Recorrências | F3 | F3F7 | 25/25 + 7/7 (legado) | OK após R158; regras migradas sem edição (L5) |
| Documentos, Google Drive | F8 | `LICITA_PROD_F8_DRIVE_ENABLED` | 17/17, 10/10 | OK; 17/17 PDFs com localização VERIFICADO |
| Cotações, Notificações, Configurações, Auditoria | F9 | `LICITA_PROD_F9_ENABLED` + e-mail | 17/17, 11/11, R158 13/13 | OK; avisos aguardam ativação pela operadora |
| Gabi | F10 | fora do ar (decisão) | 11/11, 3/3 | Desligada por decisão |
| Migração | F11 | `ENCERRADO` (503) | 8/8, 6/6, 4/4, 1/1 | Encerrada |
| Comprovantes do lançamento | F7X | INCOME + F3F7 + Drive | anexos 2/2 | **Corrigido** (L1) |

Totais Docker (commit `a938022`): unitários 362/362; 28 integrações, todas PASS (444 testes);
UI 114/114; typecheck, build e orçamento F0 PASS; Context sem erro novo; dry-run local PASS.

## 3. Dados de produção (agregados, 27/11)

2 empresas ativas; 40 títulos a pagar (39 migrados, todos pendentes de conferência), 11 baixas
migradas, 4 regras mensais (2 migradas), 4 licitações (3 migradas), 17 documentos e 17 vínculos,
316 registros históricos de notificação, 0 registros `INCONSISTENTE`, 0 notas fiscais, 0 contas a
receber. Títulos migrados: 11 pagos (out–nov/2026) e 28 em aberto (nov/2026–out/2027).

## 4. Lacunas encontradas

| # | Lacuna | Impacto | Situação |
|---|---|---|---|
| L1 | A ficha do boleto ("Comprovantes do registro") lia só `financeiro_anexos` (anexos novos). Os 16 PDFs migrados (15 boletos e 1 comprovante) estão em `documentos`/`documento_vinculos` ligados ao título | **Anexos dos boletos migrados invisíveis na ficha** (só apareciam em Documentos) | **Corrigido**: a ficha lista também os documentos vinculados, com ACL por documento/versão e download pela rota oficial F8 com SHA-256 conferido |
| L2 | Títulos pagos no legado têm baixa legada imutável → view `PENDENTE_CONFERENCIA` → fluxo mensal de out e nov/2026 marcado **incompleto para sempre** | Balanço do mês corrente nunca fecha | **Corrigido**: conferência individual aceita títulos pagos no legado (sem tocar a baixa); o fluxo mensal conta o título conferido como pago |
| L3 | Títulos migrados em aberto fora da lista "Em aberto" e sem pagamento pela tela | Operadora não conseguia baixar contas migradas | **Corrigido na R158** (conferência individual + pagamento oficial) |
| L4 | Cadastros e licitações migrados (3 órgãos, 3 fornecedores, 3 licitações com itens) são **somente leitura**: editar, desativar, registrar resultado e gerar empenho exigem `origem_dado='NATIVO'` | Licitações migradas com resultado pendente não podem avançar no app | **Pendente** — proposta: estender a conferência individual a F2/F4 e aceitar `NATIVO` ou `VALIDADO` nos comandos (rodada própria, toca contratos comerciais) |
| L5 | Regras mensais migradas (`LEGADO_PENDENTE`) não podem ser reajustadas nem encerradas; as competências já migradas vão até out/2027 | Sem impacto imediato; reajuste de valor exige nova regra | **Pendente** — conferência de regra migrada |
| L6 | Avisos por e-mail publicados, mas 1 preferência pausada e 0 destinatários | Nenhum aviso sai | Ação da operadora (Ferramentas → Notificações) |
| L7 | Chave do Google Picker compartilhada entre PROD e HML | Endurecimento (R157) | Pendente de autorização |
| L8 | Navegação autenticada em produção não verificada nesta auditoria | Evidência apenas local + dados | Requer login do usuário no navegador |

## 5. Recomendações

1. Operadora: conferir os 28 títulos em aberto e os 11 pagos migrados (Contas a pagar → "Migrados
   a conferir" e ficha de cada pago), cadastrar destinatário e ativar os avisos.
2. Próxima rodada: conferência de cadastros, licitações e regras migradas (L4, L5).
3. Smoke autenticado de produção com o usuário logado no navegador do executor (L8).

## 6. Complemento (27/11/2026)

| # | Lacuna | Situação |
|---|---|---|
| L9 | Anexos só podiam ser baixados | **Corrigido**: botão "Visualizar" abre PDF/imagem numa janela com rolagem dentro do app (ficha do boleto e Documentos), após conferência do hash |
| L10 | Fluxo mensal sem os compromissos migrados ainda não conferidos | **Corrigido**: entram pelo que o legado declarou, marcados como migrados; ambíguos continuam incompletos |
| L11 | Deploy publicou Worker novo com interface antiga (dist não reconstruído) | **Corrigido**: reenvio + gate G5b no deploy protegido |
