# Central de Ajuda — Lunaris 0.5.3

## Conteúdo atual — contas mensais 0.7.0

Guia na seção Boletos e contas cobre Repetir todo mês, arquivo opcional, observações somente no primeiro mês, meses curtos, competência individual, valor futuro, término e indicadores. Abertura contextual preserva os dois novos formulários e os arquivos existentes. FAQ/mecanismo local e temas preservados. [Contrato e instalação](CONTAS_RECORRENTES_0_7_0.md).


## Atualização 0.6.1

O guia existente de notificações passa a explicar próximos boletos por quantidade (1–50, padrão cinco), sem limite de data; vencidos/hoje completos, recorte/totais explícitos e prévia com número não salvo. Sem abertos: mensagem curta. Não foram acrescentadas seções/FAQs; busca e rascunho mantidos. [Regra e atualização](NOTIFICACOES_BOLETOS_0_6_1.md).

## Atualização 0.6.0

Acrescentado um guia pesquisável em Boletos e contas para configurar dias/horários/destinatários, repetir os três grupos, visualizar sem enviar, ativar/pausar e conferir problemas. A ajuda abre sobre o modal de notificações sem apagar rascunho. Mesmas 14 seções/19 FAQs; um novo card de orientação. [Contrato e instalação](NOTIFICACOES_BOLETOS_0_6_0.md).

Caio pediu ler o padrão de guias/FAQ dos sistemas IPUSP e implementá-lo no app de licitações. A adaptação usa o contrato GRADIP e conteúdo conferido contra o Lunaris 0.3.0. Os comentários solicitados na etapa anterior permanecem obrigatórios.

## Referência consultada

Repositório Sistemas_IPUSP_GoogleScript, main em [5d961f4069e74eec16369860c3da74a79195af93](https://github.com/caiolunardi/Sistemas_IPUSP_GoogleScript/tree/5d961f4069e74eec16369860c3da74a79195af93).

| Referência | Aplicação no Lunaris |
| --- | --- |
| [Arquitetura](https://github.com/caiolunardi/Sistemas_IPUSP_GoogleScript/blob/5d961f4069e74eec16369860c3da74a79195af93/docs/ajuda/HELP_ARCHITECTURE.md) | Conteúdo, estilos e UI separados; nenhum backend para ajuda |
| [Modelo de conteúdo](https://github.com/caiolunardi/Sistemas_IPUSP_GoogleScript/blob/5d961f4069e74eec16369860c3da74a79195af93/docs/ajuda/HELP_CONTENT_MODEL.md) | Atalhos por tarefa, passos, sintomas e FAQ com resposta direta |
| [Implementação](https://github.com/caiolunardi/Sistemas_IPUSP_GoogleScript/blob/5d961f4069e74eec16369860c3da74a79195af93/docs/ajuda/HELP_IMPLEMENTATION.md) | Atributos data-gradip-help, IDs semânticos e corpus de busca |
| [Acessibilidade](https://github.com/caiolunardi/Sistemas_IPUSP_GoogleScript/blob/5d961f4069e74eec16369860c3da74a79195af93/docs/ajuda/HELP_UX_ACCESSIBILITY.md) | ESC, foco, teclado, rolagem, FAQ semântico e telas menores |
| [Privacidade](https://github.com/caiolunardi/Sistemas_IPUSP_GoogleScript/blob/5d961f4069e74eec16369860c3da74a79195af93/docs/ajuda/HELP_SECURITY_PRIVACY.md) | Ajuda sem identificadores privados, dados reais ou detalhes de arquitetura |
| [Checklist](https://github.com/caiolunardi/Sistemas_IPUSP_GoogleScript/blob/5d961f4069e74eec16369860c3da74a79195af93/docs/ajuda/HELP_CHECKLIST.md) | Distinguir teste local de homologação real |
| [Componentes compartilhados](https://github.com/caiolunardi/Sistemas_IPUSP_GoogleScript/tree/5d961f4069e74eec16369860c3da74a79195af93/shared/ajuda) | Template, tokens e comportamento de referência |
| [Ajuda do Painel](https://github.com/caiolunardi/Sistemas_IPUSP_GoogleScript/tree/5d961f4069e74eec16369860c3da74a79195af93/sistemas/painel-solicitacoes/src) | Exemplo de home, atalhos e navegação por assunto |

Também foram lidos README/CLAUDE, diretrizes de UX, receitas, tema/checklist, visão geral de segurança e o registro AJUDA.md da Estrutura Curricular. Esse último documenta escopo futuro: não foi tratado como implementação já homologada.

A identidade comercial Lunaris permanece. Textos, marcas, contatos e regras acadêmicas do IPUSP não são conteúdo do app.

## Conteúdo disponível

14 seções; 40 unidades de orientação e 19 perguntas frequentes. A versão 0.4.0 acrescentou o guia de cálculo/cotações; a 0.5.0 atualiza Boletos e contas e acrescenta duas FAQs sobre beneficiário independente e filtros. A versão 0.5.1 acrescenta o guia de observações por boleto, com edição posterior e busca. A versão 0.5.2 acrescenta o guia de anexos de comprovantes. A versão 0.5.3 orienta arrastar ou escolher o comprovante na mesma área. A quantidade resulta da cobertura das tarefas, não de uma quota de FAQ.

| Seção / ID | Assuntos |
| --- | --- |
| Comece aqui / ajuda-inicio | Atalhos por necessidade, percurso e escolha do visual |
| Cadastros / ajuda-cadastros | Órgão, fornecedor, nomes equivalentes e legado |
| Licitação / ajuda-licitacoes | Produtos, proposta, resultado, ganho e estimativa |
| Empenho / ajuda-empenhos | Demanda confirmada, documento, endereço e andamento |
| Compra / ajuda-compras | Produto comprometido, custo e títulos vinculados |
| Envio / ajuda-envios | Remessa parcial, despacho, aceite, recusa e limites da troca |
| NF / ajuda-notas | Documento externo, faturamento, parcelas e retenção prevista |
| Boletos e contas / ajuda-boletos | Cadastro por tipo, categoria/beneficiário/descrição, filtros/busca/total, pagamento efetivo e desfazer |
| Recebimentos / ajuda-recebimentos | Crédito parcial, retenção confirmada, estorno, prova e cobrança |
| Visão geral / ajuda-encerramento | Saldos versus período, fechamento/reabertura e fornecedor separado |
| Calculadora / ajuda-calculadora | Bases dos custos, margem, salvar/buscar/consultar/reutilizar e fechamento somente X |
| Problemas / ajuda-problemas | Resultado incerto, anexo, conflito, quantidades e totais suspensos |
| FAQ / ajuda-faq | Dúvidas reais respondidas de forma direta |
| Sobre / ajuda-sobre | Alcance da versão e encaminhamento ao responsável |

A home tem atalhos por tarefa. Fora da busca, aparece um guia por vez; a navegação interna permite voltar a qualquer assunto.

## Arquivos e integração

- [LunarisAjuda.html](../appsscript/LunarisAjuda.html): conteúdo estático e semântica.
- [LunarisAjudaEstilos.html](../appsscript/LunarisAjudaEstilos.html): central, gatilhos e tokens existentes.
- [LunarisAjudaUI.html](../appsscript/LunarisAjudaUI.html): navegação, busca, FAQ, foco e proteção de fundo.

Index inclui estilos no head, conteúdo no body e UI depois do conteúdo. O helper existente é reutilizado. Não há framework/dependência nova de produção.

O botão global Ajuda fica no cabeçalho, com o ID anterior preservado. Há gatilhos em listas/fichas operacionais, parcelas da NF, boletos/cadastro/pagamento e financeiro/encerramento. Um mapa único associa área a guia. A ficha de documento relacionado usa sua própria área, não a tela de origem.

## Busca e FAQ

Busca local ignora caixa/acentos e exige todos os termos, em qualquer ordem. O corpus inclui título da seção, texto do item e sinônimos em data-search. Metadados complementam o texto, sem substituí-lo. A contagem anuncia unidades de orientação, não ocorrências de palavras.

Uma busca mostra as seções/unidades encontradas e expande respostas FAQ correspondentes para que o resultado fique legível. Limpar restaura o guia e os estados de FAQ anteriores à busca. Navegar para outro assunto limpa o filtro que poderia escondê-lo.

Perguntas são botões com aria-expanded/aria-controls e painéis estáveis. É possível abrir várias respostas. Não há HTML montado a partir da busca.

## Ajuda sobre uma ficha aberta

O modal comercial tem um controlador próprio. Reusar sua abertura para ajuda substituiria a referência da ficha e poderia fechar o formulário errado. Por isso a central usa um diálogo independente.

Enquanto a ajuda está aberta, o fundo recebe inert/aria-hidden com seus valores anteriores guardados. O overflow inline do body é guardado/restaurado exatamente; o bloqueio de rolagem da ficha não é removido. ESC e Tab são tratados em captura para não chegar ao modal de fundo.

Fechar por botão, ESC ou overlay fecha somente a central, restaura os atributos e devolve foco ao gatilho visível; se ele deixou de existir/ficou indisponível, usa o botão global. Campos, seleção de arquivo, rascunho, revisão e pedido não são coletados, zerados ou gravados. A ajuda não chama o fechamento/descarte da ficha.

## Limites editoriais e manutenção

Conteúdo deriva das regras já implementadas. Não promete acesso bancário, emissão de NF, cobrança automática, prazo jurídico, lucro final ou tratamento de substituição não suportado. Não inventa um contato de suporte: orienta procurar o responsável pelo próprio sistema.

Ao mudar uma regra, revisar guia, problema e FAQ relacionados na mesma rodada. IDs de assunto permanecem estáveis mesmo se títulos/ordem mudarem. Informações mutáveis devem seguir a tela/fonte real: por exemplo, a ajuda manda conferir a antecedência exibida no painel, sem fixar uma política universal de prazo.

Evidências e limites: [RELATORIO_AJUDA_0_3_1.md](RELATORIO_AJUDA_0_3_1.md). Atualização: [INSTALACAO_AJUDA_0_3_1.md](INSTALACAO_AJUDA_0_3_1.md).

