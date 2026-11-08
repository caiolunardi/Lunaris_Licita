# Proposta v0.1 — Modelo relacional D1 + armazenamento R2/Drive

> **DOCUMENTO PRELIMINAR SUPERADO:** a referência atual para revisão é [Modelo Relacional Candidato v1](MODELO_RELACIONAL_CANDIDATO_V1.md), acompanhado da [Matriz 350/350](MATRIZ_COBERTURA_LEGADO_V1.md) e [Contratos de Teste](CONTRATOS_TESTES_RELACIONAIS_V1.md). Preservado como histórico de decisões; quando houver diferença, prevalece o modelo v1 candidato, ainda sujeito a aceite.

> **Estado: PROPOSTA PARA DISCUSSÃO.** O responsável criou **apenas um D1 vazio de homologação** (`lunaris-licita-hml`), conforme captura de 06/11/2026: 0 tabelas, 0 consultas e 0 linhas lidas/gravadas. **Nenhuma tabela, bucket R2, binding, importação ou alteração de dados reais foi executada neste escopo.** Este documento NÃO é SQL executável nem autoriza provisionamento adicional.
>
> Fonte de leitura: código legado preservado em `historico/apps-script-v0.7.0/`, com referência à base `bb494f88d55224b294c3eeacef1848be5a2f5664`; modelagem iniciada em 06/11/2026. Não foi feita leitura dos valores reais de Google Sheets/Drive em produção.

## 1. Diretrizes

1. Preservar sem perda as **sete etapas** de `Licitacoes → Empenhos → Compras → Envios → NotasFiscais → Boletos/Contas → Recebimentos` e seus itens; não presumir relação um-para-um.
2. Migrar o modelo, **não** copiar a estrutura física das abas. O esquema legado documenta **20 tabelas/338 campos** na versão 4; `NotificacoesEnvios` é uma estrutura técnica adicional fora desse inventário central.
3. Armazenar **dados e metadados no D1**; **PDF, XML, imagem e comprovantes no R2 privado**, sem BLOB/base64 no banco, com referências estáveis e autorização no Worker.
4. Arquivar para Google Drive **após 24 meses de encerramento efetivo, sem pendências, bloqueios ou falta de backup**; manter 30 dias de sobreposição e confirmar hash e disponibilidade antes de apagar cópia R2.
5. Preservar ids existentes, distinguir ausência (`NULL`) de valor zero, dinheiro em **centavos INTEGER**, quantidades em **milésimos INTEGER**, competência `YYYY-MM` e datas civis `YYYY-MM-DD` no fuso lógico `America/Sao_Paulo`; instantes em UTC. Regra de arredondamento do motor de preços não pode regredir.
6. `version INTEGER` para controle de concorrência; chaves e constraints `UNIQUE`, `CHECK` e `FOREIGN KEY ... ON DELETE RESTRICT`; auditoria append-only. Não inferir vínculos por nome, valor ou data.
7. Proteger operações com autenticação Cloudflare Access **e autorização no Worker**. O login externo não substitui validação de ator, tenant e ação.
8. Endpoints públicos e jobs de arquivo **fail-closed**: inconsistência bloqueia escrita/arquivamento; registrar pendência recuperável, nunca apagar para obter sucesso falso.
9. **Migração integral obrigatória, mas somente na fase final**: a versão nova precisa preservar todos os registros reais das planilhas e todos os anexos do sistema Apps Script/Drive, com continuidade de IDs, vínculos, históricos e acesso. Preparar compatibilidade e testes antes, porém não importar produção até app pronto e homologado. Ver [plano de migração integral](../migration/PLANO_MIGRACAO_INTEGRAL_LEGADO_V0_1.md).

## 2. Inventário das capacidades efetivamente codificadas

| Módulo legado | Fonte do comportamento | Consequência no modelo |
| --- | --- | --- |
| Esquema/inicialização | `appsscript/Esquema.gs`, `Inicializacao.gs` | IDs, versões, 20 entidades centrais; histórico não é dado de produção confirmado |
| Processo e itens | `CatalogoOperacional.gs`, `FluxoOperacional.gs`, `ValidacaoFluxo.gs` | Lotes e itens, saldos, snapshots, estados de documentos e vedações |
| Despesas | `Boletos.gs` | FORNECEDOR vs DIVERSO, compra opcional, valor nominal separado do pagamento, data efetiva e comprovante |
| Recorrências | `Recorrencias.gs` | Uma regra gera um título por competência; par único; não somar regra com títulos |
| Financeiro de entrada | `Financeiro.gs` | Parcelas, créditos parciais, retenções confirmadas, estorno integral do original, encerramento |
| Cotações | `Precificacao.gs`, `PrecificacaoMotor.gs` | Histórico imutável com entrada/resultado versionado e cálculos exatos |
| Arquivos/retomada | `DocumentosEVinculos.gs`, `Operacoes.gs` | Mídia versionada, referência estável, idempotência e recuperação de efeitos externos |
| Alertas | `Notificacoes.gs` | Preferências e diário técnico, deduplicação por dia/horário/destinatário, estados incertos |
| Contratos de regressão | `tests/etapa1.test.cjs`, `etapa2`, `etapa3`, `boletos-diversos`, `recorrencias`, `notificacoes`, `precificacao`, `comprovantes-boletos` | Cenários de equivalência para a migração |

**Status de autoridade:** as funcionalidades listadas são verificáveis em **código e testes legados**, não equivalem a certificação de implantação real ou a prova de que todas as abas estão povoadas no Google Sheets.

## 3. Catálogo proposto de tabelas

### 3.1 Identidade e cadastros

| Tabela (proposta) | Identidade e vínculos | Papel |
| --- | --- | --- |
| `empresas` | `id` | Titular operacional. Inicialmente 1 empresa; preparada para separação de dados por empresa |
| `usuarios` | `id`, `access_subject`, `email` | Identidade do Cloudflare Access verificada no Worker |
| `usuarios_empresas` | `usuario_id` + `empresa_id` únicos | Autorização e papel (ex.: administrador, operador, consulta); não se basear só no e-mail |
| `orgaos` | `id`, `empresa_id` | Nome, CNPJ, UASG, contatos, endereço sugerido e ativo |
| `fornecedores` | `id`, `empresa_id` | Identidade estável, nome original, CNPJ, contatos e ativo; legado ambíguo requer revisão |

**Discussão de escopo:** a única empresa atual permitiria simplificar o primeiro release, mas não se deve espalhar pressupostos implícitos de usuário único.

### 3.2 Fluxo comercial — dez entidades

| Tabela | Pai/vínculo | Campos e cuidados relevantes |
| --- | --- | --- |
| `licitacoes` | `empresa_id`, `orgao_id` | Número/ano/modalidade/objeto/portal, decisão e fase, datas de disputa, fechamento efetivo/reabertura, justificativa, versão |
| `licitacao_itens` | `licitacao_id` | Lote, número, especificação exigida/ofertada, quantidade prevista/ganha, preços estimados/proposta/final, resultado individual |
| `empenhos` | `licitacao_id` | Número/ano, recebimento, entrega e prazo confirmados, valor do documento e situação |
| `empenho_itens` | `empenho_id`, `licitacao_item_id` | Snapshot do comprometido, quantidade e preço de venda, sem reescrever proposta histórica |
| `compras` | `empenho_id`, `fornecedor_id` | Pedido, data, frete, custos, condição de pagamento e situação |
| `compra_itens` | `compra_id`, `empenho_item_id` | Produtos realmente adquiridos, quantidade, custo unitário e justificativa de divergência |
| `envios` | `empenho_id` | Remessa, rastreio, despacho, entrega, destino, ocorrência e resolução |
| `envio_itens` | `envio_id`, `compra_item_id` | Quantidade enviada, aceita, recusada e justificativa; não presumir aceite integral |
| `notas_fiscais` | `empenho_id` | NF de **venda ao órgão** (não NF do fornecedor), número/série/chave, emissão/apresentação, valor, estado e prazo |
| `nota_fiscal_itens` | `nota_fiscal_id`, `empenho_item_id` | Quantidade/preço faturado, conservação do valor e vínculo ao empenho |

**Invariantes:** um órgão pode ter muitas licitações; uma licitação pode ter muitos itens e empenhos; empenho pode ter muitas compras, envios e NFs. Itens de compra, envio e NF só podem consumir quantidades do vínculo correto e até o saldo permitido. NF pode preceder entrega. Conservam-se valores e especificações já comprometidos.

### 3.3 Financeiro e precificação

| Tabela | Vínculos e regra |
| --- | --- |
| `titulos_pagar` | Substitui a aba Boletos semanticamente; `tipo=FORNECEDOR|DIVERSO`; `compra_id`/ `fornecedor_id` opcionais e vedados em DIVERSO; `recorrencia_id` e `competencia` opcionais; nominal, vencimento, beneficiário/categoria, observações, cancelamento e revisão |
| `pagamentos_titulo` | Histórico explícito de **quitação integral informada** e de sua correção, com valor efetivamente pago, data, responsável, operação e comprovante. Legado pago com valor/data desconhecidos NÃO vira pagamento inventado; pagamentos parciais permanecem fora do contrato inicial |
| `recorrencias` | Regra mensal da conta DIVERSO, dia 1–31, primeiro vencimento, último mês inclusivo, valor corrente, status e revisão |
| `recorrencia_revisoes` | Mudanças de valor/vigência com `vigente_a_partir`, antes/depois e ator, sem reescrever meses já pagos; mecanismo derivado da regra existente, sujeito a revisão |
| `contas_receber` | NF de venda + parcela numerada única, valor bruto, retenção **prevista**, vencimento e ajustes |
| `recebimentos` | Crédito efetivo ou estorno integral (`estorno_de_id` do mesmo título), valor creditado + retenção **confirmada**, data real, conta destino, motivo e comprovante |
| `cotacoes_precos` | Snapshot **imutável** de premissas, motor/versão, resultado financeiro, origem opcional, licitação/item opcionais, criador e data |

**Regras centrais:**

- `UNIQUE (recorrencia_id, competencia)` em títulos recorrentes, inclusive cancelados. Preservar `BoletoID` determinístico existente quando importado.
- O valor da **regra** recorrente nunca entra no somatório financeiro; apenas os títulos materializados entram. O sistema deve permitir projeção futura sem duplicação e sem somas provisórias após falha.
- A conta DIVERSO pode nascer **sem PDF**; boleto FORNECEDOR, no contrato atual, exige documento na confirmação. Se um título mensal tiver arquivo, ele pertence à competência específica — não é repetido automaticamente em todos os meses.
- O nominal de um título e o valor real quitado são distintos. Não somar compra e título como duas saídas; não somar nota fiscal, parcela e crédito como três receitas.
- A liquidação da parcela considera **crédito + retenção confirmada − estornos**. Retenção prevista é apenas estimativa, nunca crédito.
- Estorno preserva o recebimento original, com valores/data idênticos; impede segundo estorno do mesmo registro. Vencimento sem previsão é válido com justificativa.
- Cotação deve preservar a memória matemática e recalcular no backend antes de gravar; não confiar no cálculo do navegador.

### 3.4 Documentos e armazenamento — modelo independente de provedor

| Tabela | Conteúdo |
| --- | --- |
| `documentos` | Identidade lógica do documento, tipo, título, estado, data/criador; não é URL de arquivo |
| `documento_versoes` | Versão imutável do conteúdo: nome original, MIME, tamanho, SHA-256, data, uploader; preserva substituições e comprovantes anteriores |
| `documento_vinculos` | Liga documento/versão à entidade: licitação, empenho, compra, envio, NF, título a pagar, recebimento ou cotação; garantir FKs por colunas tipadas (ou tabelas de vínculo por tipo), **não** texto `entity_type/entity_id` sem validação |
| `documento_localizacoes` | Uma ou mais cópias por versão: provedor `R2` ou `GOOGLE_DRIVE`, chave privada/ID remoto, integridade, estado, datas; jamais fazer da URL pública o identificador do documento |
| `documento_transferencias` | Transferência/retentativas/checkpoints: `PENDENTE → COPIANDO → VALIDANDO → SEGURANCA_30_DIAS → ARQUIVADO`, falhas, prova de hash e recuperação |
| `documento_bloqueios` | Preservação administrativa/legal, razão, ator, criação e liberação auditadas; bloqueia exclusão/arquivamento quando necessário |

O R2 será um **bucket privado**, acessado por Worker autorizado. Sem publicação direta da pasta; leitura de conteúdo autenticada e com anti-cache. O histórico do Google Drive exige API própria, autorização separada do login Google e conta de armazenamento com capacidade e política de backup.

### 3.5 Confiabilidade, rastreabilidade e notificações

| Tabela | Papel |
| --- | --- |
| `operacoes` | `operation_id` + hash do pedido + ator + tipo/estado + resultado, idempotência, recusas e conflitos |
| `eventos_auditoria` | Registro append-only de antes/depois relevantes, entidade, ator, ação, tempo e operação; sem PDFs ou segredos |
| `tarefas_assincronas` | Outbox/jobs de upload, verificação, transferência e notificações; evita presumir transação distribuída entre D1, R2 e Drive |
| `lotes_migracao` | Execução da importação final com snapshot de origem, estados, retomadas, critérios de reconciliação e resultado |
| `migracao_referencias` | Mapeia entidade/tabela/ID de origem → ID de destino, sem colisões, dupla importação ou perda de proveniência |
| `migracao_itens` | Diário por registro e anexo, com digest, status, tentativa, erro, verificação e confirmação; separa fato importado de falha pendente |
| `configuracoes` | Preferências e parâmetros operacionais tipados, sem segredos OAuth/API |
| `notificacoes_preferencias` | Dias, horários, limite dos próximos (1–50), ativação, destinatários explícitos; pode separar destinatários em tabela própria quando necessário |
| `notificacoes_envios` | Diário por dia/horário/destinatário: status, hash, quantidade, total, resultado `ENVIADO`/`INCERTO`/`SEM_COTA`/`BLOQUEADO`; não reenviar incertos automaticamente |

**Justificativa:** D1 permite operações SQL transacionais em lote, mas upload R2, envio de e-mail e API do Drive são **efeitos externos não atômicos** com o banco. O desenho exige operação recuperável, idempotência e estados explícitos.

## 4. Relacionamentos em alto nível

```mermaid
flowchart TD
  O[Órgãos] --> L[Licitações]
  L --> LI[Itens da licitação]
  L --> E[Empenhos]
  LI --> EI[Itens empenhados]
  E --> EI
  E --> C[Compras]
  E --> EN[Envios]
  E --> NF[Notas fiscais de venda]
  C --> CI[Itens comprados]
  EI --> CI
  CI --> ENI[Itens enviados]
  EN --> ENI
  EI --> NFI[Itens faturados]
  NF --> NFI
  C --> TP[Títulos a pagar]
  R[Regras recorrentes] --> TP
  TP --> PT[Pagamentos/retificações]
  NF --> CR[Parcelas a receber]
  CR --> RE[Créditos e estornos]
  L -. vínculo opcional .-> CP[Cotações históricas]
  D[Documentos/versões] --> DV[Vínculos tipados]
  DV -. associação autorizada .-> L
  DV -. associação autorizada .-> TP
  DV -. associação autorizada .-> NF
  D --> DL[Localizações R2 / Drive]
  DL --> DT[Transferências auditadas]
```

Esta é uma visão de navegação, não substitui a futura matriz completa de `FOREIGN KEY`.

## 5. Política de temporalidade aplicada aos anexos

**Regra aprovada:** prazo operacional de **24 meses corridos desde o encerramento efetivo** da licitação. Não confundir com prazo legal de eliminação de documentos.

1. O encerramento comercial registrado em `licitacoes` **não é suficiente** para liberar o R2. O código atual permite encerrar uma venda com boleto de fornecedor ainda em aberto; isso permanece permitido comercialmente, mas **bloqueia o arquivamento**.
2. Para arquivar, verificar: 24 meses; ausência de pendência financeira/contratual/ocorrência relevante; ausência de bloqueio documental; cópias ínteg­ras; capacidade e autenticação no Drive; ausência de job pendente.
3. Copiar para Google Drive sem mudar o `documento_id`; conferir tamanho, SHA-256 do conteúdo e acesso; gravar localizações e auditoria.
4. Manter original no R2 por **30 dias adicionais** após verificação. Só depois, com nova conferência e **backup independente comprovado**, permitir exclusão da cópia R2. Em qualquer falha, conservar origem e estado recuperável.
5. Reabertura suspende elegibilidade e reinicia contagem quando houver novo encerramento. Não apaga nem transfere novamente documento já arquivado sem necessidade.
6. Contas DIVERSO e boletos **sem vínculo com licitação** não herdam automaticamente a regra de 24 meses: exigem política própria de retenção/arquivamento. A política não permite apagar seus arquivos por aproximação de data.
7. **Todos os anexos legados devem integrar o novo catálogo documental e estar acessíveis pelo novo aplicativo**, com vínculo, proveniência e verificação. O destino padrão de arquivos operacionais é R2. Os já elegíveis ao arquivo histórico podem continuar no Drive como localização gerenciada, sem retransmissão desnecessária, **desde que** o novo app controle a referência e consiga recuperar o arquivo sem depender do Apps Script. Nada pode ficar invisível ou ser omitido por estar no Drive antigo.

**Não configurar lifecycle de exclusão por idade do objeto R2** para implementar esta política, pois idade do upload não equivale à data de encerramento da licitação e ignora pendências/bloqueios.

## 6. Garantias de integridade no D1

- Chaves UUID/IDs históricos mantidos em `TEXT PRIMARY KEY`; vínculos com `FOREIGN KEY`, índices nos pais e restrições `UNIQUE` adequadas.
- Unicidade externa contextual: licitação por órgão/número normalizado/ano; empenho por órgão/número/ano; nota fiscal por emissor/série/número ou chave de acesso. Legado ambíguo não é fundido automaticamente.
- Não excluir fisicamente documentos financeiros referenciados; cancelar com motivo/ator e conservar eventos.
- Valores em centavos `INTEGER`; `NULL` para desconhecido. Quantidades `INTEGER` em milésimos para cálculos consistentes. Percentuais de cotação preservados em escala definida pelo motor e versão.
- `CHECK` para intervalos e tipos; invariantes de múltiplas tabelas (saldo, quantidade, status cruzado) ficam em serviços de domínio transacionais e com testes.
- `created_at`, `updated_at`, `version`, `operation_id` conforme o contexto. Datas civis sem conversão furtiva por UTC.
- Segurança: consulta parametrizada, autorização por empresa e usuário; configurações de acesso Cloudflare não são copiadas como ACLs públicas do R2.
- Índices iniciais propostos: pais de itens, `titulos_pagar(vencimento, status)`, `titulos_pagar(recorrencia_id, competencia)`, `recebimentos(conta_receber_id, data_credito)`, `documento_localizacoes(versao_id, provedor, estado)`, `documento_transferencias(estado, proxima_tentativa_em)`, `notificacoes_envios(data, horario, destinatario)`.

## 7. Decisões em aberto antes de SQL executável

| ID | Questão | Padrão conservador enquanto não aprovado |
| --- | --- | --- |
| D1-M01 | Empresa única ou múltiplas empresas com permissão por usuário? | Estrutura com identidade empresarial, 1 empresa inicialmente |
| D1-M02 | Pagamento parcial de boleto de fornecedor? | Preservar **quitação integral** do legado; tabela de movimentos preparada para evolução |
| D1-M03 | Compra/nota/envio abrangendo **mais de um empenho**? | Preservar 1 empenho por documento no primeiro release; não criar lista de IDs em campo |
| D1-M04 | Rateio de um boleto entre várias compras? | Preservar 1 compra opcional por título; adicionar tabela de rateio apenas com regra de conservação aprovada |
| D1-M05 | Como alocar os **anexos legados** entre R2 ativo e Drive histórico, sem lacunas? | **Todos** os anexos ficam cadastrados e acessíveis no novo app. Importar para R2 os operacionais; acervo já arquivável pode permanecer no Drive com referência verificada e sob gestão do novo app. Nenhum arquivo é excluído/omitido. |
| D1-M06 | Retenção de anexos de contas diversas **sem licitação**? | Sem exclusão/arquivamento automático até política própria |
| D1-M07 | Edital/proposta/boletos podem ter várias versões? | Preservar versões sem sobrescrever conteúdo ou excluir anterior |
| D1-M08 | Escopo de permissões internas além da allow-list Access? | Admin/Operador/Consulta, inicialmente pendente de aprovação |

Estas são **questões de produto**, não decisões tomadas pelo autor da proposta.

## 8. Plano de validação antes de criar D1/R2

1. **Inventário canônico:** confrontar esquema/contratos/testes do legado com as planilhas e arquivos reais, usando acesso autorizado e exportação sanitizada; documentar tabelas realmente povoadas, orfandades, duplicados, datas/IDs ausentes e links.
2. **Esquema lógico v1:** aprovar entidades, cardinalidades, regras de valores, permissões e política de arquivos.
3. **DDL local não produtivo:** criar `migrations/` SQL versionado e testes SQLite localmente, sem D1 no Cloudflare; conferir FKs, índices, CHECKs, migrations up/down ou restauração.
4. **Fixtures e equivalência:** comparar rotinas do Apps Script com SQL/serviços para recorrências, fecho, quantidades, dinheiro, estornos, PDFs e notificações; validar dados ambíguos em fila de revisão, jamais fabricar números.
5. **Revisão adversarial:** registrar achados, conflitos, gates e parecer independente; sem promoção automática por CI verde.
6. **Somente após aceite do modelo:** criar D1 e R2 de homologação, aplicar migrations, testar bindings e validar dados **sintéticos/sanitizados**, sem migrar a base operacional. Desenvolver e homologar integralmente a aplicação nova.
7. **Fase final obrigatória — migração integral de produção:** executar o [plano dedicado](../migration/PLANO_MIGRACAO_INTEGRAL_LEGADO_V0_1.md) com inventário real, backup, congelamento/sincronização final, importação idempotente D1 + anexos R2/Drive, reconciliação de 100% do universo de origem e aceite. Nenhum registro ou anexo pode ser perdido silenciosamente.
8. **Corte controlado (cutover):** somente depois do aceite, mudar a operação para o novo app; manter cópia legada intacta para rollback, sem dupla escrita e sem descarte prematuro. O Apps Script só será desativado em marco posterior de autorização explícita.

**Critério de término desta rodada:** existe proposta auditável no GitHub, com migração integral obrigatória registrada para a etapa final, **sem DDL executável ou dados reais alterados**. Um banco **D1 de homologação vazio** foi criado pelo responsável separadamente, mas a modelagem permanece em revisão e nenhuma tabela foi criada. O próximo passo é revisão do modelo e testes locais, não provisionamento adicional.
