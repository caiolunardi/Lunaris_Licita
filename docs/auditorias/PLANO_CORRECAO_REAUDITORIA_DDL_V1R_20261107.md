# Plano de remediação pós-reauditoria — DDL V1-R

> **Estado:** `PLANO_APROVAVEL_NAO_EXECUTADO`, sem SQL alterado. Fonte primária: [parecer externo integral](PARECER_REAUDITORIA_EXTERNA_DDL_V1R_PR9_1554b5e.md), SHA auditado `1554b5e4ed9f4d0952123225618db40dd2ab769f`. Ver [manifesto de evidências](MANIFESTO_PROVAS_DDL_V1R_1554b5e.md).
>
> Não aplicar a migration `0001` no D1 remoto, inclusive homologação. Não fazer merge da PR #9 para `main` até revisão das correções. A PR #10 (convergência Órbita) **não autoriza** flexibilização desses gates.

## Resultado recebido

- Dos 12 achados A01–A12 anteriores: **6 corrigidos**, **5 parcialmente corrigidos**, **1 ainda presente (A06)**.
- **19 novos achados:** 6 altos (N01–N06), 10 médios (N07–N16), 3 baixos (N17–N19).
- **7 obrigações do Worker** (W1–W7), cuja ausência não deve ser vendida como correção já feita no SQL.
- Regras de produto 1–3 preservadas: fornecedor avulso sem compra, compra válida quando referenciada, contas recorrentes com anexo opcional. Regra 4 (legado completo) **não atendida**; regra 5 (extensão Órbita) parcialmente atendida.
- `Workers Builds` do SHA auditado: falha distinta da CI do GitHub; diagnóstico de logs ainda pendente.

## Rodadas de correção sugeridas

| Ordem | Objetivo | IDs | Critérios verificáveis |
| --- | --- | --- | --- |
| **R1 — Preservação documental** | Impedir perda, falsa comprovação e expurgo prematuro | **A06, N04, N05, N06**, avaliar N19 | Toda versão, inclusive LEGADO, inicia em estado pendente auditável; nenhuma transferência nasce arquivada; relógio confiável do banco inicia os 30 dias; UPDATE/DELETE de identidade, cópias e bloqueios seguem guardas; status de Drive e checksum conferidos por serviço, nunca por input do cliente |
| **R2 — Fidelidade ao Apps Script** | Garantir estados históricos importáveis sem falsificação | **N01, N02, N14** | Parcela substituída/cancelada e ativa com mesmo número coexistem sem duas parcelas *ativas* duplicadas; boleto LEGADO vinculado a compra CANCELADA migra em conferência, sem alterar compra para CONFIRMADA; crédito legado com encerramento histórico importa conservando fato e validação posterior documentada |
| **R3 — Integridade de novos dados** | CHECK/UNIQUE e alterações em cascata sem bypass | **N03, N15, A08 parcial** | Registros NATIVO não escapam por `conferencia=PENDENTE`; NF/item/compra inválidos são recusados; operação que torna pai inválido após evento financeiro é negada. Exceção legado pendente é explícita e restrita |
| **R4 — Propriedade e imutabilidade** | Impedir reclassificação, reatribuição e perda de história | **N07, N08, N09, N10, N11** e A04/A10 parciais | Chave R2 globalmente única e escopada de forma segura, identificador Drive coerente; `empresa_id` imutável; `origem_dado` imutável; título pago preserva campos econômicos e competência; DELETE financeiro/comercial bloqueado; dados legados não são apagados |
| **R5 — Consultas, ciclos e higiene** | Evitar projeção de saldo falso e ciclos temporalmente inconsistentes | **N12, N13, N16, N17, N18, N19** e A03/A12 parciais | Views distinguem CONFIRMACAO_PENDENTE/CANCELADA/LEGADO; ciclo novo não precede reabertura; uma quitação administrativa ativa para qualquer origem; motivo e ator/proveniência com trilha legítima; retenção consistente com último encerramento |
| **R6 — Extensibilidade e produto** | Manter portas Órbita sem contaminar o núcleo | Regra 5, N07/N10 e revisão de tipos | Origem externa PNCP/Órbita tem identidade externa e proveniência próprias; `origem_dado` NÃO é forçado a `ORBITA` mediante mudança massiva do CHECK; papéis documentais e dono da recorrência modelados com versionamento e migração **aditiva**, sem copiar todo o banco do Órbita |
| **R7 — Integração segura** | Verificar Worker, teste de concorrência e construção Cloudflare | **W1–W7** | Autorizações JWT por empresa/papel, CAS, idempotência, limites quantitativos em transação, calendário recorrente, cópia R2/Drive e backup/restauração; diagnóstico do check Workers Builds |

## Decisões técnicas que exigem cuidado

**Não criar exceção universal `LEGADO` que ignore integridade.** O dado histórico incompatível deve entrar em estado `PENDENTE_CONFERENCIA`, preservar os valores originais e manter vínculos reais conhecidos; sua falta de confirmação não autoriza `ARQUIVADO`, pagamento duplicado, perda de anexo ou manipulação de empresa.

**N01:** o índice de parcelas deve considerar substituição legítima, mas não permitir duas parcelas simultaneamente ativas. Validar com histórico de parcela “substituída” e rastrear qual linha a substituiu.

**N14:** a correção de conferência em evento append-only exige decisão de modelo: tabela separada de atestados/reconciliação é preferível a reescrever crédito bancário histórico. O auditor propõe transição controlada, mas precisamos respeitar a decisão de *fatos imutáveis* da DDL.

**N04:** não basta validar `verificado_em` como ISO. O marco de início da janela precisa ser gerado pelo servidor/banco na transição efetiva; não aceitar datas retroativas no request. O disparo para exclusão R2 requer 30 dias transcorridos, destino Drive lido e verificado, proteção legal e backup independente.

**N05/N06:** checks e triggers do D1 são barreira complementar; se um Worker puder apagar diretamente a chave R2 sem respeitar o journal, o banco sozinho não impede perda. Projetar API de exclusão única, autorização, outbox e logs.

**N07:** chave privada de R2 é um caminho global do bucket; comparar apenas `empresa_id` num índice não evita duas empresas apontarem ao mesmo objeto. Decidir política de namespace pela empresa, compatível com cópias migradas de Drive sem fabricar IDs.

**N03:** regra nativa validada deve valer mesmo quando `conferencia` está pendente; a flexibilização é reservada ao histórico com origem, razão e plano de regularização.

**Regra 5/Órbita:** manter `licitacoes.id` estável e sem origem PNCP obrigatória; identidade externa em tabela futura com UNIQUE `(empresa, provedor, referência)`, snapshots brutos e normalizados e dados verificados manualmente preservados. Não transplantar Next.js/Supabase nem as dezenas de tabelas do Órbita.

## Provas de saída obrigatórias

1. Para **cada N01–N19 e cada A01–A12**, ao menos um caso negativo que deve ser recusado e um positivo legítimo. A correção de um defeito não pode eliminar boleto avulso, conta recorrente sem PDF, parcela substituída ou histórico após encerramento.
2. Executar testes antigos (101) **atualizados** para regras corrigidas, mais provas do ZIP do auditor **invertidas para rejeição do inválido**. Não manter testes que exigem unicidade incondicional de parcela nem teste de 30 dias com datas de 2024 aceitas como tempo real.
3. Provar reprodutibilidade no SQLite e Wrangler D1 **local descartável**. Não usar `--remote`; confirmar chaves estrangeiras, trigramas, índices, limites e rollback com operação inválida.
4. Revisar novamente com **revisor distinto** sobre SHA de remediação congelado. Não confundir a revisão independente anterior (reprovada) com aprovação de nova versão.
5. Antes de liberação remota, resolver `Workers Builds: failure`, planejar backup/rollback, autorizar expressamente a implantação em D1 HML vazio e nunca conectar HML ao Worker PROD.
6. **Migração integral real** de Sheets, documentos Drive e anexos R2 continua **fase final** depois de app concluído, com inventário e reconciliação de 100%.

## Restrição desta rodada

Apenas **registro do parecer e planejamento de correção**. Não modifica `migrations/0001_ddl_v1.sql`, testes, APIs, bucket R2, Worker, D1 de HML, Drive nem dados legados. Esta lista não significa que o parecer tenha sido reexecutado independentemente pelo receptor.
