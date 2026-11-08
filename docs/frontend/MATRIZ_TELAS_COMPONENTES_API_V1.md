# Matriz de telas, componentes e contratos de API — front-end V1

**Estado: INVENTÁRIO PROPOSTO** (08/11/2026). `36` são **vistas funcionais**, incluindo painéis/modais e não necessariamente URLs; `~68` é estimativa de componentes de design, não arquivos já escritos. Revisar contagem na F0 com wireframes. [Plano](PLANO_FRONTEND_F0_F10_V1.md).

## 36 vistas funcionais propostas

| ID | Área / vista | Etapa | Persistência / integração principal | Lacuna de API |
| --- | --- | --- | --- | --- |
| 01 | Seletor de empresa | F1 | `empresas`/`usuarios_empresas`, JWT Access | `GET /me` e empresas: **criar** |
| 02 | Perfil, sessão e acesso | F1 | `usuarios`, `r7_sessoes_revogadas`, logout | Leitura de perfil: **criar**; logout R7 já local |
| 03 | Visão geral operacional | F7 | consultas agregadas autorizadas do ciclo | KPIs **criar** |
| 04 | Prazos, alertas e pendências | F7 | empenhos, envios, títulos, contas a receber | Query/situação **criar** |
| 05 | Órgãos — lista | F2 | `orgaos` | GET paginado **criar** |
| 06 | Órgão — ficha e cadastro | F2 | `orgaos` | GET/POST/PATCH com revisão **criar** |
| 07 | Fornecedores — lista | F2 | `fornecedores` | GET paginado **criar** |
| 08 | Fornecedor — ficha e cadastro | F2 | `fornecedores` | GET/POST/PATCH com revisão **criar** |
| 09 | Licitações — lista | F4 | `licitacoes`, órgão e estados | GET paginado **criar** |
| 10 | Licitação — ficha, itens e resultado | F4 | `licitacao_itens`, `licitacao_encerramentos` | GET detalhe/CRUD **criar**; resultado R7 já local |
| 11 | Empenhos — lista | F5 | `empenhos` | GET paginado **criar** |
| 12 | Empenho — ficha e itens | F5 | `empenho_itens`, vínculo licitação | GET detalhe **criar**; comando R7 local |
| 13 | Compras — lista | F5 | `compras` | GET paginado **criar** |
| 14 | Compra — ficha e itens | F5 | `compra_itens`, fornecedor, títulos | GET detalhe **criar**; comando R7 local |
| 15 | Envios — lista | F6 | `envios` | GET paginado **criar** |
| 16 | Envio — ficha, aceite e ocorrência | F6 | `envio_itens`, quantidades e motivos | GET detalhe **criar**; comando R7 local |
| 17 | Notas fiscais — lista | F6 | `notas_fiscais` | GET paginado **criar** |
| 18 | Nota fiscal — ficha, itens e parcelas | F6 | `nota_fiscal_itens`/`contas_receber` | GET detalhe **criar**; comandos R7 locais |
| 19 | Boletos e outras contas — lista | F3 | `titulos_pagar`; A pagar/Pagos | R7 GET títulos existe local (LIMIT 100); **ampliar** consulta/paginação |
| 20 | Boleto/conta — detalhe/baixa | F3 | `titulos_pagar`/`titulo_baixas` | GET detalhe **criar**; pagamento/undo local |
| 21 | Recebimentos — lista | F7 | `recebimentos`, saldos | GET paginado **criar** |
| 22 | Recebimento — ficha, estorno, prova | F7 | `recebimentos`/`recebimento_conferencias` | GET detalhe **criar**; crédito/estorno local |
| 23 | Contas recorrentes — gestão | F3 | `recorrencias`/`recorrencia_revisoes` | GET/lista **criar**; materializar/revisar/encerrar locais |
| 24 | Contas a receber e cobranças | F7 | `contas_receber`, retenção, crédito | GET/lista **criar**; crédito R7 local |
| 25 | Projeções mensais | F7 | títulos/recorrências/saldos | Prévia R7 POST local; GET+query de período **definir** |
| 26 | Biblioteca documental | F8 | `documentos`/vínculos/localizações | Listar/inventariar **criar**; attachment R7 local |
| 27 | Versões/documentos — visualização | F8 | `documento_versoes`, R2 e ACL | GET bytes atual/histórico R7 local; metadados **criar** |
| 28 | Arquivamento e elegibilidade | F8 | `documento_transferencias`/`r7_e4_tentativas_copia` | Preview/status/copy locais; consultas **criar** |
| 29 | Calculadora de preços | F9 | cálculo local auditado + `cotacoes_precos` opcional | cálculo equivalência; persistir cotações **criar** |
| 30 | Cotações salvas | F9 | `cotacoes_precos` | Listar/criar/recuperar histórico **criar** |
| 31 | Notificações — horários e histórico | F9 | `notificacoes_preferencias/destinatarios/envios` | GET/config **criar**; reserva local ≠ entrega real |
| 32 | Central de ajuda | F9 | conteúdo versionado, busca local | Sem banco obrigatório na primeira versão |
| 33 | Configurações gerais | F9 | `configuracoes` | GET/PATCH autorizado **criar** |
| 34 | Equipe e permissões | F9 | `usuarios_empresas`/`r7_acl_bloqueios` | Listar/situar membros **criar**; revogação/bloqueio locais |
| 35 | Histórico e auditoria | F9 | `operacoes`/`eventos_auditoria` | GET paginado e filtros **criar** |
| 36 | Gabi — conversa completa | F10 | contexto autorizado D1/R2 e telemetria própria futura | API de IA e tools **projetar depois** |

A **ficha de licitação** conecta os registros das sete etapas por abas/progresso, sem duplicar páginas. A calculadora e a ajuda também podem ser overlays globais. Autenticação interativa primária permanece na página Google/Cloudflare Access externa, não é uma tela de login por senha criada no Licita.

## Componentes reutilizáveis estimados: 68

| Grupo | Qtde | Exemplos e comportamentos |
| --- | ---: | --- |
| Navegação | 8 | AppShell, Header, Sidebar, CompanySwitcher, Breadcrumbs, ProcessTabs, MobileDrawer, UserMenu |
| Formulários | 12 | MoneyInput, DateInput, SupplierPicker, EntityPicker, EditableItemsTable, QtyInput, FieldError, FormActions, ConfirmDialog, ReasonDialog, AutosaveStatus, FilePicker |
| Listagens | 8 | DataTable, FiltersBar, SearchInput, Pagination, SortHeader, ListEmptyState, BatchSelection, SavedView |
| Comerciais | 11 | TenderSummary, ProcessTimeline, StageBadge, ItemAwardRow, CommitmentCard, PurchaseCosts, ShipmentProgress, DeliveryAcceptance, InvoiceSummary, ProcessLinks, ProcessClosure |
| Financeiros | 9 | TitleCard, DueDateBadge, PaymentForm, PaymentHistory, RecurrenceEditor, ReceivableBalance, CreditForm, ReversalDialog, MonthlyProjection |
| Documentais | 7 | Dropzone, DocumentCard, DocumentPreview, VersionTimeline, HashStatus, ArchiveEligibility, DocumentAccessState |
| Feedback/ajuda | 7 | Alert, Toast, ErrorBoundary, LoadingSkeleton, ConflictResolution, ContextualHelp, PermissionDenied |
| Gabi | 6 | GabiAvatar, GabiLauncher, GabiChatPanel, GabiMessageEvidence, GabiAttachment, GabiSuggestedAction |
| **Total** | **68** | Desenho preliminar; alguns podem ser composição de outros |

## Camada de API — lacunas auditáveis

**Constatação:** `web/src/r7/http.mjs` expõe localmente 38 rotas (35 POST, 3 GET); os 3 GET são `titles`, documento corrente, documento histórico. `web/src/index.js` público apenas bootstrap/health e assets; o router R7 NÃO está montado em produção. Logo, a maior parte do produto precisa de **endpoints de leitura** e alguns de criação/edição de cadastro, sem redefinir o domínio.

Contrato candidato para F0/F1 (todos os caminhos abaixo **propostos, não disponíveis**):
- `GET /api/v1/me`, `GET /api/v1/companies`, `GET /api/v1/companies/:id/summary`.
- `GET /api/v1/companies/:id/{orgaos,fornecedores,licitacoes,empenhos,compras,envios,notas-fiscais,titulos,recorrencias,contas-receber,recebimentos,cotacoes,documentos}` com paginação e filtro whitelist; `GET .../:resource/:id` para detalhe.
- `POST/PATCH` em recursos com versões/CAS e `Idempotency-Key`/intentId onde aplicável; **não é CRUD genérico sem regras**. Reutilizar comandos R7 já auditados, adaptando caminhos/DTO depois de estabelecer um contrato versionado.
- Leitura agregada deve negar totais incompletos quando ACL impede visão completa, evitando KPI falso.
- Respostas: `200/201/400/401/403/404/409/415/422/429/503` com erros estáveis, sem stack trace; conteúdo de usuário escapado; proteção Origin/CSRF em mutações; ETag/revisões e paginação limitada.
- O backend deriva `empresa_id` da autorização; nunca aceitar empresa/ator/origem interna como verdade vinda do cliente.

**Matriz de teste mínima por vista com backend:** vazio; sucesso; erro validado; ausência de permissão; empresa cruzada; replay da mesma intenção; concorrência CAS; dados legados sem vínculo; erro externo/503; responsividade e teclado. **Nenhuma dessas rotas deve ser ativada remotamente só porque aparece no mapa**.

## Fora do baseline F0–F10

Radar/PNCP automático, Agenda operacional, Vigia, browser extension, disputa/lances, emissão fiscal, pagamentos bancários, Open Finance, OCR geral autônomo, escrita financeira pela IA, migração histórica antecipada. São candidatos pós-V1 por ADR, sem perder a convergência de longo prazo.

## Registro F6 — implementação local
Vistas 15–18 de remessas, aceite/recusa, NF e parcelas implementadas na [PR #27](https://github.com/caiolunardi/Lunaris_Licita/pull/27) com BFF Workerd/D1 local. As lacunas indicadas na tabela inicial são históricas; consultar o [contrato F6](F6_API_CONTRACT_V1.md) para rotas realizadas. F7 é a próxima etapa. Sem serviço financeiro remoto liberado.

## F7 — implementação local de caixa e recebíveis
Visão geral com empresa ativa apresenta caixa intuitivo em 4 indicadores, agenda e guia de folga de gastos. A rota /contas-receber apresenta parcelas de NF da F6 com crédito parcial, estorno, vencimento e atestado protegido. [contrato](F7_API_CONTRACT_V1.md) · [decisão UX](ADR_F7_CAIXA_RECEBIVEIS_USABILIDADE_V1.md). O inventário antigo era proposto; F8 documentos permanece futura, E5/E6 abertas.

## Registro F8 — biblioteca e contrato documental local
Telas de biblioteca /documentos, busca, anexo guiado em 3 passos com dono/papel autorizado, ficha/versões e download com SHA-256, preview ADMIN de guarda. API local de D1/R2 e upload stream em [contrato F8](F8_API_CONTRACT_V1.md). [decisão F8](ADR_F8_DOCUMENTOS_ARQUIVO_V1.md) · [handoff F8→F9](../../contexto/HANDOFF_F8_F9_20261108.md). A matriz original de 36 vistas era planejamento, este registro F8 vale como implementação local; Drive/backup remoto não foi liberado. Próxima F9.

## Registro F9 — ferramentas, seis rotas e domínio local
F9 da matriz 29–35: /cotacoes, /notificacoes, /ajuda, /configuracoes, /equipe e /auditoria. BFF local D1 [API F9](F9_API_CONTRACT_V1.md) + [ADR de regras financeiras, outbox e IAM](ADR_F9_FERRAMENTAS_ADMIN_V1.md). Cotações persistem como cenário auditado, calculadora não altera contas; notificações programadas/recipients sem envio real; revogação de OPERADOR/CONSULTA, restrições negativas e leitura de histórico ADMIN. Gabi F10 continua futura e estritamente read-only. [Handoff para F10](../../contexto/HANDOFF_F9_F10_20261108.md). R7 E5/E6 pendentes e runtime real bloqueado.

## Registro F10 — Gabi read-only e liberação visual
Componente `GabiPanel` no shell, cliente `web/ui/src/gabi/client.ts`, rotas `/gabi/capabilities` e `/gabi/ask` (somente local e com JWT/R7 ACL). Respostas com fonte/URL interna controlada e prova de demo fictícia. O adaptador Gemini lê `GEMINI_API_KEY` somente no Worker sob flags locais, ausente de deploy visual. [ADR](ADR_F10_GABI_READONLY_V1.md), [contrato](F10_API_CONTRACT_V1.md), [matriz](F10_TEST_MATRIX_V1.md), [runbook](../operations/RELEASE_VISUAL_F10_V1.md). A F10 atende à infraestrutura UI/API local, mas não valida IA real, D1 remoto nem auditoria E6.
