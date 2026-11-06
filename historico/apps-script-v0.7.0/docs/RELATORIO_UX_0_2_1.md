# Navegação e clareza — app 0.2.1

Caio pediu uma escolha entre abas e sidebar, como preferência visual de cada usuário, e reforçou que as telas precisam ser compreensíveis para pessoas leigas.

## Navegação entregue

- Botão **Usar abas / Usar menu lateral** junto ao botão Menu.
- Usa os mesmos botões e painéis: muda a apresentação sem recarregar dados, criar uma segunda tela ou gravar na planilha.
- Conserva a etapa aberta, busca/filtros, formulários, arquivo escolhido e pedido em conferência.
- Preferência salva no navegador em `lunaris-navegacao-v1`; padrão menu lateral. Bloqueio do armazenamento mantém a troca na visita atual e informa a limitação.
- No celular, a escolha por abas permanece; a faixa rola horizontalmente dentro de seu próprio espaço. Em modo lateral, mantém o comportamento recolhível já existente.
- Abas do Web App têm seleção/painel identificados e navegação de foco por setas, Home e End; Enter/Espaço abrem a etapa. Cadastros e ajuda permanecem numa faixa auxiliar.
- Essa escolha não altera a faixa de abas nativas do Google Sheets.

## Revisão da UX

A versão anterior já tinha rótulos em português, preenchimento a partir do documento anterior e detalhes opcionais recolhidos. A revisão encontrou fichas densas, um texto genérico de rascunho que não se aplicava a envio, identificadores técnicos em todas as opções e ações pouco específicas.

| Ajuste | Exemplo aplicado |
| --- | --- |
| Orientação por área | Licitação explica produtos/resultados; envio explica planejamento, despacho e entrega; NF informa que registra emissão externa |
| Linguagem dos campos | “O que o órgão quer comprar?”, “Produto que vamos oferecer”, “Custo de uma unidade” |
| Resultado por produto | “Ainda sem resultado”, “Ganhamos este produto” e “Não ganhamos este produto”; texto explica que os resultados podem diferir |
| Campos conforme o momento | Quantidade/preço final de ganho aparecem quando aplicáveis; aceite/recusa e dados de entrega aparecem na entrega; dados já preenchidos continuam visíveis para correção |
| Orientação antes de salvar | Campos obrigatórios sinalizados conforme situação; informações de confirmação, entrega, NF e cancelamento explicadas |
| Ações específicas | “Salvar rascunho”, “Confirmar empenho”, “Confirmar compra”, “Registrar despacho”, “Registrar entrega”, “Registrar NF emitida” |
| Detalhes opcionais | Dados auxiliares de prazo permanecem em Mais detalhes; detalhes que passam a ser obrigatórios são abertos para revisão |
| Seleções legíveis | Identificador curto é reservado a opções de nomes repetidos que precisam ser distinguidas |
| Produtos/parcelas | Exemplos e explicações de unidade, características, quantidades aceitas/recusadas e pagamentos esperados |
| Correção de erros | Conserva o formulário, usa os rótulos apresentados e orienta conferir a mensagem antes de repetir |

A exibição condicional não apaga os valores. Por exemplo, mudar Ganho para Perdido conserva a quantidade anterior, mostrando-a para correção; o servidor continua impedindo salvar uma quantidade ganha incompatível. Confirmar/despachar/emitida são os mesmos estados internos de 0.2.0, apresentados com linguagem mais clara.

## Evidências e limites

**60 testes locais aprovados:** os 50 anteriores e 10 casos novos de navegação/clareza/preservação em DOM simulado. Conferidos preferência restaurada, comportamento com armazenamento bloqueado, escolha de abas no celular, foco por teclado, ausência de chamada ao servidor na troca, orientação por situação, sinalização dos campos, opções legíveis e conservação dos produtos/valores/observações em campos condicionais.

Verificação estática aprovada: sintaxe, includes, IDs estáticos, links, manifesto e dicionário. Backend operacional, esquema, inicialização, manifesto e temas permanecem iguais a 0.2.0; Configuracao mudou somente versão e comentário. Não houve mudança de campos, IDs ou regras comerciais.

Os testes são técnicos e simulados. Não houve teste de usabilidade com usuários leigos, inspeção visual em navegador real ou execução no Google nesta rodada. O roteiro opcional de navegador foi ampliado, mas seu executável continua ausente no ambiente. Legibilidade, foco real, largura das abas no celular e entendimento dos textos precisam de conferência no app implantado.

## Atualizar

Não há arquivo novo no projeto Apps Script. Substitua **Index.html, Script.html, Fluxo.html e InterfaceFluxo.html**. Em **Configuracao.gs**, atualize APP_VERSAO para `0.2.1`, preservando os IDs/pastas/fuso usados na instalação. Publique uma nova versão da implantação e reabra o app. O projeto completo continua com 18 arquivos.

Não execute uma limpeza ou recriação da base: o esquema continua 1. Instruções completas: [INSTALACAO_ETAPA_2.md](INSTALACAO_ETAPA_2.md).
