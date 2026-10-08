# Fontes e rastreabilidade

## Data e limite da leitura

Planejamento registrado em **07/10/2026**, America/Sao_Paulo.

Foram consultados documentos atuais do repositório Licita, o pacote de boletos recebido e metadados/cabeçalhos da planilha. Não foi copiado o banco Supabase nem auditado todo o código do Licita. Nenhum dado de linha da planilha foi publicado.

## Licita

Repositório: https://github.com/caiolunardi/Licita  
Branch consultada: main  
Commit observado: `7fd0d5864c0631874336d730260aefc2d8af3ca7`.

| Fonte | Uso |
| --- | --- |
| [README.md](https://github.com/caiolunardi/Licita/blob/7fd0d5864c0631874336d730260aefc2d8af3ca7/README.md) | Escopo e distinção entre produto existente e futuro |
| [FLUXO_OPERACIONAL_EMPRESA.md](https://github.com/caiolunardi/Licita/blob/7fd0d5864c0631874336d730260aefc2d8af3ca7/docs/product/FLUXO_OPERACIONAL_EMPRESA.md) | Fluxo real de descoberta, participação, pós-venda e financeiro |
| [CONTRATO_OPERACIONAL_LICITANTE_V1.md](https://github.com/caiolunardi/Licita/blob/7fd0d5864c0631874336d730260aefc2d8af3ca7/docs/product/CONTRATO_OPERACIONAL_LICITANTE_V1.md) | Conceitos, ciclos separados, cardinalidades e exceções |
| [MODELO_DE_DADOS.md](https://github.com/caiolunardi/Licita/blob/7fd0d5864c0631874336d730260aefc2d8af3ca7/docs/architecture/MODELO_DE_DADOS.md) | Referência das entidades de empenho, compra, entrega, NF e financeiro |
| [ADR 0009](https://github.com/caiolunardi/Licita/blob/7fd0d5864c0631874336d730260aefc2d8af3ca7/docs/decisions/0009-financeiro-por-titulos-parcelas-movimentos-e-reservas.md) | Separar obrigação e movimento; atraso derivado; estorno e recebimento parcial |
| [IDENTIDADE_VISUAL.md](https://github.com/caiolunardi/Licita/blob/7fd0d5864c0631874336d730260aefc2d8af3ca7/docs/design/IDENTIDADE_VISUAL.md) | Paleta e identidade de referência; não decisão automática para o novo app |
| [CONTRATO_TAREFAS_E_PRAZOS_V1.md](https://github.com/caiolunardi/Licita/blob/7fd0d5864c0631874336d730260aefc2d8af3ca7/docs/product/CONTRATO_TAREFAS_E_PRAZOS_V1.md) | Marcos, fuso e distinção entre prazo e condição derivada |

Os estados do README e de documentos do Licita podem refletir etapas distintas de desenvolvimento. Para este planejamento, eles foram usados como referências de domínio e não como comprovação de módulo completo funcionando.

## Pacote de Gestão de Boletos

Nome: `GestaoBoletos_AppsScript (1).zip`.  
SHA-256: `097b1bb475609b377795e5d5a2851c43dcc698e22af69098b05822aa1ba0f669`.

Arquivos consultados: Codigo.gs, Index.html, Script.html, GradipTema.html, GradipTemaControle.html e LEIAME.md. Os componentes de tema são identificados no próprio pacote como derivados dos componentes compartilhados GRADIP.

O pacote é uma referência externa. Não foi instalado, alterado nem incluído como código do aplicativo neste repositório. Para retomar a implementação, obter os mesmos arquivos ou uma versão mais recente explicitamente identificada.

## Planilha existente

ID informado: `1S4cBLHNpPPLmTJqZ0pBLvTIfBQeIjKwY-5p8i58-Gwk`.

Leitura realizada:

| Informação | Resultado |
| --- | --- |
| Título | Boletos |
| Localidade / fuso | pt_BR / America/Sao_Paulo |
| Boletos, sheetId 0 | Fornecedor, Valor, Vencimento, Pago, Arquivo, Pago em |
| Fornecedores, sheetId 174850872 | FORNECEDORES |

Os IDs de aba registram o snapshot observado; a implementação deverá localizar por nome e validar esquema. Não foram lidas permissões completas, todas as linhas ou o projeto Apps Script vinculado.

## Rastreabilidade das propostas

| Proposta | Fundamentação |
| --- | --- |
| Sete áreas do app | Pedido explícito de Caio |
| Inicialização automática | Pedido explícito atual |
| Preservação das colunas de boletos | Estrutura viva + backend recebido |
| Quantidades em tabelas de itens | Modelagem do Licita e necessidade de execução parcial |
| Estados comerciais/logísticos/financeiros separados | Contrato operacional do Licita |
| Recebimentos e estornos separados de contas | ADR financeiro do Licita, adaptado ao MVP |
| Diário de operações e versões | Desenho técnico proposto para escrita concorrente e recuperação em Sheets |
| Central de ajuda local | Direção proposta a partir do padrão de interface/ajuda dos apps compartilhados; implementação ainda futura |
| 18 abas e nomes dos campos | Proposta nova deste planejamento; não estrutura já existente |
| Uma compra/envio/NF por empenho | Simplificação proposta; pendente de confirmação |
| Um boleto por compra e integralidade do pagamento | Compatibilidade inicial proposta; pendente de confirmação |

## Uso em novas conversas

Ler o contexto e as decisões atualizadas deste repositório antes de confiar em memória de conversa. Se o pacote ou a planilha mudou, atualizar o snapshot e registrar a mudança.

Distinguir fonte consultada, inferência de projeto e decisão do usuário. Não atribuir ao usuário o desenho de campos feito nesta rodada.
