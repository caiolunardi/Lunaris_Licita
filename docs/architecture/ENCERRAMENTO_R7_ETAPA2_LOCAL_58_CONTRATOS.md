# R7 — encerramento da etapa 2 de 6: 58 contratos cobertos no escopo funcional local

**Rodada de continuidade:** `LICITA-ROD-20261107-020` · **corte:** 07/11/2026 (America/Sao_Paulo). [PR #19](https://github.com/caiolunardi/Lunaris_Licita/pull/19), draft sobre R6, sem merge.

## Veredito delimitado

**`ETAPA_2_COBERTURA_FUNCIONAL_LOCAL_CONCLUIDA`** — os **43 contratos negativos + 15 positivos = 58 IDs** possuem ensaios funcionais nomeados em Workerd/Miniflare com D1/R2 locais ou adaptadores sintéticos, em conjunto com regressões SQLite STRICT/Node e uma verificação automatizada de correspondência entre especificação, matriz e nomes de testes. **Não declarar `APROVADO_E2E` para nenhum contrato**: as integrações externas e a migração de dados reais permanecem separadas.

**Última execução técnica antes deste documento:** [execução 42399815450](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/42399815450): SUCCESS, com **342 casos SQLite**, **113 casos Node** e **115 casos HTTP integrados Workerd**. Também passou aplicação sequencial das migrations `0001`–`0011` pelo Wrangler D1 `--local` descartável; **46 tabelas, 55 índices explícitos, 244 triggers e 4 views**. Validar sempre a CI do SHA documental final antes de integrar qualquer PR.

A [matriz individual dos 58](MATRIZ_R7_58_CONTRATOS.md) documenta cenário e prova de cada ID, com estado **58 `WORKERD_LOCAL` / 0 `PARCIAL_LOCAL` / 0 `APROVADO_E2E`**. O verificador `web/tests/r7-e2-coverage-contracts.test.mjs` verifica 58 IDs únicos em relação à fonte normativa, exige ao menos um teste nomeado por ID e compara o dicionário versionado de 350 campos à matriz original. **A correspondência automatizada de nomes não substitui a prova executável**, que a CI roda separadamente.

## Funcionalidade local encerrada nesta etapa

1. **Licitações e cadeia comercial:** decisão por item, quantidade ganha, empenho, compra, remessa, aceite/recusa motivada, NF/parcelas, concorrência entre compradores e notas, retificação fiscal com novo documento sem alterar histórico; impossibilidade de modificar um item já empenhado; ciclos de encerramento/reabertura com ADMIN/motivo e preservação de marcos.
2. **Financeiro:** créditos com saldos e retenção conferida em comprovante da conta específica; atestado físico obrigatório em `NATIVO` mesmo por SQL direto; baixa, desfazimento sem movimentação negativa no banco, estorno que espelha data/valor/retencão do crédito original, revisão e cancelamento com CAS, replays e erros sem diário órfão. Parcelas duplicadas/quantidade excedente são rejeitadas pela DDL e serviço.
3. **Recorrências:** competência única após replay/cancelamento, calendário civil dia 29/30/31 em ano comum/bissexto, virada dezembro/janeiro, revisão sem reescrever título emitido, encerramento programado e projeção mensal sem contar regra e título duas vezes; períodos consultados não alteram datas gravadas. Primeiro mês pode ter arquivo sem copiar o arquivo para os seguintes.
4. **Documentos:** dono/papel por empresa, upload e leitura R2 local com SHA-256/tamanho, falha de R2 sem D1 marcado como validado, versões históricas imutáveis com CAS, download com leitura autenticada por empresa, proibição de excluir R2 antes do prazo ou sem prova; elegibilidade de retenção baseada em D1, não em contagens fornecidas pelo cliente.
5. **Retenção/arquivo:** limite de 24 meses desde **último** encerramento comercial com hora e milissegundos preservados; reset após reabertura; boleto fornecedor aberto, saldo a receber, bloqueio legal, 30 dias de sobreposição, Drive e backup com restauração no adaptador testado. A API expõe **somente resultado para revisão humana**; nunca executa `delete` de R2. Datas civis impossíveis e comprovações futuras não passam.
6. **Access, autoria e idempotência:** JWT RS256 validado, sessão vinculada a papel e empresa por D1, rejeição de conta/membership inativos e de campos `empresa_id`/`ator_id`/`origem_dado` forjados; mesma operação repetida faz replay, hash diferente falha, corridas em D1 não duplicam efeitos.
7. **Notificações:** outbox D1 local com `RESERVADO → INCERTO → ENVIADO`; timeout do adaptador antes da confirmação mantém `INCERTO` e **não** reenvia automaticamente. Apenas adaptador de envio em memória; nenhuma mensagem real saiu.
8. **Legado/MIG01–04:** reconciliador local e ledger de **dry-run exclusivamente sintético**, rejeitando IDs duplicados, fórmulas, datas inválidas, URL inacessível, hash divergente, duplicação de versão, perda de linhas e alterações indevidas. A lista fixa dos **350 nomes reais do contrato de esquema** é confrontada com a matriz versionada, e não aceita simples declaração `fieldsMapped=350` sem a relação completa.

## Defeitos reais detectados e resolvidos

- Padrão `GLOB` temporal extenso da R5 incompatível com Workerd/Miniflare: substituído na migration `0011` e integrado nos três runners locais, sem liberar datas inválidas.
- Variável `cicloId` incorreta no diário da reabertura, substituída pela variável correta `cycleId`.
- **Calendário de retenção descartava a hora e os milissegundos** ao calcular `+24 meses`: corrigido em `retention.mjs`, com testes nos limites exatos e após novo fechamento.
- Datas ISO impossíveis normalizadas pelo JavaScript ou atestados de Drive/backup no futuro: agora rejeitados.
- Provas que apenas alegavam `350/350` sem conferir os 350 campos individuais, sem distinguir duas versões do mesmo arquivo ou sem validar o hash do destino: endurecidas e testadas.
- Fixtures que confundiam falha de tamanho de R2 com falha de SHA, versão de título alterada ou documento de outra empresa: corrigidas para alcançar a guarda efetivamente pretendida.

## Limites que NÃO são encerrados pela etapa 2

- **Etapa 3:** autorização granular por entidade, revogação e sessões reais de Cloudflare Access, concorrência adversarial ampliada e controle de ações sensíveis.
- **Etapa 4:** Google Drive real, restauração comprovada de backup independente em infraestrutura distinta, recuperação de arquivo grande/streaming e política de transferência/retencão 24 meses + 30 dias em infraestrutura real. Nenhuma exclusão R2 está habilitada.
- **Etapa 5:** bindings, Workers Builds, runtime/deploy e validação em ambiente de homologação mediante autorização própria.
- **Etapa 6:** auditoria adversarial externa da pilha empilhada R1–R7; nenhum resultado local substitui esse parecer.
- **Migração histórica real FINAL:** somente depois de aplicativo completo e homologado e com autorização explícita; o ensaio `MIG01–04` **não importa registros, não baixa documentos reais e não aprova cutover**. Preservar a integridade integral das linhas, anexos, precisão e provenance é obrigação de liberação.

**Gates de segurança inalterados:** `READY_PARA_D1_REMOTO=NO`, PR #19 **draft**, `main` intocada, Worker publicado continua bootstrap sem API R7, zero escrita em D1 HML/PROD ou R2/Drive/Sheets/Apps Script reais, zero deploy, zero merge e zero migração histórica.
