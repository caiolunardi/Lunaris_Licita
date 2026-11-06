# Arrastar e soltar comprovante — versão 0.5.3

Pedido de Caio em 14/10/2026: arrastar e soltar o arquivo no campo de anexo do modal. Base: 511d9141d72ad50374dc4058ba45a629526fc0ce (0.5.2).

## Uso e comportamento

Em Anexar/Substituir comprovante ou Confirmar pagamento, arraste um PDF/imagem para a área tracejada. Ela recebe destaque durante o arraste, apresenta o nome/tamanho e conserva Escolher comprovante/Trocar arquivo para seleção por botão/teclado. Você ainda confirma Salvar comprovante, Substituir comprovante ou o pagamento; soltar o arquivo não faz upload sozinho.

Aceita um arquivo por vez, com conteúdo e até 10 MB. Tipo inválido, vazio, excesso de tamanho ou múltiplos arquivos mostram erro e não selecionam comprovante. Soltar texto sem arquivo ou fora da área não escolhe anexo; a prevenção de navegação acidental para arquivo continua. Arquivo/data/valor são conservados na ajuda e na confirmação de descarte. Remontar a ficha conserva o File e os eventos continuam funcionando por delegação.

Usa escolherComprovanteBoleto, a mesma validação do seletor; não há outro contrato de upload. Campo, link por BoletoID, pasta, hash/diário/reenvio, pagamento, observações, autenticação e limites são os da 0.5.2. Esquema 3 / cálculo 1 / 19 abas/324 campos / 30 fontes; nenhuma coluna, pasta ou migração nova. A aparência usa zonaArquivo, o CSS existente no Index.html.

## Atualizar sobre 0.5.2

Substitua o conteúdo completo dos três arquivos:

| Arquivo | Mudança |
| --- | --- |
| [Script.html](../appsscript/Script.html) | Área tracejada, realce e eventos dragenter/dragover/dragleave/drop delegados |
| [LunarisAjuda.html](../appsscript/LunarisAjuda.html) | Guia orienta arrastar ou escolher arquivo |
| [Configuracao.gs](../appsscript/Configuracao.gs) | APP_VERSAO 0.5.3; preserve IDs/pastas e ESQUEMA_VERSAO 3 |

Salve e publique Nova versão da implantação existente; reabra /exec. Index.html, backend, manifesto e esquema permanecem idênticos à base 0.5.2. Para instalação anterior, aplique todo o conjunto atual e [o guia de comprovantes](COMPROVANTES_BOLETOS_0_5_2.md), com a preparação do esquema 3 quando necessária.

## Validação e limites

207 testes locais aprovados (204 anteriores + 3 DOM de arraste) e verificação estática. DOM cobre realce/limpeza, drop em filho da área, tipo/tamanho/vazio/múltiplos, texto/fora da área, data/valor e eventos após remontagem, sem RPC ao escolher.

Roteiro Chromium de comprovantes usa DragEvent, DataTransfer e File reais: drop nos dois modos, múltiplos/fora da área, destaque e bytes do PDF efetivamente gravados pelo backend sintético. Conserva ajuda/descarte, resposta perdida, substituição, pagamento e recuperação; cinco larguras/temas, capturas celular/desktop inspecionadas. O roteiro das sete áreas também passou. Chromium 148.0.7778.0 / Playwright 1.62.1.

As regressões de calculadora e contas/observações foram aprovadas na 0.5.2; seus contratos/arquivos não mudaram nesta revisão. Não houve escrita na base/Drive reais ou atualização da implantação Google. O ensaio no Google permanece separado; os eventos de arraste são exercitados no navegador e não representam teste de todo gerenciador de arquivos/sistema operacional.
