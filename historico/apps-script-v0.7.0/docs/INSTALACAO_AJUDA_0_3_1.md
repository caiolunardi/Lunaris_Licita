# Atualização — Central de Ajuda 0.3.1

App 0.3.1, esquema 1. A publicação no GitHub não atualiza o projeto Google automaticamente.

## Se você já instalou 0.3.0

Crie estes três arquivos HTML:

| Nome no editor | Fonte |
| --- | --- |
| LunarisAjuda | [LunarisAjuda.html](../appsscript/LunarisAjuda.html) |
| LunarisAjudaEstilos | [LunarisAjudaEstilos.html](../appsscript/LunarisAjudaEstilos.html) |
| LunarisAjudaUI | [LunarisAjudaUI.html](../appsscript/LunarisAjudaUI.html) |

Substitua os sete arquivos abaixo pelo conteúdo completo atual:

| Arquivo | Motivo |
| --- | --- |
| Configuracao.gs | Apenas APP_VERSAO: 0.3.1 |
| Index.html | Includes, botão global e gatilhos de ajuda |
| Script.html | Retira abertura da ajuda pelo modal comercial e acrescenta gatilho no boleto |
| InterfaceFluxo.html | Guia da ficha e das parcelas |
| Fluxo.html | Direciona a ajuda para a área atual |
| InterfaceFinanceiro.html | Gatilhos de recebimentos/indicadores/ficha |
| FinanceiroCliente.html | Guia conforme parcela ou encerramento |

Os demais arquivos do app ficam preservados. São **24 arquivos no projeto completo**: 12 scripts, 11 HTMLs e manifesto. Não copie package.json, testes ou documentos para o Apps Script. Não é necessário npm para usar a central no Google.

Não há nova aba, campo, migração ou escopo de autorização. Numa base pronta no esquema 1, não recrie/limpe a planilha.

## Instalação completa ou versão anterior

Use a lista de 21 arquivos da [etapa 3](INSTALACAO_ETAPA_3.md) com o conteúdo atual e acrescente os três HTMLs desta página. Conserve a configuração do ambiente, evite funções duplicadas e resolva pedidos pendentes antes de trocar a versão.

## Publicar e conferir

1. Guarde a versão anterior dos arquivos e uma cópia da base para ensaio.
2. Instale os arquivos acima. Não apague histórico, pedidos ou documentos.
3. Em Implantar → Gerenciar implantações, selecione uma nova versão. Salvar só no editor não atualiza a URL publicada.
4. Reabra o Web App e confira App 0.3.1 / Esquema 1 no diagnóstico.
5. Abra Ajuda no cabeçalho; teste Comece aqui, guias, problemas, busca e FAQ.
6. Abra uma ficha, preencha campos e selecione um arquivo. Abra o guia contextual e feche por ESC: apenas a ajuda deve fechar, com os dados e o arquivo preservados.
7. Confira resultado incerto/anexo, navegação por teclado, ambos os visuais e os temas/telas menores numa cópia antes da transição de trabalho.

## Homologação da ajuda

| Conferência | Esperado |
| --- | --- |
| Busca por RETENÇÃO / retencao | Resultados equivalentes e contagem acessível |
| Busca por voltagem | Encontra recusa pelo sinônimo |
| Busca por duas remessas | Encontra a pergunta pelo texto visível |
| Busca sem resultado | Orientação e botão Limpar |
| Navegar após busca | Guia solicitado aparece sem filtro residual |
| FAQ encontrado na resposta | Resposta legível; limpeza restaura estado anterior |
| Tab e Shift+Tab | Foco permanece na central |
| Fechar por botão/ESC/fundo | Foco retorna; nenhuma ficha de fundo é fechada |
| Ajuda durante cadastro/pagamento/crédito | Campos, arquivo e pedido preservados |
| Claro/Escuro/Sistema | Mesmos controles/conteúdo e atualização pelos tokens |
| 360, 390, 480, 768 px e desktop | Busca, fechar, navegação e conteúdo alcançáveis |

**117 testes locais aprovados.** DOM/foco são simulados; layout real, usabilidade e Google real continuam pendentes. O Chromium padrão não pôde ser instalado; alternativa também encerrou antes de iniciar os cenários.

Veja [CENTRAL_DE_AJUDA.md](CENTRAL_DE_AJUDA.md) e [RELATORIO_AJUDA_0_3_1.md](RELATORIO_AJUDA_0_3_1.md).
