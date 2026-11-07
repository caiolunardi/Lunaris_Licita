# R7 — Fundação Worker segura: integração parcial e gate remoto bloqueado

> **Checkpoint histórico — substituído como estado corrente pelo [adendo de integração R7](REMEDIACAO_R7_INTEGRACAO_LOCAL_ADENDO.md).** Os números 304 testes e 15/43 abaixo refletem o primeiro incremento da rodada 020, não o HEAD atual. A continuação tem seis migrations, 322 testes SQLite, 23 ensaios Workerd HTTP, 54 cenários com provas parciais locais, 4 sem fluxo integrado específico e zero contratos completamente homologados. A D1 HML permanece bloqueada.\n\n

- **Rodada:** `LICITA-ROD-20261107-020`, em 07/11/2026, America/Sao_Paulo.
- **PR:** [#19](https://github.com/caiolunardi/Lunaris_Licita/pull/19), **draft**, empilhada sobre [#18 R6](https://github.com/caiolunardi/Lunaris_Licita/pull/18), origem congelada `44d49d73e26a785a1ded60eb80ed80f4a16722a0`.
- **Estado rigoroso:** `R7_IMPLEMENTACAO_PARCIAL_VALIDADA_LOCALMENTE`, `READY_PARA_D1_REMOTO=NO`. A R7 **NÃO** está concluída no sentido dos critérios W1–W7 e dos 58 contratos. Nenhum teste local, por maior que seja a quantidade, substitui essa exigência.
- **Prova local:** [GitHub Actions 42379689098](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/42379689098), success: `npm run check` (Node/testes/contexto), SQLite físico e SQL de serviços executado no SQLite real e Wrangler D1 local `0001`→`0002`→`0003`→`0004`→`0005`.
- **Limite ambiental:** nenhuma mutação em `main`, Worker publicado, D1 HML/PROD, R2/Drive reais, Sheets ou Apps Script. O bootstrap `web/src/index.js` **permanece idêntico**; os novos módulos não estão importados e nenhuma rota de dinheiro/documento está acessível em produção.

## Implementações e provas

| Obrigação | Entrega técnica | Limite ainda pendente |
| --- | --- | --- |
| W1 | `0005_ddl_v1r_r7_w1.sql`: dois triggers recusam referências bancárias NATIVO duplicadas por empresa+conta destino enquanto crédito anterior não foi estornado, permitindo reutilização após estorno. `registerCredit` executa INSERT condicional de saldo e estado no **mesmo comando**, seguido de journal em `db.batch`. LEGADO duplicado continua preservável em PENDENTE. | Normalização oficial de conta/referência e ensaio **concorrente** de múltiplas invocações workerd/D1, confirmação de replay após falha externa. |
| W2 | Guardas R3 de NF/empenho/licitação com crédito NATIVO preservadas; serviço novo impede crédito em NF não emitida/empenho não confirmado/licitação encerrada ou cancelada. | Todas as transições e cancelamento em cascata de parcelas, especialmente LEGADO validado; 58 contratos não encerrados. |
| W3 | `dueDateForCompetence`: calendário civil para dia 1–31, fevereiro bissexto, mês curto e recuperação de 31 em meses seguintes. | Materializador transacional por competência, janela início/fim, revisões, término e retentativas; nenhum job ativado. |
| W4 | `updateTitleObservation`: CAS por `versao`, journal `operacoes`, replay de intenção, bloqueio de campos cliente `empresa_id/origem_dado/ator_id`; SQL emitido foi realmente executado no SQLite, incluindo stale version e rollback. | CAS exigido em **toda** operação mutável; apenas uma atualização exemplar foi implementada. |
| W5 | `registerCredit`: saldo restante, retenção confirmada, recebimentos LEGADO pendentes, NF, empenho, licitação e parcela são verificados no INSERT. O teste SQL confirma zero mudança quando saldo insuficiente. | Quantidades comerciais entre itens/empenhos/compras/envios/NFs, limites em todas as rotas e testes de concorrência. |
| W6 | `web/src/r7/security.mjs`: JWT RS256 WebCrypto com signature/JWKS, issuer/audience/exp/nbf/sub; chave remota obtida somente do domínio Cloudflare Access configurado; consulta D1 de usuário e papel/empresa ativos; `CONSULTA` não escreve e importação LEGADO permanece negada. | Reauditoria criptográfica independente do verificador, testes reais HTTP no Worker workerd, integração com Access, allow-list/ACL por registro, proteção CSRF e configuração HML/PROD. Não publicar rotas prematuramente. |
| W7 | `web/src/r7/documents.mjs`: compara hash SHA-256 **dos bytes lidos do objeto** com tamanho esperado, em fixture R2 sintética, escopo `empresa_id` no prefixo da chave; nega arquivos acima do limite da rotina e expurgo. | Upload R2 real, relação dono→documento/ACL, objetos grandes, Google Drive, sobreposição 30 dias, backup **restaurado e comprovado**, retenção 24 meses, falhas/retries e download autorizado. |

### Código e testes da rodada

- `migrations/0005_ddl_v1r_r7_w1.sql`: dois novos triggers, sem novas tabelas/índices/views.
- `web/src/r7/security.mjs`, `web/src/r7/domain.mjs`, `web/src/r7/documents.mjs`: módulos **isolados do Worker público**. Nunca confiar em claims antes de checar assinatura.
- `web/tests/r7-security-domain.test.mjs`: **28** casos Node (verificação de JWT, política, transação, CAS, recorrência e hash R2 sintético).
- `tests/test_ddl_v1_r7_worker.py`: **12** regressões SQLite reais W1, incluindo estorno liberando referência e duplicatas históricas.
- `tools/emit-r7-sql-fixtures.mjs` e `tests/test_r7_worker_statements.py`: **9** cenários executam no SQLite o SQL produzido pelos próprios serviços Worker, sem duplicar as queries em Python; testam registro financeiro, rollback do journal, saldo, CAS, isolamento de empresa e bloqueio de legado não conciliado.
- `tests/test_ddl_v1.py` carrega a quinta migration; esquema completo **43 tabelas, 54 índices explícitos, 205 triggers, 4 views**. Testes físicos SQLite: **304** (283 anteriores + 12 W1 + 9 de SQL do serviço); além de Node/contexto e Wrangler local descartável.
- A [matriz 58](MATRIZ_R7_58_CONTRATOS.md) classifica os critérios de saída sem falsear o aceite: **15 evidências parciais locais; 43 pendentes; zero aprovação E2E**. Há vários testes SQLite antigos que protegem invariantes, mas não equivalem à execução dos contratos funcionais completos.

## Falhas detectadas e remediação

1. A [CI técnica inicial 42379220100](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/42379220100) passou Node+SQL base, mas não incluía ainda o ensaio SQL emitido.
2. A [CI 42379472041](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/42379472041) falhou porque o gerador Node sem Workerd não inicializou `globalThis.crypto`; corrigido com WebCrypto explícito **somente no gerador**.
3. A [CI 42379612607](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/42379612607) revelou que `identifier()` exigia comprimento 3, incompatível com identificadores do legado como `t1`; corrigido para aceitar IDs válidos curtos sem interpolação SQL, e remover `catch` que escondia falha não esperada no gerador.
4. A [CI 42379689098](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/42379689098) passou, incluindo o SQL real e o Wrangler local. Verificar **a CI do SHA final** após commits documentais.

## Gates de saída necessários

A PR #19 permanece draft e **não deve ser integrada nem aplicada remotamente como R7 completa**. O próximo incremento da mesma rodada precisa ao menos:

1. Rodar autenticação real em Worker HML **local**, sem abrir endpoints públicos; adicionar testes HTTP workerd/Miniflare com D1 e R2 locais, papéis e escopo por entidade.
2. Implementar os contratos restantes de W2/W3/W4/W5 para os **58 casos**, sobretudo limites quantitativos de empenho, compra, envio, NF e consistência de estornos e quitações.
3. Provar concorrência de referência bancária, soma de itens, pagamento e CAS em transações D1 reais com disputas; garantir replay idempotente após interrupções.
4. Integrar documentos por API autorizada e job de verificação real no R2/Drive, retenção 24 meses+30 dias, backup-restauração demonstrados e estados de falha/quarentena, sem expurgo automático.
5. Resolver o check Cloudflare **Workers Builds**, garantir configurações/segredos segregados de HML/PROD e logs sem dados financeiros pessoais, ajustar rollout e rollback.
6. Submeter o conjunto R1–R7 a **auditoria adversarial independente em SHA congelado**, corrigir achados e obter autorização humana explícita para aplicar migrations no D1 HML remoto. O D1 de homologação continua **vazio** e intocado por esta rodada.

**Migração integral de todos os registros/anexos reais Apps Script/Sheets/Drive: somente na fase final após aplicativo pronto e homologado, com reconciliação.**
