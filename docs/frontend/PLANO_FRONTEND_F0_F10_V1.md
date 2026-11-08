# Plano de implementação do front-end F0–F10 — Lunaris Licita V1

- **Situação atualizada 08/11/2026:** plano documentado; **F0–F10 implementadas localmente, F10 em PR draft; MAIN autorizada para inspeção VISUAL sem dados reais**. Nenhuma etapa aprovada como release ou mesclada na main. Detalhes e evidências no registro final desta página.
- **Corte:** 2026-11-08, America/Sao_Paulo.
- **Base de planejamento:** branch da [R7 PR #19](https://github.com/caiolunardi/Lunaris_Licita/pull/19) no commit `f1ee52fe684a8f38cf79105c4690e48467881e68`, sem merge nem deploy.
- **Referências:** legado `historico/apps-script-v0.7.0`; banco `migrations/0001..0013` (49 tabelas); `docs/architecture/MATRIZ_COBERTURA_LEGADO_V1.md` e `MATRIZ_R7_58_CONTRATOS.md`; Órbita `caiolunardi/Licita@7fd0d5864c0631874336d730260aefc2d8af3ca7`. [Matriz de telas](MATRIZ_TELAS_COMPONENTES_API_V1.md), [reuso do Órbita e Gabi](REUSO_ORBITA_GABI_V1.md), [gates de aceite](CRITERIOS_ACEITE_FRONTEND_V1.md).

## Decisão proposta

Adotar **fatias verticais**: concluir cada módulo funcional com interface, leitura/command API, autorização, validação, D1/R2, testes e evidência. É proibido chamar uma tela de `FUNCIONAL_HOMOLOGADA` quando usa apenas mock; esses protótipos serão rotulados `VISUAL_COM_FIXTURES`. Exceções naturais: componentes de UI puros da F0 e a presença visual da Gabi, que não têm backend próprio.

**Segurança:** navegador nunca acessa D1, R2, Google Drive ou secrets diretamente. Worker autentica JWT Cloudflare Access, valida emissor/audiência/assinatura/expiração, deriva ator e empresa efetiva, aplica papel/ACL por entidade, idempotência e journal, e executa operações transacionais. **Não** habilitar `web/src/r7/http.mjs` remotamente mudando `R7_RUNTIME_ENABLED=test_local_only` por conveniência: requer gate E5/E6 específico, isolado e auditado. Produção `web/src/index.js` continua bootstrap e HML `web/src/hml/index.mjs` continua fail-closed 503 até autorização específica.

### Situação efetivamente comprovada

- D1 HML: migrations `0001–0013`, 49 tabelas, FK/quick_check, canários de leitura, FK cross-tenant/duplicidade/atomicidade e **rollback HTTP 503** aprovados no escopo sintético; R2 put/get/SHA/delete sintético com limpeza e rollback HTTP 503.
- R7: **58 contratos cobertos localmente** em Workerd/Miniflare, **zero aprovados E2E remotos**; 38 matches de rota no roteador privado: **35 POST, somente 3 GET** (listagem de títulos e leitura de documentos). Faltam listas, detalhes, paginação, agregações, filtros e cadastros via API para a aplicação completa.
- Cloudflare Access e Google login: provas humanas positivas/negativas na camada de borda. API financeira real, ACL remota, Drive OAuth, backup independente e restauração, E5 funcional e E6 adversarial ainda **abertos**.
- Front-end novo: `web/public/index.html` e `styles.css` são uma landing de preparação; React/TypeScript não estão instalados neste repositório. Legado 0.7.0 tem sete etapas, contas diversas/recorrentes, calculadora, cotações, notificações e ajuda.

## Arquitetura técnica candidata (a comprovar na F0)

- **UI:** React + TypeScript + Vite, roteamento client-side, componentes acessíveis, CSS tokens Lunaris (claro/escuro/sistema), layout responsivo, navegação por URLs estáveis. Testar bundling de assets e fallback SPA do Wrangler antes de fixar stack.
- **Dados de tela:** cliente same-origin tipado; cache e invalidação sob empresa ativa; estados de carregamento, sem acesso, vazio, inconsistência e resultado incerto; não persistir informações comerciais em localStorage. Avaliar React Router, TanStack Query, React Hook Form/Zod somente após spike F0 e bundle/license audit.
- **Backend:** manter motor de domínio R7; criar camada de **consultas autorizadas** e CRUD faltantes, contratos versionados `/api/v1/...` (rota proposta, NÃO existente). Reutilizar funções de comando da R7 sem removê-las ou alterar as invariantes. SQL parametrizado, paginação por cursor/limites, projeções explícitas sem misturar previsão e movimento real.
- **Isolamento de ambientes:** fixtures no Workerd/D1/R2 local; HML remoto somente após gate de serviços por fluxo; `main`/produção sem dados novos ou deploy implícito. Mesmo host de front+API em produção é alvo de arquitetura, não autorização de deploy.
- **Documentos:** R2 privado, metadados/versões no D1, downloads autenticados, upload com hash, limites e tratamento de erros; Drive e backup somente após credenciais isoladas, prova externa e restauração. Jamais apresentar link público ao bucket.
- **Conformidade:** pt-BR, centavos inteiros no backend, datas civis sem confusão de fuso, acessibilidade/teclado, foco restaurado, suporte a 390/768/1280 px ou equivalentes, movimento reduzido e validação de sessão ao alterar empresa.

## Cronograma indicativo (semanas relativas a iniciar F0; não é promessa de entrega)

| Etapa | Janela | Resultado vertical | Dependências/gate |
| --- | --- | --- | --- |
| **F0** Fundação | S01 | Spike Vite/React/Worker, design tokens, UI kit, rotas e fixture isolada | Aceite de stack, build, testes/a11y; sem API de negócio publicada |
| **F1** Shell/identidade | S02 | Header/sidebar/responsividade, empresa ativa, perfil, acesso negado e sessão | Validar JWT+papel em Worker local e fluxos de logout/troca sem fuga |
| **F2** Cadastros | S03–S04 | Órgãos e fornecedores (listas, ficha e formulários) | Criar GET/paginação e comandos CRUD via Worker local; D1, ACL e diário |
| **F3** Boletos/recorrências | S05–S06 | A pagar/Pagos, outra conta sem boleto, recorrência, baixa/undo, comprovantes | Integrar R7; D1/R2 local; remoto após gate financeiro explícito |
| **F4** Licitações | S07–S08 | Lista, ficha, itens, ganhos parciais, vínculos e documentos | Criar consultas e cadastros ausentes; estados parciais e revisões |
| **F5** Empenhos/compras | S09–S10 | Listas/fichas, quantidades, fornecedores, custos, vínculos | R7 commitment/purchase; somatórios e restrições do D1 |
| **F6** Envios/notas fiscais | S11–S12 | Remessas parciais, aceite/recusa, NF/parcelas/retificação | Contratos comerciais e prova de não duplicação de quantidades/valores |
| **F7** Recebimentos/dashboard | S13–S14 | Crédito, retenção, estorno, encerramento e KPIs com proveniência | API financeira integrada; evitar saldo bancário fictício |
| **F8** Documentos/arquivo | S15–S17 | Biblioteca, histórico de versões, retenção/arquivo e recuperação | R2/Drive/backup E2E e recuperação independente antes do aceite integral |
| **F9** Ferramentas/admin | S18–S19 | Calculadora/cotações, notificações, ajuda, ajustes, IAM e auditoria | Conferência de matemática legado/Órbita, e-mail/outbox e ACL |
| **F10** Gabi operacional | S20–S22 | Assistente autenticada read-only, citações, navegação permitida, análises | Tools tipadas, limites/custo, proteção contra injection e aprovação humana |

**Prazo bruto:** 22 semanas sequenciais indicativas, sujeito a integração e reauditoria; a faixa de 18–24 semanas da conversa era preliminar, podendo mudar após F0. **Não inclui automaticamente** integração R1–R7 no main, homologação E5/E6 completa, migração real do legado, reconciliação de 100% dos dados/anexos ou cutover. Esses são gates/fases finais próprios. Sem calendário fixo enquanto a F0 não for autorizada e estimada com base em tarefas executáveis.

## Escopo por etapa — entrega/aceite objetivo

- **F0:** aprovar ADR da stack e tokens, SPA assets + Worker local sem acesso D1 público, 12–20 componentes base acessíveis, CI de build, lint/typecheck/testes. **Gate:** navegação mock somente, sem efeitos remotos.
- **F1:** shell, autorização e empresa, contrato `GET /me` e `GET /companies` propostos com identidade derivada no servidor; revogação e 401/403. **Gate:** mesmo usuário sem membership não vê dados de outra empresa.
- **F2:** listagem e detalhe de `orgaos`/`fornecedores`, GET/POST/PATCH (propostos), versão/CAS, busca e auditoria. **Gate:** criar→consultar→editar→conflito/negativa→reconsulta em D1 **local**.
- **F3:** listagem e detalhe `titulos_pagar`/`recorrencias`/`titulo_baixas`, comandos R7 de quitação, undo, revisão e materialização; boleto PDF opcional em DIVERSO, competência única, 29–31, valores reais por baixa. **Gate:** E2E Workerd local + controle cross-company; remoto só após E5.
- **F4:** `licitacoes`/`licitacao_itens`, consulta e CRUD autorizados, análise de resultado por item, documentos editais/propostas. **Gate:** dois itens, ganho parcial, sem empenho fictício.
- **F5:** `empenhos`/`compras` e seus itens, compras/boletos independentes, fornecedor igual ao vínculo e quantidades sob transação. **Gate:** múltiplos empenhos/compras e rejeição de excesso.
- **F6:** `envios`/`notas_fiscais` e itens, aceite parcial com motivos, NF pode anteceder envio, parcelas e retificações preservadoras. **Gate:** divergências bloqueadas e invariantes NF/itens/parcelas.
- **F7:** `contas_receber`/`recebimentos`, retenção prevista x confirmada, estorno auditável, encerramento/reabertura; visão geral usa agregações autorizadas. **Gate:** saldo correto sem contar boletos como custo duplicado, dados incompletos sinalizados.
- **F8:** `documentos`/`documento_versoes`/`documento_localizacoes` e arquivo R2/Drive; uploads, download e versões imutáveis, elegibilidade 24 meses + 30 dias. **Gate:** hash+ACL+recuperação externa E2E; sem excluir R2 prematuramente.
- **F9:** `cotacoes_precos`, `notificacoes_*`, `configuracoes/usuarios_empresas/eventos_auditoria`; cálculos equivalentes e outbox sem duplicidade. **Gate:** provas de cálculo, identidade do remetente, autorização e relatório de erros.
- **F10:** Gabi em Worker com contexto autorizado e ferramentas SOMENTE LEITURA; navegação allowlist, evidências vinculadas a documentos e budget. **Gate:** sem acesso a outro tenant/arquivo, sem instruções injetadas executáveis, sem gravar ou executar ações críticas. Escritas assistidas futuras exigirão ADR e confirmação explícita, fora da F10 mínima.

## Estrutura sugerida (não criada ainda)

`web/ui/src/app` (shell/rotas/provedores); `web/ui/src/features/{licitacoes,financeiro,...}`; `web/ui/src/components` (design system); `web/ui/src/lib/api`; `web/src/api` (BFF e queries autorizadas); `web/src/r7` (regras de negócio já testadas, mantidas); `web/src/hml` (fail-closed), `docs/frontend` (este contrato). Não duplicar regras em React.

## Regras de integração e governança

1. PR da F0 **separada** da PR #19; nunca misturar mudanças de UI com correções da R7 sem decisão explícita. Antes da F0, resolver dependência/merge-base das PRs empilhadas e registrar o SHA imutável usado.
2. Cada fatia exige verificação Node/Workerd/SQLite, Playwright ou equivalente E2E visual, testes negativos, acessibilidade e CI no SHA final. CI verde não prova HML remoto.
3. Desenho/mocks são aprováveis antes do backend; **marcar claramente** `UI_PRONTA_BACKEND_PENDENTE` até conectá-los. Não criar endpoints de leitura sem política de dados/ACL e testes.
4. Revisão adversarial independente para operações financeiras, IAM, documentos e Gabi antes de liberar produção. Registro de contexto por marco, com evidência de CI e as pendências remotas preservadas.
5. Migração integral do Apps Script/Sheets/Drive **somente depois** da aplicação completa e homologada; preservar IDs, 350 campos mapeados, documentos, revisões, origem e saldos, sem zerar/inventar dados.

## Decisões pendentes a resolver ANTES de implementar F0

- Ratificar React+Vite versus outra opção mediante spike e critérios de bundle/compatibilidade/segurança; aprovar identidade/tokens visuais com referência Órbita.
- Confirmar desdobramento `frontend+API no mesmo Worker/host` versus dois serviços roteados internamente, sem criar bypass de Access.
- Definir pacote mínimo UI, contratos gerados/validação e desenho de testes E2E, incluindo autenticação em browser de teste.
- Tratar integração futura de R7 PRs empilhadas e runtime HML 503; nenhum desbloqueio remoto automático.
- Aprovar escopo da Gabi F10 read-only e quais ferramentas ficam elegíveis, mantendo IA desligada até credenciais e testes.

**Próximo passo:** revisar este documento/matrizes, aprovar a arquitetura para iniciar a F0 numa branch de implementação isolada. Esta PR de plano **não implementa** telas, não altera Worker, banco, R2, OAuth ou produção.

## Registro de execução (08/11/2026)
O plano original permanece como referência; o estado é atualizado por PRs e contexto, não por memória de chat. Nenhuma destas PRs F0–F4 está mesclada em `main`, nenhuma autoriza Cloudflare remoto:
| Fase | Estado técnico | Fonte |
| --- | --- | --- |
| F0 | Implementação local em PR draft | [PR #21](https://github.com/caiolunardi/Lunaris_Licita/pull/21) |
| F1 | Implementação local em PR draft | [PR #22](https://github.com/caiolunardi/Lunaris_Licita/pull/22) |
| F2 | Implementação local em PR draft | [PR #23](https://github.com/caiolunardi/Lunaris_Licita/pull/23) |
| F3 | Implementação e regressão locais concluídas | [PR #24](https://github.com/caiolunardi/Lunaris_Licita/pull/24), [handoff](../../contexto/HANDOFF_F3_F4_20261108.md) |
| F4 | Implementação local e CI encerradas (18 Workerd, 20 Chromium), sem aceite remoto | [PR #25](https://github.com/caiolunardi/Lunaris_Licita/pull/25), [decisão](ADR_F4_LICITACOES_V1.md), [handoff F4→F5](../../contexto/HANDOFF_F4_F5_20261108.md) |
| F5 | Implementação em PR draft local, 21 testes Workerd/D1 e 24 browser no checkpoint; sem release remoto | [PR #26](https://github.com/caiolunardi/Lunaris_Licita/pull/26), [ADR F5](ADR_F5_EMPENHOS_COMPRAS_V1.md), [handoff F5→F6](../../contexto/HANDOFF_F5_F6_20261108.md) |
| F6 | Implementada e validada localmente, sem deploy/merge | [PR #27](https://github.com/caiolunardi/Lunaris_Licita/pull/27), [decisão](ADR_F6_ENVIOS_NOTAS_V1.md), [handoff F6→F7](../../contexto/HANDOFF_F6_F7_20261108.md) |
| F7 | Fluxo de caixa para leigos, receitas/saídas separadas, crédito e estorno locais | [PR #28](https://github.com/caiolunardi/Lunaris_Licita/pull/28), [decisão](ADR_F7_CAIXA_RECEBIVEIS_USABILIDADE_V1.md), [handoff F7→F8](../../contexto/HANDOFF_F7_F8_20261108.md) |
| F8 | Biblioteca e anexação 8MiB, R2/D1 locais, versões imutáveis, ACL e análise de guarda (não exclui R2) | [PR #29](https://github.com/caiolunardi/Lunaris_Licita/pull/29), [decisão](ADR_F8_DOCUMENTOS_ARQUIVO_V1.md), [handoff F8→F9](../../contexto/HANDOFF_F8_F9_20261108.md) |
| F9 | Calculadora BigInt e cotação salva; notificações com envio DESATIVADO; configurações, IAM, auditoria e ajuda | [PR #30](https://github.com/caiolunardi/Lunaris_Licita/pull/30) · [decisão](ADR_F9_FERRAMENTAS_ADMIN_V1.md) · [API](F9_API_CONTRACT_V1.md) · [handoff](../../contexto/HANDOFF_F9_F10_20261108.md) |
| F10 | Gabi consultiva com chat, ACL/empresa, fontes e adaptador Gemini secret-gated, apenas local; release visual separado | [PR #31](https://github.com/caiolunardi/Lunaris_Licita/pull/31) · [decisão](ADR_F10_GABI_READONLY_V1.md) · [runbook](../operations/RELEASE_VISUAL_F10_V1.md) |

**Ordem de retomada atualizada:** F10 Gabi foi implementada em PR draft #31; após 13/13 CI verdes, realizar merge consolidado main estritamente VISUAL, validar Cloudflare Build e Access; depois revisão humana e auditorias E5/E6; R7 E5/E6 seguem frentes separadas. R7 E5 funcional e E6 auditoria independente seguem como frente separada, sem bloquear desenvolvimento local e sem promoção implícita para HML/PROD.
