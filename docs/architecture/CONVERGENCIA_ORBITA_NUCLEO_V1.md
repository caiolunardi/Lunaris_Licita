# Convergência do Órbita com o núcleo Lunaris Licita — contrato de compatibilidade V1

- **Corte:** 2026-11-06 · America/Sao_Paulo
- **Estado:** `PLANO_DE_CONVERGENCIA` — não implementa módulos do Órbita; não libera a DDL para D1 remoto.
- **Fonte Órbita:** [`caiolunardi/Licita`](https://github.com/caiolunardi/Licita), `main` @ `7fd0d5864c0631874336d730260aefc2d8af3ca7` (06/09/2026).
- **Destino:** [`caiolunardi/Lunaris_Licita`](https://github.com/caiolunardi/Lunaris_Licita), PR #9 `fix/ddl-v1-auditoria-regras-boletos-20261106`, migration `0001_ddl_v1.sql` (39 tabelas, 47 índices explícitos, 36 triggers e 3 views, 101 testes SQLite locais).
- **Premissa:** o Órbita é **fonte de regras, código portável, testes e UX**, não fonte de dados a migrar nem nova dependência operacional.

## Decisão executiva

Concluir **um só produto**: `licita.lunaris.dev.br`, Cloudflare Workers + D1 + R2, Google/Cloudflare Access. O Apps Script é o sistema **operacional legado**, que não pode parar até o cutover. No núcleo, implementar equivalência de registros e regras comerciais/financeiras e o ciclo documental. O Órbita fica congelado como **repertório reutilizável**, sem migração direta do Next.js/Supabase/PostgreSQL para produção.

**Não aumentar a migration 0001 com funcionalidades futuras apenas por precaução.** Preservar interfaces e invariantes que permitam novas migrations aditivas, sem redefinir os conceitos existentes. Qualquer alteração no núcleo motivada pelo Órbita exige prova de incompatibilidade real + ADR/contrato + testes de migração, antes de reabrir o esquema.

## O que o núcleo V1 precisa entregar (independentemente do Órbita)

| Capacidade atual | Persistência V1 | Condição para aceitar |
| --- | --- | --- |
| Autenticação, empresa e papéis | `usuarios`, `empresas`, `usuarios_empresas` | Worker verifica JWT Access (issuer/audience/assinatura) e autoriza **cada** operação por empresa e papel, incluindo leitura e anexos; não usar apenas e-mail ou confiança no navegador |
| Cadastros | `orgaos`, `fornecedores` | IDs e nomes históricos preservados; sem fusão automática de fornecedores |
| Licitação manual e itens | `licitacoes`, `licitacao_itens` | Cadastro independente de PNCP, campos `NULL` quando desconhecidos, edição por versão e histórico |
| Empenho → compra → envio → NF | Tabelas de cabeçalho e itens, com FKs de escopo | Somatórios de quantidades e valores transacionais; entrega parcial; NF pode anteceder entrega |
| Títulos a pagar e recorrência | `titulos_pagar`, `titulo_baixas`, `recorrencias`, `recorrencia_revisoes` | **Boleto avulso sem compra é válido**; compra informada precisa existir/ser confirmada e pertencer ao fornecedor; conta diversa recorrente com boleto opcional; sem duplicar competência, quitação e desfazimento auditáveis |
| Valores a receber e créditos | `contas_receber`, `recebimentos`, views | Retenção prevista ≠ confirmada; estorno espelha crédito; saldo de legado `PENDENTE` não se passa por conferido |
| Cotação/precificação do Apps Script | `cotacoes_precos` com `entrada_json`, `resultado_json`, `versao_calculo` | Mesma precisão em centavos, arredondamento por item, lucros negativos legítimos, snapshots versionados |
| Documentos R2 e Drive | `documentos`, `documento_versoes`, `documento_localizacoes`, `documento_vinculos`, `documento_transferencias`, `documento_bloqueios` | Novos arquivos no **R2**; conteúdo e hash validados; Drive como destino futuro de arquivo; sem excluir R2 antes de 24 meses desde último encerramento válido, transferência verificada, 30 dias adicionais e backup restaurável |
| Eventos/assíncrono/alertas | `operacoes`, `eventos_auditoria`, `tarefas_assincronas`, `notificacoes_*` | Idempotência e outbox; entrega de e-mail auditável, sem efeito duplicado |
| Importação real do legado | `lotes_migracao`, `migracao_*` | **Última etapa após app homologado**; todos os dados/arquivos reais Sheets/Drive migrados, reconciliados e acessíveis, sem recadastro |

## Matriz de integração seletiva do Órbita

| Fonte real do Órbita | Destino/decisão no Licita | Quando | Não transportar |
| --- | --- | --- | --- |
| `lib/integracoes/pncp/` + `lib/radar/` — adaptador, snapshots normalizados, relevância | **Porta futura de importação PNCP**: `licitacoes` e itens permanecem canônicos; identidade externa `(empresa,provedor,ID oficial)`, payload bruto e versão/hash do normalizador ficam em tabelas/camadas **aditivas**, quando Radar for desenvolvido. A referência externa **não substitui** ID interno ou número manual | Depois do núcleo seguro; não bloquear migração legado | Server Action Next, Supabase RPC, lógica de UI |
| `lib/processos/adicionar-contratacao-pncp.ts`, `lib/extensao/` — deduplicação e importação | Referência para **idempotência, seleção controlada dos itens, confirmação explícita e provenance**. Interface do backend será endpoint Worker autorizado | PNCP/Extensão posteriores | Bearer/Supabase Auth/RLS e SQL PostgreSQL |
| `lib/comercial/precificacao/motor-v2.ts`, `objetivo-v2.ts`, testes | Comparação **em paridade** com o algoritmo do Apps Script antes de qualquer troca: custos sobre compra vs venda, margem, lucro objetivo, arredondamento e centavos. `cotacoes_precos` já aceita snapshot/versionamento; só adaptar campos/fórmulas aprovados | Conferência na implementação do núcleo financeiro, sem atrasar DDL | Alterações automáticas de fórmula ou de dados históricos |
| `lib/agenda/` — tarefas, calendário, recorrência operacional | Futuro módulo `tarefas_usuario`/prazos com vínculo opcional a licitação, documento ou financeiro; notificações operacionais. **`tarefas_assincronas` da DDL é fila técnica, NÃO Agenda.** As `recorrencias` atuais são financeiras; não reutilizá-las para tarefas | Após núcleo funcional | RPC Supabase, conceitos de job de background confundidos com tarefas de usuário |
| `lib/ai/pilot-agent/` e `docs/cognitive-engine/` — Gabi | Adaptar **contrato**, não runtime cegamente: modelo escolhe ferramentas com esquema estrito; Worker confere usuário, empresa, documento e finalidade; ferramentas começam **somente leitura**. Navegação permitida por lista explícita; ações financeiras requerem confirmação humana + validador determinístico + log | Após leitura autorizada de D1/R2 | Chaves, auth e Node APIs do Vercel/Supabase, execução direta de SQL pelo modelo, promessas de autonomia |
| `lib/processos/documentos-drive/`, `documentos-central/` | Reutilizar **conceitos** de versão, idempotência, upload retomável, recuperabilidade, organização e preview; reimplementar transporte para R2 primeiro. A política do novo Licita faz Drive atuar como **arquivo temporal**, não armazenamento primário de arquivos novos | Núcleo documental R2; Drive no job de temporalidade | OAuth Drive como substituto de login ou dependência do upload inicial |
| `docs/decisions/0012-...` — Vigia | Guardar estados e critérios anti-falso-positivo: heartbeat, sessão válida e indicador `FALHA/DESCONECTADO` se não há comprovação real. Não criar monitoramento fictício | Futuro módulo | Schema de Vigia com aparência operacional sem capturador real |
| `components/` — UX React | Avaliar componentes de formulário, tabela, navegação, ajuda e estado de erro quando o frontend do núcleo sair da landing estática. Preferência técnica inicial: React+Vite com Worker backend, **sujeita a prova de compatibilidade** | UI núcleo | CSS/theme dark-only obrigatório e dependência de Next server components |
| `lib/onboarding/`, `lib/auth/`, `supabase/migrations/` | **Referência de ameaças e permissões**, não fonte de runtime; Access Google já protege entrada e o Worker precisa validar JWT. `empresa_id` e vinculação a usuário permanecem no D1. Venda SaaS e onboarding comercial ficam fora do núcleo | Segurança desde o primeiro endpoint | RLS Supabase, autenticação duplicada, migração de 88 tabelas |
| `docs/product/CONTRATO_OPERACIONAL_LICITANTE_V1.md` | Biblioteca de casos de borda e estados para reforçar os testes do núcleo, sem tratar contrato futuro do Órbita como regra já aceita do Apps Script | Durante testes de domínio | Transformar funcionalidades planejadas em exigências retroativas |

### Portas de extensão: invariantes a preservar

1. **Identidade dupla:** `licitacoes.id` é a identidade interna estável. Identidade PNCP é referência **externa** com provedor e escopo empresa. Pode haver licitação manual sem identidade externa. Normalização nunca apaga a captura bruta.
2. **Provenance explícita:** `origem_dado=NATIVO|LEGADO` não deve ser sobrecarregada para significar PNCP. A origem externa fica em metadados/versionamento **próprios**; um importador não sobrescreve campos conferidos manualmente sem revisão humana.
3. **Domínio antes da interface:** o mesmo comando é usado por tela, API, integração ou Gabi, e a autorização e as regras são impostas **no Worker e/ou no banco**; a UI jamais é controle de segurança.
4. **Fonte única dos cálculos:** criar uma suíte de equivalência para Apps Script × Órbita V2 antes de eleger motor canônico. Dados financeiros persistem em centavos; cálculos são reproduzíveis por versão de contrato e entrada, sem depender do modelo de IA.
5. **Arquivo independente de conversa:** `documentos` e versões são fonte documental; conversas e análises da Gabi serão projeções/derivações, nunca reescrita de bytes, chaves R2 ou permissão de leitura.
6. **Tarefas e recorrências separadas:** competência mensal de conta não é ocorrência de tarefa; `tarefas_assincronas` não é agenda de pessoas.
7. **SaaS futuro sem débito atual:** `empresa_id` mantém isolamento para possível expansão, mas cobrança de assinatura, múltiplos provedores de identidade e portão comercial não entram agora.

## Gate específico antes de encerrar a DDL

Conferir em revisão adversarial **se as 39 tabelas já permitem evolução aditiva sem perda**: identidade de licitação estável; FK de empresa; documentos tipados; snapshots/versionamento de precificação; operações/idempotência; eventos imutáveis; preservação da ausência histórica. **Não** inserir tabelas PNCP, Gabi, Agenda, Vigia ou todo schema do Órbita agora. Se surgir incompatibilidade *comprovada*, corrigir a `0001` antes do primeiro D1 remoto, acompanhada de testes e reauditoria; se for apenas capacidade futura, usar migrations `0002+`.

## Alertas de proveniência

O repositório antigo tem README com estado parcial/desatualizado: o [changelog](https://github.com/caiolunardi/Licita/blob/main/CHANGELOG.md) e as validações mais recentes mostram Agenda/Precificação em agosto, enquanto o README raiz ainda diz que são futuros. **Status documentado ≠ runtime comprovado hoje.** As declarações de produção do Órbita são históricas; não foi executado o sistema remoto, não foi acessado o Supabase remoto, e a portabilidade para Cloudflare não foi testada. Nunca importar segredos ou dados operacionais do Órbita.

## Referências

- [Contrato de negócio e boletos](CONTRATO_NEGOCIO_V1_R.md)
- [Remediação atual](REMEDIACAO_AUDITORIA_DDL_V1_R.md)
- [Modelo relacional candidato](MODELO_RELACIONAL_CANDIDATO_V1.md)
- [Plano de núcleo e gates](../roadmap/EXECUCAO_NUCLEO_V1.md)
- [Migração integral e final do legado](../migration/PLANO_MIGRACAO_INTEGRAL_LEGADO_V0_1.md)
