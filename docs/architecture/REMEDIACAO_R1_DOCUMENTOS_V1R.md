# R1 — Remediação de segurança documental da DDL V1-R

**Rodada:** `LICITA-ROD-20261107-014` · **Implementação:** [PR #12](https://github.com/caiolunardi/Lunaris_Licita/pull/12), empilhada sobre a PR #9 · **Estado:** `TESTADA_LOCALMENTE_COM_RESSALVAS`.

> **Não aprova execução em D1 remoto, R2 ou Drive.** Esta rodada trata A06, N04, N05 e N06 da [reauditoria externa](https://github.com/caiolunardi/Lunaris_Licita/pull/11). O responsável aprovou explicitamente a R1. Outras falhas N01–N19 permanecem; o Worker e os 58 contratos funcionais ainda não existem. O Apps Script permanece operacional.

## Revisão de ameaças → correções

| Cenário adversarial | Barreira no SQLite | Evidência |
| --- | --- | --- |
| **A06 / N06:** inserir transferência `LEGADO` diretamente `ARQUIVADO`, com Drive pendente | Toda transferência, qualquer `origem_dado`, deve nascer `PENDENTE`; só transições sequenciais validadas alcançam sobreposição/arquivo | `test_r1_legado_transferencia_arquivada_rejeitada_e_original_preservado`; `test_r1_arquivo_legado_nao_pode_iniciar_direto_na_sobreposicao` |
| **N06:** versão `LEGADO` nasce `VERIFICADO` sem bytes/hash | Qualquer versão nasce `PENDENTE`; localização `LEGADO` também nasce `PENDENTE`. Original `VERIFICADO`/`ARQUIVADO` é preservado em coluna *original_legado*, **não reinterpretado como prova** | `test_r1_legado_versao_nao_nasce_verificada`; `test_r1_localizacao_legada_precisa_conferencia_real` |
| **N04:** informar `verificado_em=2000-01-01` e expurgar R2 no mesmo minuto | O próprio SQLite grava `sobreposicao_iniciada_em`, `verificado_em` e data indicativa `prazo_sobreposicao_em` no evento `VALIDANDO → SOBREPOSICAO_30_DIAS`. O gate de arquivo e exclusão consulta `unixepoch('now')-unixepoch(inicio)>=2592000`: **30 dias de 24h**, não arredondamento de data civil nem timestamp do request | `test_r1_relogio_comeca_no_banco_e_nao_em_data_do_cliente`; `test_r1_prazo_nao_pode_ser_retroativo`; fluxo positivo com relógio **somente de teste** em `test_A06_ciclo_r2_drive_verificado_com_30_dias` |
| **N05:** bloqueio importado de LEGADO com `liberado_em` histórico passa por liberação sem conferência | Todo bloqueio nasce ativo; liberação originalmente alegada pelo sistema antigo fica em `liberado_legado_original_em` e `liberado_por_original_legado`, sem desativar a proteção. Liberação operacional posterior exige responsável e mantém histórico | `test_r1_bloqueio_requer_responsavel_na_liberacao` |
| **N05:** `DELETE` da única localização ou do bloqueio legal, ou `UPDATE` trocando a chave do arquivo | `BEFORE DELETE` nega remoção física de localizações, transferências e bloqueios; identidade de localização e origem histórica é congelada, assim como identidade/release do bloqueio. Mudanças de estado passam por transições limitadas | `test_r1_nao_deletar_qualquer_localizacao`; `test_r1_localizacao_verificada_tem_identidade_congelada`; `test_r1_bloqueio_nao_e_deletavel_nem_reapontavel` |
| **N05:** excluir R2 sem arquivo pronto | Status `EXCLUIDO` para R2 requer transferência `ARQUIVADO`, Drive `VERIFICADO` da mesma versão/empresa, SHA-256 e tamanho iguais, janela vencida, nenhum bloqueio ativo e atestado de backup independente | `test_r1_nao_excluir_r2_com_destino_drive_valido_sem_transferencia`; `test_r1_arquivamento_imediato_com_backup_sintetico_e_negado` |
| **N05:** excluir Drive final | Não existe fluxo autorizado de expurgo Drive na V1. Atualização para `EXCLUIDO` é **rejeitada** | `test_r1_drive_nao_pode_ser_logicamente_excluido` |
| **Risco relacionado N19:** única localização desaparece | Se a última cópia `VERIFICADO` passa a `AUSENTE/INCONSISTENTE`, a versão deixa de ser indicada como íntegra e marca `INCONSISTENTE` com evento no banco | `test_r1_perda_da_ultima_copia_marca_versao_inconsistente` |

O esquema mantém **39 tabelas, 47 índices explícitos, 3 views** e agora **47 triggers**, incluindo as guardas documentais. Foram adicionados campos de evidência em `documento_transferencias` e campos de origem em `documento_versoes` / `documento_localizacoes`. O número de tabelas não aumentou. A migration `0001` pôde ser alterada apenas porque ainda **não foi aplicada ao D1 remoto**, conforme estado registrado.

## Contrato temporal e de evidência

1. Destino Drive verificado e origem R2 verificada: ambas devem corresponder à versão por SHA-256 e tamanho. O status na tabela é um **atestado fornecido pelo serviço**, não uma leitura feita pelo SQLite.
2. Transição efetiva para `SOBREPOSICAO_30_DIAS` gera marco UTC do **banco**. Datas anteriores vindas do legado são preservadas como metadados históricos, sem acelerar o cronômetro.
3. Atestado de backup independente inclui `backup_independente_ref`, `backup_independente_sha256` (igual à versão) e `backup_verificado_em`, preenchidos uma vez e depois imutáveis. **Somente o Worker futuro** poderá confirmar que o backup é independente e restaurável; uma string não prova um backup.
4. Após 30 dias reais, sem bloqueio, a transferência pode alcançar `ARQUIVADO` e permitir marcar a origem R2 como `EXCLUIDO` no **catálogo**. **Isso não executa exclusão física no bucket**. A exclusão efetiva será uma ação única de serviço, fail-closed, comprovando destino e backup *novamente*.
5. O prazo de **24 meses do último encerramento válido da licitação** e a ausência de pendências comerciais/legais permanecem condição prévia obrigatória do **job do Worker**, **não implementada nesta R1**. Contas `DIVERSO` sem licitação não herdam expurgo automático.

## Fluxo histórico

Nunca converter automaticamente "Drive VERIFICADO" escrito no Apps Script em "Drive VERIFICADO" auditado pelo novo sistema. Guardar alegação em `status_legado_original` / `estado_legado_original` / `verificado_legado_original_em`, mantendo estado operacional `PENDENTE`, e conferir com bytes reais posteriormente. Dados históricos desconhecidos permanecem `NULL`; o snapshot de origem da migração continua requisito para reconciliação de 100% no final. A R1 **não lê nem importa** planilhas reais.

## Testes e limite do parecer

- [`tests/test_ddl_v1_r1_documentos.py`](../../tests/test_ddl_v1_r1_documentos.py): **21** cenários adicionais de documento, LEGADO, imutabilidade, janela real, sobreposição, cópias e bloqueio.
- [Regressões A06 atualizadas](../../tests/test_ddl_v1_regressoes_auditoria.py): exercício negativo de timestamp retroativo, tempo insuficiente e bloqueio; fluxo positivo sob função de relógio **simulada apenas na conexão de testes**, não mecanismo de produção.
- Suítes preexistentes: 8 + 61 + 15 + 17, total **122** casos SQLite, mais `npm run check` e smoke Wrangler `--local`.
- [CI de referência](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/42334528080): todas as suítes e Wrangler D1 local aprovados **após o último ajuste de imutabilidade de metadados LEGADO**. Revalidar no último SHA do checkpoint documental antes de considerar a PR pronta.

### Não comprovado

- Recuperação de bytes R2/Drive, permissão por empresa, prova de backup restaurável/independente e sua verificação por quem realiza a exclusão.
- Política operacional de 24 meses, avisos de bloqueio, tarefas assíncronas, eventos com ator autenticado, restauração de desastre e retries após falhas externas.
- Correção de **N01, N02, N03 e N07–N18**, bem como A03/A04/A08/A10/A12 parcialmente resolvidos. **N19 só recebe mitigação parcial nesta etapa.**
- Aplicação no D1 remoto; efeitos sobre dados reais; reauditoria independente da **nova** PR #12.

**Veredito local da R1:** `R1_IMPLEMENTADA_E_TESTADA_LOCALMENTE_COM_RESSALVAS`. A PR continua em **draft**, sem merge e sem deploy. A próxima correção de maior impacto é **R2 — fidelidade histórica** (N01/N02/N14), seguida das demais rodadas e nova auditoria independente.
