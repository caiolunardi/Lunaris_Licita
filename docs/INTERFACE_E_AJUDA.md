# Interface, estilo e ajuda

## Revisão atual — contas mensais 0.7.0

Repetir todo mês no cadastro de Outra conta, campos condicionais, dia e último mês; arquivo opcional. Botão Contas recorrentes na própria tela para alterar valor futuro/encerrar. Modais com corpo rolável, ações fixas, foco, ajuda e descarte; número/mês recebem os estilos comuns. Competência aparece como Conta mensal nos cartões. Painel diferencia compromissos por vencimento e desembolsos efetivos. [Contrato e instalação](CONTAS_RECORRENTES_0_7_0.md).


## Próximos boletos — 0.6.1

Novo campo numérico Quantos próximos boletos mostrar?, separado da frequência diária. Prévia considera seu valor ainda não salvo. Textos/ajuda explicam futuros sem limite de data, prazo em dias, recorte e total dos exibidos. Modal conserva rascunho, cabeçalho e ações; sem abertos, e-mail curto. [Guia atual](NOTIFICACOES_BOLETOS_0_6_1.md).

## Notificações — 0.6.0

Botão Notificações no menu comum, modal com dias/quantidade/horários/destinatários, estimativa de entregas, ativação/pausa, prévia textual e últimos 20 registros. Rascunho protegido contra fechamento acidental; ajuda conserva os campos e explica repetição dos três grupos, conta remetente, resultados incertos, cotas e janela. [Contrato e instalação](NOTIFICACOES_BOLETOS_0_6_0.md).

## Arrastar/soltar — 0.5.3

A zona tracejada do comprovante informa arraste ou clique, recebe realce durante arraste e mantém foco por teclado. Drop no filho da área e após remontagem funciona por delegação; exige um arquivo, mesma validação do botão, sem envio automático. Fora da área não seleciona/navega para arquivo. Campo/data/valor são conservados. [Atualização, testes e inspeção](ARRASTAR_COMPROVANTE_0_5_3.md).

## Comprovantes — 0.5.2

Campo de arquivo nos detalhes e na confirmação de pagamento. Escolher/Trocar/Remover escolha mostram nome/tamanho e mensagens claras; arquivo/link são alternativas. Com comprovante existente, Abrir comprovante é independente de Abrir boleto e Substituir torna a troca explícita. Anexo isolado explica que não registra pagamento. Ajuda conserva File/data/valor; fechar/Cancelar pede descarte de escolha não enviada. Cabeçalho/ações continuam acessíveis com corpo rolável. [Uso, limites e inspeção](COMPROVANTES_BOLETOS_0_5_2.md).

## Observações — 0.5.1

Textarea opcional no cadastro dos dois tipos e Editar observações na ficha de aberto/pago. Notas visíveis, selecionáveis e com quebras/zeros; busca inclui o texto. Editor mantém rascunho ao abrir ajuda, trava Escape/fundo e exige confirmação pelo X/Cancelar quando houve alteração. Salvar permanece acessível com corpo rolável; campo vazio limpa somente notas. [Detalhes e teste de celular](OBSERVACOES_BOLETOS_0_5_1.md).

## Boletos e contas — 0.5.0

Área 6 renomeada para Boletos e contas, nas duas navegações. A pagar/Pagos mostram fornecedores e outras contas. Filtros simples de tipo/categoria e busca comum; resumo do recorte e Mostrar todos evitam confundir lista filtrada com ausência de contas. Contadores, agrupamentos e total do mês acompanham o recorte; Visão geral é global.

Cadastro começa em Fornecedor; Outra conta mostra Quem recebe o pagamento e Categoria, conservando descrição, valor, data e arquivo. O envio usa somente os campos do tipo selecionado, mesmo se os outros permanecerem no rascunho oculto. Labels explicam obrigatoriedade; mensagens apontam o campo e mantêm o preenchimento. Cabeçalho e Salvar permanecem visíveis enquanto o corpo rola. Categoria/favorecido/descrição aparecem no cartão e nos detalhes, escapados.

Ajuda contextual continua sobrepondo a ficha sem perder arquivo; guia da área 6 e duas FAQs novos cobrem contas gerais/filtros. Claro/Escuro/Sistema, ícones/glow, escolha abas/menu e calculadora preservados. Inspeção/roteiro Chromium em desktop/celular, cinco larguras e ambos os temas. [Contrato](BOLETOS_DIVERSOS.md) e [relatório](RELATORIO_BOLETOS_0_5_0.md).

## Calculadora entregue em 0.4.0

Ícone de calculadora acessível no cabeçalho, disponível nas duas navegações. Diálogo independente com Calculadora/Cotações salvas, inputs de compra/custos/taxas/objetivo e conferência imediata. Desktop usa formulário e resultado em colunas; celular exibe um resumo antes dos campos e acesso direto ao resultado completo. Tema usa os tokens existentes.

Somente X fecha; fundo/Escape/salvar/consulta mantêm o diálogo. A ajuda se sobrepõe sem perder os campos. Fechamento restaura foco/rolagem/atributos anteriores e conserva o rascunho na visita. Histórico consulta snapshots e a ação explícita de reutilizar cria outra cotação. [Contrato](CALCULADORA_DE_PRECOS.md) e [evidências](RELATORIO_CALCULADORA_0_4_0.md).

## Direção proposta

Manter a linguagem simples do app de boletos: cabeçalho, ações claras, filtros, cartões/tabelas, indicadores, modais e mensagens específicas. O app integrado terá uma navegação curta, mesmo com diversas tabelas internas.

A base recebida oferece Claro / Escuro / Sistema com componentes GRADIP. O Licita possui identidade Lunaris e tema escuro próprio. São referências diferentes; a escolha visual final está em P06. A proposta inicial é preservar o comportamento do tema atual e adaptar nome/identidade ao contexto comercial.

As referências diretas estão em [FONTES_E_RASTREABILIDADE.md](FONTES_E_RASTREABILIDADE.md). O reaproveitamento cobre tokens visuais, componentes e comportamento, com nome/marca adequados à empresa. Os ativos USP/IPUSP não são a identidade deste app comercial.

O contrato GRADIP mantém a preferência individual no navegador: Sistema por padrão, Claro/Escuro persistidos localmente, acompanhamento do sistema operacional e tema independente do backend. A troca não grava preferências em Sheets nem solicita autenticação adicional.

## Navegação principal

| Tela | Conteúdo |
| --- | --- |
| Visão geral | Prazos, entregas pendentes, a pagar, a receber e ocorrências |
| Licitações | Lista e ficha do processo, com itens e resultado |
| Operação | Empenhos, compras, envios e notas, acessíveis também pela ficha |
| Boletos | Percurso existente de A pagar / Pagos e vínculo com compra |
| Recebimentos | Parcelas, créditos, atrasos e histórico de cobrança |
| Cadastros | Órgãos, fornecedores e configurações |
| Ajuda | Busca, guias, FAQ e problemas comuns |

Dentro da ficha de uma licitação, apresentar as sete áreas na mesma ordem pedida pelo usuário, com contadores, progresso e atalhos para o registro correspondente. Exibir “sem vínculo” para registros legados, não escondê-los.

## Navegação lateral e ordem das abas

Caio pediu que as 18 abas acompanhem a ordem do processo e perguntou sobre sidebar para evitar uma faixa horizontal apertada. A ordem está registrada em [MODELO_DE_DADOS.md](MODELO_DE_DADOS.md). Há duas superfícies distintas:

| Superfície | Proposta | Limite |
| --- | --- | --- |
| Web App | Sidebar à esquerda, recolhível, com Visão geral e sete etapas na ordem solicitada; Cadastros, Configurações e Ajuda como apoio | O menu apresenta tarefas e telas; tabelas de itens ficam dentro da etapa correspondente |
| Editor Google Sheets | Sidebar auxiliar com lista agrupada das abas e seleção por clique | Depende de script vinculado à planilha e da interface do editor; não substitui a barra nativa inferior |

No Web App, a recomendação é apresentar Licitação, Empenho, Compra, Envio, Nota fiscal, Boletos e Recebimentos. A navegação da ficha e a navegação geral devem preservar o contexto selecionado. Em tela estreita, usar menu recolhido para deixar espaço aos formulários.

A lista auxiliar no Sheets pode agrupar documentos e suas tabelas de itens na mesma etapa. Configuracoes, Historico e Operacoes ficam num grupo de suporte técnico. Nenhuma aba será ocultada automaticamente apenas para simular a substituição da barra nativa.

A ordem do processo é requisito confirmado. A localização/escopo da sidebar permanece pendência P14, pois a pergunta não especificou se o painel deve existir no Web App, no editor da planilha ou em ambos. Nenhuma sidebar foi implementada nesta rodada.

Referências técnicas: [sidebars no editor](https://developers.google.com/apps-script/guides/dialogs), [Ui.showSidebar](https://developers.google.com/apps-script/reference/base/ui#showSidebar(HtmlOutput)) e [seleção da aba ativa](https://developers.google.com/apps-script/reference/spreadsheet/spreadsheet#setActiveSheet(Sheet)).

## Percurso cotidiano

- Cadastrar a licitação e seus itens.
- Ao receber empenho, abrir a ficha e adicionar o documento.
- Registrar a compra e vincular os boletos recebidos.
- Registrar despacho, chegada e aceite.
- Registrar NF e condições de pagamento.
- Confirmar manualmente os créditos recebidos.
- Conferir pendências e encerrar a venda.

Cada registro pode ser aberto diretamente sem refazer todas as etapas anteriores.

## Formulários e mensagens

- Distinguir campos obrigatórios e complementares.
- Mostrar o órgão, empenho ou compra herdado do contexto para evitar vínculo equivocado.
- Datas em dd/mm/aaaa; moeda em R$ e formato pt-BR.
- Validar no servidor além do navegador.
- Mostrar erros junto ao campo e preservar dados preenchidos.
- Bloquear clique repetido enquanto a gravação está em andamento.
- Informar exatamente se a gravação foi concluída e se a tela foi atualizada.
- Em resultado incerto, manter referência da operação e ação de conferir o resultado.
- Mudança relevante sobre registro desatualizado exige revisão da nova versão.
- Cancelamento, pagamento, estorno e encerramento mostram confirmação concreta dos dados afetados.

## Teclado, foco e responsividade

Preservar o cuidado atual com perda de formulário. A regra inicial proposta para modais de edição é fechar pelo controle explícito, pedindo confirmação se houver conteúdo preenchido.

A ajuda pode fechar por ESC sem fechar a ficha ou descartar anexos. Ao abrir sobre outro modal, o foco fica na ajuda; ao fechar, volta à origem. Tab e Shift+Tab percorrem controles, inclusive após foco programático em título. Não ocultar o conteúdo do formulário ao fechar a ajuda.

O uso inicial privilegia desktop. Layout em telas menores deve continuar legível com rolagem adequada, sem esconder ações ou exigir detecção de navegador para salvar corretamente.

## Central de Ajuda planejada

Conteúdo local da interface, sem chamada ao servidor para abrir um assunto. O texto ficará sincronizado com documentação operacional de usuário produzida durante a implementação.

A referência GRADIP separa conteúdo, estilos e comportamento da ajuda em arquivos próprios. Adotar três níveis: orientação curta junto ao campo, botão contextual para o assunto certo e Central de Ajuda com busca/guias/FAQ. Esses nomes e responsabilidades orientam a implementação futura; nenhum arquivo HTML foi criado nesta rodada.

| Grupo | Guias mínimos |
| --- | --- |
| Primeiros passos | Autorizar, preparar a base, conferir estrutura e entender a visão geral |
| Licitação | Cadastrar, selecionar itens, registrar resultado e conferir preço |
| Empenho | Vincular itens, informar prazo, endereço e alteração autorizada |
| Compra | Registrar fornecedor/produto e condições de pagamento |
| Envio | Despachar, acompanhar, confirmar aceite e registrar recusa |
| NF | Registrar documento externo, apresentação e prazo financeiro |
| Boletos | Cadastrar, vincular, marcar pago, corrigir e localizar arquivo |
| Recebimento | Crédito parcial, retenção confirmada, estorno e saldo |
| Encerramento | Distinguir venda concluída de fornecedor ainda a pagar |
| Problemas | Sem acesso, preparo interrompido, lista desatualizada e resultado incerto |

Ajuda contextual aponta para o assunto específico da tela. Busca considera títulos, palavras-chave e conteúdo com acentos normalizados.

## FAQ mínima

1. Preciso criar as abas manualmente?
2. O que acontece com os boletos que já estão cadastrados?
3. Posso cadastrar boleto sem compra?
4. Uma licitação pode ter vários empenhos?
5. Posso comprar de dois fornecedores?
6. Posso entregar ou faturar só parte do pedido?
7. Por que envio, entrega e aceite são informações diferentes?
8. A nota precisa ser registrada depois do envio?
9. Quem define o vencimento da conta a receber?
10. O órgão pagou parte ou reteve um valor: como registrar?
11. O que muda quando marco boleto como pago?
12. A venda pode estar encerrada e ainda haver boleto aberto?
13. A gravação demorou e não respondeu: posso repetir?
14. Posso editar diretamente a planilha?
15. O app emite nota, paga boleto ou acessa minha conta bancária?
16. Como corrigir um documento ou recebimento lançado errado?

## Precisão das orientações

As respostas serão escritas com base no comportamento implementado, não copiadas de um plano como se já funcionassem.

- Erro de resposta não prova que nada foi salvo.
- Conteúdo na planilha não prova sozinho que todas as etapas de uma operação terminaram.
- Nome de arquivo não prova conclusão.
- Consulta só deve ser descrita como leitura se realmente não retomar escritas pendentes.
- Em gravação concluída com falha de atualização, orientar recarga.
- Em crédito bancário, exigir conferência humana; o app registra a informação fornecida.
- Retenção prevista não significa retenção realizada.
- Não instruir reenvio ou recadastro que possa duplicar registros sem conferir a operação original.

## Aceite da interface

A pessoa deve conseguir operar o caso completo sem abrir as abas técnicas, compreender pendências e localizar documentos. Abrir a ajuda sobre cadastro não pode alterar o rascunho, a seleção de arquivo ou o resultado de uma gravação.

## Shell entregue na etapa 1

Index.html/Script.html preservam os componentes de boletos e acrescentam menu lateral recolhível no Web App. Mostra as sete etapas em ordem, com Boletos disponível e outras seis em breve; não transforma as 18 tabelas em 18 telas. Em tela menor, inicia recolhido. Há atualização da lista, diagnóstico e ajuda de boletos/recuperação.

A sidebar do editor Sheets não foi implementada. Tema e controle de aparência são os mesmos do ZIP, com preferência no navegador. Busca/FAQ e ajuda específica das outras etapas continuarão a nascer com essas funcionalidades. Verificação visual, foco real e acessibilidade no navegador permanecem pendentes; os testes de código cliente em DOM simulado não comprovam layout.

## Interface entregue em 0.2.0

Sidebar do Web App habilita licitações, empenhos, compras, envios, NF, boletos e cadastros. As áreas operacionais têm listas com busca/filtro e fichas com itens, detalhes opcionais, parcelas, links/upload, contexto e histórico. O empenho apresenta a conferência de quantidades; a compra compara o produto comprado com o comprometido e mostra boletos vinculados. A ajuda da versão explica NF externa, recusa, prazos informados e recuperação de pedidos. Temas originais preservados. DOM local testado; inspeção visual/teclado/celular em navegador real ainda pendente, conforme relatório atual.

## Pedido e entrega de 0.2.1

Caio pediu escolha visual entre abas e sidebar e reforçou UX amigável para leigos. O Web App agora possui botão de alternância e preferência local. A revisão orienta as fichas por situação, explica resultados por produto/remessas parciais, indica campos obrigatórios, mostra campos pertinentes conservando valores e usa ações como Registrar entrega. O esquema e as regras comerciais permanecem. Não houve teste de usabilidade com usuários. [RELATORIO_UX_0_2_1.md](RELATORIO_UX_0_2_1.md).

## Interface entregue em 0.3.0

Recebimentos agora é a sétima área habilitada nos dois visuais. Mostra parcelas com órgão/NF, saldo e situação, busca/filtros e ficha com movimentos, créditos corrigidos e histórico. As ações distinguem dinheiro, retenção confirmada, comprovante, estorno inteiro, ajuste de data e anotação de cobrança.

Visão geral é apoio ao processo, separado das sete áreas; apresenta saldos atuais, caixa conhecido por período, fornecedores, alertas e conferência do encerramento/reabertura. Ganhos ainda sem empenho aparecem no processo e na confirmação de fechamento.

Ajuda/FAQ explicam retenção prevista versus confirmada, crédito parcial, correção sem transferência bancária, pagamento de fornecedor separado e recuperação. Rascunhos/arquivos não são descartados por leitura com erro ou troca de visual; descarte é explícito. Valores financeiros não ficam em armazenamento local.

A interface usa linguagem orientada à ação, sem exigir preenchimento das abas técnicas. Os testes locais incluem DOM simulado; layout real, teclado, telas menores e usabilidade com leigos continuam pendentes. [Manual](MANUAL_OPERACAO.md), [relatório](RELATORIO_ETAPA_3.md).

## Central entregue em 0.3.1

O padrão GRADIP foi lido e adaptado: conteúdo/estilo/UI separados, home, guias por área, busca, problemas, 17 FAQs e entradas contextuais. A ajuda antiga em bloco único foi substituída.

Diálogo próprio preserva o controlador da ficha; ESC fecha apenas ajuda, Tab permanece nela, fundo/rolagem/foco são restaurados. Conteúdo usa regras reais, sem promessas acadêmicas/bancárias ou contatos inventados. [Arquitetura e fontes](CENTRAL_DE_AJUDA.md), [atualização](INSTALACAO_AJUDA_0_3_1.md), [evidências e limites](RELATORIO_AJUDA_0_3_1.md).

