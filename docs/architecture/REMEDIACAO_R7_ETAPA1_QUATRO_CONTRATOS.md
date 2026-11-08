# R7 — Etapa 1 de 6: implementação dos quatro contratos sem fluxo específico

**Data de corte:** 2026-11-07 (America/Sao_Paulo). **Rodada mantida:** `LICITA-ROD-20261107-020`, sem abrir R8. **PR:** [#19](https://github.com/caiolunardi/Lunaris_Licita/pull/19), draft empilhada na R6. **Resultado:** `ETAPA_1_LOCAL_IMPLEMENTADA_E_TESTADA_COM_RESSALVAS`; **R7 integral ainda aberta**, **D1 REMOTO BLOQUEADO**.

**Prova:** [GitHub Actions 42387772911](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/42387772911), success: `npm run check`, 334 testes SQLite físicos (322 antes, 12 novos de Q08/FIN05), 36 casos HTTP Workerd/Miniflare local (23 antes, 13 novos), Wrangler D1 `--local` com migrations `0001`→`0007`. DDL acumulada: **45 tabelas, 55 índices explícitos, 235 triggers e 4 views**. Nenhum dado financeiro/documento real foi usado. Nenhum acesso ao D1 remoto de HML/PROD, R2 remoto, Drive real, Sheets, Apps Script, Worker publicado ou `main`.

## Contratos implementados

### Q08 — conciliação de NF, itens e parcelas

`web/src/r7/invoices.mjs` implementa `confirmInvoiceAmounts` no Worker HTTP local (`POST /r7/companies/:company/invoices/confirm`). Exige JWT Cloudflare Access, empresa/papel, NF emitida/apresentada da empresa e versão informada. Consulta itens e parcelas reais do D1 local e calcula valor por linha com `BigInt` para evitar binário de ponto flutuante: `(quantidade_mil * valor_unit_cent + 500) / 1000` em centavos, arredondamento **meio para cima por linha**, depois soma. Soma das parcelas ativas deve coincidir com valor do documento e itens; parcelas canceladas fazem parte do snapshot, sem somar ao saldo.

A nova tabela `nf_conciliacoes` preserva id da NF, versão, montantes e snapshots JSON ordenados por ID. Um `INSERT SELECT` verifica **no mesmo comando SQL** os snapshots, a versão e o valor antes de selar; `operacoes` é produzido no mesmo `D1.batch`. Triggers proíbem UPDATE/DELETE/REPLACE da conciliação e mudanças de cabeçalho/itens/valores de parcelas seladas. O modelo permite emissão de NF antes de haver entrega, desde que os itens e parcelas estejam definidos antes da conciliação.

**Evidência:** SQL físico rejeita valores divergentes, exclusão, troca de empresa e edição após selo. Workerd HTTP reproduz arredondamento fracionário `1000×101/1000 + 500×101/1000 = 101+51 = 152 centavos`, recusa 151 e aceita 152, depois protege itens/parcelas. Retry idempotente não cria outro selo.

**Limite da etapa:** correção de NF depois do selo exige **evento corretivo versionado** a desenhar na etapa 2; não editar diretamente registros selados. Teste de regra de arredondamento deve integrar todos os casos monetários na etapa 2.

### FIN05 — retenção prevista não vira crédito automaticamente

`web/src/r7/withholdings.mjs` expõe `attestRetention` exclusivamente a papel `ADMIN`: atestado imutável `retencao_atestados` relaciona empresa, parcela, `documento_versao_id`, valor confirmado, autor e operação. A DDL exige comprovante `COMPROVANTE_RETENCAO` com versão e localização `VERIFICADO` por SHA/tamanho; atestado de outra empresa, parcela cancelada ou prova pendente falha.

`registerCredit` passa a exigir `retencaoAtestadoId` quando `retencaoConfirmadaCent>0`, checa valor e conta, vincula a coluna nova `recebimentos.retencao_atestado_id`, e proíbe reusar o mesmo atestado em dois créditos. A coluna `retencao_prevista_cent` **não** é fonte da confirmação. Títulos LEGADO inconferidos continuam preservados, sem criar evidência fictícia.

**Evidência:** 12 testes SQL novos incluem previsão sem atestado, prova PENDENTE rejeitada, atestado assinado pelo usuário correto, valor divergente, reuso e empresa cruzada. Workerd HTTP testa bloqueio sem atestado, papel `OPERADOR` impedido de atestar, `ADMIN` autorizado após arquivo de bytes sintéticos verificado no R2 local, registro de crédito com atestado e duplicação recusada.

**Limite relevante:** para preservar os ensaios históricos NATIVE sem `operacao_id`, o trigger de exigência de atestado no banco só se aplica a recebimentos NATIVO **journalizados pelo Worker** (`operacao_id IS NOT NULL`). Endurecer o caminho SQL direto e migrar fixtures numa fase específica da etapa 2; o Worker não oferece SQL direto a clientes. A confirmação semântica de uma retenção real pelo órgão exige prova operacional externa, não apenas bytes e atestado sintéticos.

### OK01 — cadeia comercial com resultado parcialmente ganho

`web/src/r7/commercial.mjs`: `recordPartialAwardCycle` valida licitação e item GANHO, quantidade prevista/ganha, fornecedor no mesmo tenant, duas ou mais divisões de empenho e exatamente duas remessas por empenho. Os registros são criados em **um único `D1.batch`** sob operação idempotente e ator do servidor: dois empenhos CONFIRMADO, itens, compras CONFIRMADA, NF EMITIDA com preço/soma calculados antes das remessas, contas a receber, quatro envios DESPACHADO e itens associados. Os triggers quantitativos da migration `0006` impedem superempenho e excesso em compra/envio/NF. Os IDs de novos fatos são gerados no servidor.

**Evidência:** Workerd HTTP cria licitação com `quantidade_prevista_mil=10000` e `quantidade_ganha_mil=6000`, dois empenhos 4000 e 2000 e quatro entregas 1000/3000/500/1500; comprova duas NFs emitidas antes das entregas e recusa nova intenção que ultrapassa o ganho, sem persistir empenhos extras. DTO inválido e empresa sem vínculo são bloqueados.

**Limite:** este é um fluxo transacional específico do OK01, ainda **não** um conjunto de serviços genéricos completos de edição, correção e cancelamento de empenho/compra/envio/NF; isso pertence à etapa 2.

### OK12 — cópia de documento por versão sem perda de identidade

`web/src/r7/archive.mjs`: `copyDocumentVersionToDrive` lê uma versão VERIFICADA no D1, confere bytes R2 e SHA/tamanho, envia bytes a um **adaptador de Drive injetado**, relê o objeto, grava cópia em adaptador de backup **separado**, executa uma restauração e compara os bytes com o hash original. Só depois registra localização DRIVE e transferência PENDENTE→COPIANDO→VALIDANDO→SOBREPOSICAO_30_DIAS no D1 `batch`, com `operacoes`. Mantém `documento_id` e `numero_versao`, não reescreve versão e **nunca exclui o R2**.

**Evidência:** Workerd com R2 real **local** e adaptadores independentes **em memória** prova duas versões de mesmo documento, duas localizações DRIVE, duas sobreposições, preservação de origem, replay e falha de recuperação de bytes antes de gravar qualquer estado de transferência. O D1 contabiliza gatilhos da transição, portanto checamos pelo menos uma alteração por instrução em vez de assumir `meta.changes===1`.

**Limites essenciais:** isto **NÃO** confirma um Google Drive real nem backup independente em infraestrutura diversa. Existem riscos de cópia externa órfã caso o D1 falhe depois do upload, a tratar com reconciliação/idempotência real na etapa 4. Não existe expurgo. Confirmação da janela 24 meses+30 dias, restauração em ambiente de recuperação, ACL de arquivo e autenticação externa são gates da etapa 4.

## Migration e regressões

`migrations/0007_ddl_v1r_r7_etapa1.sql` acrescenta **2 tabelas STRICT**, **1 índice explícito**, **17 triggers**, e **1 coluna aditiva em `recebimentos`**, sem recriar tabelas nem aplicar dados históricos. A R4 exigiu herdar os nomes/assinaturas `trg_r4_..._escopo_proveniencia`; os achados da CI foram corrigidos antes da execução verde. Todos os testes R1–R6 foram mantidos. As rotas novas continuam **sem import no `web/src/index.js` publicado**.

## Matriz de saída e próxima etapa

A [matriz dos 58 contratos](MATRIZ_R7_58_CONTRATOS.md) passa a **58/58 com alguma evidência PARCIAL_LOCAL**, **0 sem fluxo local específico**, **0 aprovados integralmente E2E/externamente**. Não equivale a `R7_READY` ou `D1_HML_APTO`. Para fechamento da R7, etapa 2 deve transformar os 58 contratos em cobertura operacional de ponta a ponta, executar erros/concorrência sobre todos os caminhos e endurecer travas; etapas 3–4 tratam segurança, infraestrutura documental real e recuperação; etapas 5–6 tratam runtime/Cloudflare e auditoria consolidada. **Nenhum serviço ou dado externo foi alterado; autorização humana será necessária para D1 remoto.**
