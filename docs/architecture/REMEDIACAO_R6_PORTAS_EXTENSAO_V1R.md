# R6 — Portas aditivas de extensão: identidade externa, capturas e vínculos tipados

- **Rodada:** `LICITA-ROD-20261107-019` — 07/11/2026, America/Sao_Paulo.
- **PR:** [#18](https://github.com/caiolunardi/Lunaris_Licita/pull/18), **draft**, empilhada sobre [PR #17 (R5)](https://github.com/caiolunardi/Lunaris_Licita/pull/17). R1→R6 ainda não integradas na `main`.
- **Base reproduzível:** R5 SHA `71103d76ca6d0196c2c75b30df58be2b3cbf5f9a`.
- **Evidência técnica:** [GitHub Actions 42377469553](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/42377469553), concluída com **success**: `npm run check`, 283 testes SQLite e Wrangler D1 **--local**, 0001→0002→0003→0004.
- **Veredito:** `R6_LOCAL_TESTADA_COM_RESSALVAS`, **não** `READY_PARA_D1_REMOTO`.
- **Não alterados:** `main`, Cloudflare D1 HML ou PROD, Worker publicado, R2, Drive, Sheets, Apps Script e dados reais.

## Motivação e contrato de convergência

A fonte de decisão é a [matriz de convergência Órbita](https://github.com/caiolunardi/Lunaris_Licita/blob/docs/convergencia-orbita-nucleo-v1-20261106/docs/architecture/CONVERGENCIA_ORBITA_NUCLEO_V1.md) e o plano de remediação R6 da PR de auditoria. O Órbita permanece referência de **contratos, algoritmos, testes e UX**; não constitui segunda aplicação, segundo banco, segunda autenticação nem origem operacional de dados do Licita.

**Decisão:** implementar agora somente **portas genéricas mínimas**, por migration incremental, para não tornar PNCP obrigatório em `licitacoes` nem exigir reconstrução de tabelas com CHECK de `origem_dado`. Não copiar esquemas PostgreSQL/Supabase, módulos Radar/Gabi/Agenda, autenticação, dados ou segredos do Órbita. Esta rodada não faz integração PNCP; seus dados de teste são inteiramente sintéticos.

## Contratos implementados em `0004_ddl_v1r_r6.sql`

### 1. Identidade externa diferente da chave interna

`licitacao_referencias_externas` possui `(empresa_id,provedor,referencia_externa)` **único e imutável**. `licitacoes.id` permanece a identidade interna, estável. Cadastros de licitação manuais continuam válidos sem referência PNCP/Órbita. Duas empresas podem possuir a mesma referência sem compartilhar registros; provedores diferentes podem usar o mesmo identificador de origem.

`provedor` é um namespace técnico canônico alfanumérico em maiúsculas, não um novo valor de `origem_dado`. `referencia_externa` tem formato não vazio, sem espaços externos; **normalização semântica da chave oficial é obrigação do adaptador Worker**, não uma prova do SQLite.

A referência nasce **sem licitação vinculada**. Uma vinculação posterior só é aceita após existir captura versionada e operação de intenção explícita `VINCULAR_REFERENCIA_EXTERNA` com ator identificado. A ligação é única/imutável e gera evento de auditoria. O banco verifica FKs e trilha declarada, **não** comprova identidade JWT nem se a pessoa estava autorizada. Desvinculação corretiva com revisão aditiva deve ser projetada em etapa futura; jamais usar UPDATE silencioso para substituir dono.

### 2. Proveniência, conteúdo bruto e normalização versionados

`licitacao_capturas_externas`: snapshots JSON brutos com hash SHA-256 declarado, revisão, chave idempotente por empresa, momento da captura e normalização **opcional**, com versão obrigatória quando presente. Cada captura referencia uma identidade externa na **mesma empresa**. Não existe trigger que transforme um snapshot em alteração dos campos comerciais de `licitacoes`.

**Imutabilidade absoluta da linha**: UPDATE/DELETE negados; INSERT OR REPLACE não substitui snapshot anterior nem por PK, revisão ou chave idempotente (inclusive com `recursive_triggers=OFF`). Reprocessar uma captura requer adicionar revisão/snapshot, sem apagar o bruto. Validação de SHA contra bytes e permissão de consulta/inserção ficam no futuro Worker.

### 3. Donos documentais tipados adicionais

`documento_vinculos_extensao` é um **companheiro aditivo** de `documento_vinculos`, que mantém seus onze donos e papéis originais. A extensão aceita **exatamente um dono** por vínculo, com FKs compostas de empresa:

| Dono | Papéis ativos permitidos |
| --- | --- |
| Item de licitação | `ESPECIFICACAO_ITEM`, `PROPOSTA_ITEM` |
| Cotação/preço | `COTACAO_PDF`, `MEMORIA_CALCULO` |
| Regra financeira recorrente | `CONTRATO_RECORRENCIA`, `BOLETO_MODELO` |

Um papel ativo por dono de cada tipo, com índices únicos parciais. Papéis desconhecidos históricos são preservados **somente como LEGADO inativo pendente/inconsistente**, sem se tornar ativos por reclassificação. Inativação exige operação `DESATIVAR_VINCULO_DOCUMENTO` com ator e produz evento; alteração de dono, exclusão, reativação e substituição destrutiva são proibidas.

**Recorrência não vira tarefa e não gera pagamento:** `BOLETO_MODELO` e `CONTRATO_RECORRENCIA` são opcionais. As competências mensais, títulos e anexos próprios continuam sob as regras antigas; a extensão não materializa compromissos nem muda totais.

`v_documento_vinculos_tipados` oferece consulta unificada e somente leitura aos vínculos núcleo e extensão, com `camada`, `tipo_dono` e `dono_id`. O Worker ainda deve filtrar/autorizar cada linha por `empresa_id` e papel.

## Provas de isolamento, retrocompatibilidade e CI

- `tests/test_ddl_v1_r6_extensibilidade.py`: **44 cenários** positivos/negativos cobrindo ausência PNCP, isolamento entre empresas, unicidade por provedor, referência manual, vinculação com captura e operação, chaves idempotentes, snapshots imutáveis, anti-REPLACE, três donos documentais, LEGADO desconhecido inativo e prova de não gerar títulos.
- Suítes R1–R5 preservadas. A R4 exige proteção transversal em **toda** tabela nova que tenha `empresa_id` ou `origem_dado`; a `0004` incorpora três triggers com a assinatura esperada, sem editar a `0002`.
- **Resultado físico local:** 43 tabelas STRICT, 54 índices explícitos, 203 triggers, 4 views. Total **283/283** testes SQLite, verificação Node/contexto e execução das quatro migrations no Wrangler D1 descartável, sem `--remote`.
- Falhas intermediárias foram reais e corrigidas: [run 42377354346](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/42377354346), CHECK posicionado entre colunas no CREATE TABLE; [run 42377397362](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/42377397362), guardas R4 faltantes nas tabelas novas. Nenhum teste anterior foi removido nem relaxado.

## Riscos e gates futuros

- **Sem implementação Radar/PNCP, serviço Worker ou leitura de API real.** Nenhuma atualização automática de licitação por provedor.
- Identificadores capturados e SHA são declarações armazenadas; **autenticidade, autorização e bytes** ainda são obrigações do serviço.
- A correção de um vínculo externo errado precisará de eventos aditivos/revisão específica; esta migration não finge resolver reconciliação de identidade duplicada.
- Nomes e papéis desta extensão são contratos para evolução, sujeitos à reauditoria independente (incluindo colisão semântica de normalizadores e correções aditivas).
- **R7, W1–W7, 58 contratos funcionais, concorrência/CAS, Worker Access JWT, backup e restauração, R2/Drive, retenção 24 meses+30 dias e Workers Builds** permanecem pendentes.
- D1 remoto de homologação só após reauditoria independente do SHA consolidado, correções de bloqueantes, plano de rollback e aprovação humana expressa. Migração **integral** de registros e anexos reais do Apps Script/Sheets/Drive é última fase, após aplicativo pronto e homologado.
