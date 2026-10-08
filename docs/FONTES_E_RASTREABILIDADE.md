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

## Sistemas GradIP — referências diretas

Repositório: https://github.com/caiolunardi/Sistemas_IPUSP_GoogleScript  
Commit consultado na revisão complementar: `5d961f4069e74eec16369860c3da74a79195af93`.

| Documento consultado | Aplicação proposta neste projeto |
| --- | --- |
| [UX_DESIGN_SYSTEM.md](https://github.com/caiolunardi/Sistemas_IPUSP_GoogleScript/blob/5d961f4069e74eec16369860c3da74a79195af93/docs/UX_DESIGN_SYSTEM.md) | Hierarquia visual, temas, estados legíveis, teclado e responsividade |
| [UX_COMPONENT_RECIPES.md](https://github.com/caiolunardi/Sistemas_IPUSP_GoogleScript/blob/5d961f4069e74eec16369860c3da74a79195af93/docs/UX_COMPONENT_RECIPES.md) | Cards, tabelas, botões, campos, alertas e modais |
| [THEME_IMPLEMENTATION.md](https://github.com/caiolunardi/Sistemas_IPUSP_GoogleScript/blob/5d961f4069e74eec16369860c3da74a79195af93/docs/THEME_IMPLEMENTATION.md) | Sistema/Claro/Escuro; preferência individual no navegador, independente de servidor |
| [HELP_ARCHITECTURE.md](https://github.com/caiolunardi/Sistemas_IPUSP_GoogleScript/blob/5d961f4069e74eec16369860c3da74a79195af93/docs/ajuda/HELP_ARCHITECTURE.md) | Conteúdo, estilos e UI separados; abertura/busca local; ajuda contextual |
| [HELP_CONTENT_MODEL.md](https://github.com/caiolunardi/Sistemas_IPUSP_GoogleScript/blob/5d961f4069e74eec16369860c3da74a79195af93/docs/ajuda/HELP_CONTENT_MODEL.md) | Guias por tarefa, FAQ, problemas comuns e limites das promessas |

Os padrões são referências de interface e manutenção. Regras acadêmicas, nomes de serviços e marcas institucionais não passam a ser funcionalidades ou identidade comercial deste aplicativo.

## Pacote de Gestão de Boletos

Nome: `GestaoBoletos_AppsScript (1).zip`.  
SHA-256: `097b1bb475609b377795e5d5a2851c43dcc698e22af69098b05822aa1ba0f669`.

Arquivos consultados: Codigo.gs, Index.html, Script.html, GradipTema.html, GradipTemaControle.html e LEIAME.md. Os componentes de tema são identificados no próprio pacote como derivados dos componentes compartilhados GRADIP.

Referência persistente do anexo informado na conversa: `libfile_6211dc95e1f881918b38e921a2371d92` (GestaoBoletos_AppsScript (1).zip). O identificador ajuda a localizar a mesma fonte em uma futura retomada; conferir o hash registrado acima antes de substituir a base. O hash pertence ao registro da leitura inicial e não foi recalculado nesta revisão.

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

## Revisão documental complementar

Em 07/10/2026, foram recuperados os 13 documentos do planejamento inicial a partir do commit `13c8f38b54029883e1318e21f9f4dc96e6b135bb` de Lunaris_APPSCRIPT. Esta revisão consultou diretamente os cinco documentos GRADIP listados acima. As observações da planilha, do ZIP e as referências Licita foram preservadas como registros das leituras anteriores; não houve nova inspeção da planilha, nova execução do app ou homologação operacional.

## Fontes da implementação da etapa 1

Documentos de Lunaris_APPSCRIPT lidos no commit f01882f62c67f55011cf004fdaf4b1d0bcdbcf7d. ZIP original recuperado e hash SHA-256 novamente conferido, igual ao registrado acima. Temas comparados por bytes. Não houve nova inspeção da planilha real.

Referências oficiais do Google verificadas para identidade, escrita literal, arquivo recuperável e manifesto privado:

- [Session e disponibilidade de identidade](https://developers.google.com/apps-script/reference/base/session).
- [Range e interpretação de valores como fórmula](https://developers.google.com/apps-script/reference/spreadsheet/range).
- [Folder: createFile e getFilesByName](https://developers.google.com/apps-script/reference/drive/folder).
- [Manifesto de Web App: MYSELF e USER_ACCESSING](https://developers.google.com/apps-script/manifest/web-app-api-executable).

A confirmação documental das APIs não substitui a execução do app no Google. Node local, serviços e DOM simulados produziram as evidências descritas no relatório.

## Fontes da implementação da etapa 2

Partida: Lunaris_APPSCRIPT, etapa 1 no commit `2e9e26f5e4754fdbb7fc99b8385e324286400228`. Foram relidos modelo, fluxo, plano, decisões e os arquivos implementados. Não houve nova inspeção da base real ou adoção de infraestrutura do Licita.

Referências oficiais conferidas para APIs usadas nesta entrega:

- [Sheet: deleteRow](https://developers.google.com/apps-script/reference/spreadsheet/sheet).
- [Utilities: parseDate](https://developers.google.com/apps-script/reference/utilities/utilities).
- [Comunicação do HTML Service: chamadas assíncronas e tipos transportados](https://developers.google.com/apps-script/guides/html/communication).

As fontes confirmam contratos das APIs; as evidências executadas são os serviços/DOM simulados do [RELATORIO_ETAPA_2.md](RELATORIO_ETAPA_2.md). Homologação visual e Google reais não executadas.

## Leitura para a implementação da ajuda — 08/10/2026

Sistemas_IPUSP_GoogleScript foi relido em main 5d961f4069e74eec16369860c3da74a79195af93. Foram consultados README/CLAUDE, quatro diretrizes UX/tema, docs/ajuda (sete documentos), shared/ajuda (README e três HTMLs), três fontes de ajuda do Painel, visão geral de segurança/política e AJUDA.md da Estrutura Curricular.

A referência define o mecanismo e o modelo editorial; as regras comerciais vêm do Lunaris 0.3.0, 78bc470d5f0b74a79c9d2e885720170d1165fb5f. O registro da Estrutura Curricular descreve escopo futuro e não prova implementação universal já homologada.

Fontes vinculadas, adaptações e manutenção: [CENTRAL_DE_AJUDA.md](CENTRAL_DE_AJUDA.md). A central local foi implementada na revisão 0.3.1; antigos registros de ajuda futura nesta página são históricos.
