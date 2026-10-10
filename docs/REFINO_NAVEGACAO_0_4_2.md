# Navegação com ícones e elevação — 0.4.2

Caio pediu ícones prontos para cada opção do menu lateral e das abas, com brilho e uma leve elevação ao passar o mouse. App 0.4.2, esquema 2 e cálculo 1.

## Ícones e aparência

Foram incorporados 13 ícones do catálogo Lucide Static **1.55.0**, diretamente em Index.html. Os elementos gráficos são os do catálogo; não foram desenhados ícones próprios nem acrescentados arquivos SVG ao projeto. Não há fonte, CDN ou biblioteca JavaScript para carregar os ícones. Avisos ISC e MIT do pacote estão no comentário do próprio HTML, inclusive na cópia instalada no Apps Script.

| Opção | Ícone Lucide |
| --- | --- |
| 1. Licitações | gavel |
| 2. Empenhos | clipboard-check |
| 3. Compras | shopping-cart |
| 4. Envios | truck |
| 5. Notas fiscais | file-text |
| 6. Boletos do fornecedor | barcode |
| 7. Recebimentos na conta | badge-dollar-sign |
| Visão geral | layout-dashboard |
| Órgãos | landmark |
| Fornecedores | store |
| Conferir base | database |
| A pagar | wallet |
| Pagos | circle-check |

Os ícones têm um fundo discreto, borda arredondada e cores dos temas existentes. O menu lateral ficou mais largo, com linhas compactas para acomodar ícones e rótulos. Os mesmos sete botões continuam atendendo à apresentação em abas.

Com mouse, cada opção sobe **3 px** em uma transição de **180 ms**, recebe sombra e brilho azul. Durante o clique, a elevação diminui para 1 px. A seleção conserva destaque próprio; o foco por teclado recebe contorno e brilho. O efeito não modifica tamanho ou posição dos demais elementos.

No toque, não há elevação por hover. Com `prefers-reduced-motion: reduce`, não há deslocamento nem transição. As abas mantêm rolagem horizontal em telas pequenas, com espaço para o efeito dentro da faixa. Os ícones são decorativos, com `aria-hidden` e `focusable="false"`; os nomes e números das etapas continuam presentes nos botões.

## Aplicar em um projeto 0.4.1

1. Substitua o conteúdo completo de [Index.html](../appsscript/Index.html).
2. Em [Configuracao.gs](../appsscript/Configuracao.gs), altere somente `APP_VERSAO` para `'0.4.2'`, preservando seus IDs e demais configurações.
3. Salve e selecione uma nova versão na implantação existente para atualizar a URL do Web App.

Não é necessário criar arquivos no Apps Script nem executar migração adicional. O projeto completo continua com 30 arquivos. Para a instalação inicial, use o [guia completo da calculadora](INSTALACAO_CALCULADORA_0_4_0.md) com os fontes atuais.

## Validação

Os **136 testes locais existentes** e `npm run check` passaram. O roteiro Chromium percorreu as sete áreas, boletos, navegação, ajuda, temas e celular com serviços sintéticos.

A inspeção visual local conferiu os temas claro/escuro, menu/abas e celular. O hover medido subiu exatamente 3 px, preservou largura/altura e não fez chamadas ao servidor. Com movimento reduzido, o transform ficou em `none`. Não houve erros JavaScript nem overflow horizontal da página; a faixa de abas tem sua própria rolagem.

A publicação do código no GitHub não atualiza o projeto Google. A conferência na implantação do usuário permanece separada da validação local.

Fontes do catálogo: [Lucide Static](https://lucide.dev/guide/static), [ícones](https://lucide.dev/icons), [licença](https://lucide.dev/license) e [pacote 1.55.0](https://www.npmjs.com/package/lucide-static/v/1.55.0).
