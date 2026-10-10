# Relatório — Calculadora 0.4.0

Entrega autorizada em 10/10/2026. App 0.4.0, esquema 2, contrato de cálculo 1. O contrato foi publicado no commit `9f687a4e91348a44b6e406a07a315d61e6a8b18f` antes da implementação.

## Comportamento entregue

Ícone no cabeçalho abre um modal com simulação e histórico. Somente o X fecha a calculadora; clique fora, Escape, salvar e consultar mantêm o diálogo. Fechar/reabrir conserva a simulação na memória da página. Foco e atributos do fundo são preservados, incluindo a sobreposição da ajuda.

Quantidade, custo unitário, fretes e outros custos por unidade/total, percentuais adicionais sobre compra e percentuais sobre venda. Cinco objetivos: cobrir custos, margem sobre receita, lucro nominal por unidade, lucro total e teste de preço. A conferência apresenta custos, impostos, receita, lucro por unidade/total, margem e lucro sobre custo.

Simulação usa a cópia gerada do mesmo motor do servidor. Inteiros e razões calculam centavos; metas são verificadas pelo total efetivo da oferta. Salvar recalcula no servidor. O histórico preserva premissas/resultados, busca com acentos e paginação, consulta o snapshot e reutiliza como novo registro com origem.

## Alteração real da planilha

Base conferida por integração autenticada. As 18 abas anteriores estavam presentes e a preparação do esquema 1 estava concluída. Foi acrescentada `CotacoesPrecos`, ID de aba `810040026`, índice 18, 1.000 linhas e 26 colunas, A1:Z1 com os campos exatos de Esquema.gs. Cabeçalho formatado/congelado, filtro e tipos numéricos conferidos por leitura posterior. A2:Z2 permanece vazia; nenhum exemplo comercial foi gravado.

Metadados anteriores foram comparados antes/depois: os 18 IDs, índices e propriedades de grade permaneceram iguais. Somente a aba nova recebeu escritas. Configuração de versão/progresso permaneceu no estado anterior, para compatibilidade com o app instalado. A migração 1 → 2 será concluída pela preparação da versão nova.

## Validação executada

| Verificação | Resultado |
| --- | --- |
| Sintaxe, includes, IDs HTML, manifesto, links e dicionário | Aprovada; 19 tabelas/320 campos |
| Fonte única do motor / HTML gerado | Correspondência exata |
| Suíte local completa | 135 testes aprovados, zero falhas |
| Novos testes matemáticos/persistência | 18 testes, incluindo matriz de 160 cenários |
| Chromium da calculadora | Aprovado: cinco objetivos, somente X, foco/ajuda, salvar/buscar/consultar/reutilizar, paginação, busca atrasada e resposta perdida |
| Chromium do fluxo completo anterior | Aprovado: comercial/financeiro, boletos, anexo, ajuda, navegação, teclado, temas e celular |
| Base real: cabeçalhos, formatos e metadados | Conferidos após a escrita |

Casos relevantes: o mínimo de 10 × R$ 1.000 com compra 5% e venda 5% passa a R$ 1.105,27; R$ 1.105,26 deixa perda de R$ 0,03 no lote e é identificado como prejuízo. Metas nominais/percentuais verificadas após a oferta em centavos. Quantidade fracionária, zero, taxas múltiplas, precisão inválida e denominadores inviáveis cobertos.

Falhas após gravar cotação ou histórico retomam com uma linha/evento. Pedido com mesmo ID e outro conteúdo é recusado. Edição manual durante uma retomada é preservada e impede conclusão falsa. Consulta não apresenta linhas parcialmente salvas; outro usuário é recusado antes de abrir a planilha. Texto com fórmula permanece literal.

Navegador: calculadora em 1.280 × 900 e 390 × 844, claro/escuro, sem overflow do diálogo; resumo móvel e acesso aos detalhes conferidos. Fluxo/ajuda também percorridos em 360, 390, 480, 768 e 1.280 px, claro/escuro. Foram inspecionadas as capturas desktop/celular. A instalação padrão do binário Playwright retornou um arquivo inválido; o ensaio usou Chromium 148 obtido pelo pacote @sparticuz/chromium 148.0.0, via `LUNARIS_CHROMIUM_EXECUTABLE=/tmp/chromium`, sem dependência nova na produção ou no package.json do projeto. A extração dos recursos de fonte do pacote falhou; o executável já extraído funcionou com as fontes do ambiente.

O roteiro anterior tinha uma asserção incorreta sobre `input.files`, que o app limpa após guardar a referência do arquivo. Foi corrigida para conferir nome exibido e bytes enviados. O fluxo em Chromium revelou dois erros ao tentar preencher endereço em compra/NF, fichas sem esse controle; Fluxo.html passou a verificar sua existência e todo o percurso concluiu sem erro JavaScript.

## Implantação e limites

Não foi instalada/publicada uma versão no projeto Google Apps Script nesta entrega: o ID do projeto e sua implantação não foram disponibilizados. Código, testes, documentação e [instruções de atualização](INSTALACAO_CALCULADORA_0_4_0.md) permitem instalar os seis arquivos novos e oito atualizados.

Testes de backend/Chromium usam dados sintéticos e serviços simulados; não comprovam quotas, rede, permissão ou execução de BigInt no ambiente Google do projeto. A conferência de interação/cálculo na URL implantada continua necessária. A integração Sheets comprova somente a criação da aba/cabeçalhos/formatos reais.

Percentuais são informados pelo operador e incidem nas bases explicitadas; regras fiscais/créditos tributários/custos de bases diferentes não são determinados automaticamente. Consulta paginada retorna 15 linhas por página, mas o backend ainda lê as tabelas em memória. Sem editor/exclusão de cotação: reutilizar cria outra. Rascunhos sobrevivem ao X dentro da visita, não a um recarregamento da página.
