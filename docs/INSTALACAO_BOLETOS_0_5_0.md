# Instalação — preparação de boletos e outras contas, esquema 3

**Atualização mais recente:** [Comprovantes 0.5.2](COMPROVANTES_BOLETOS_0_5_2.md), seis fontes sobre 0.5.1 e sem nova migração. Para instalação anterior/inicial, usar todos os fontes atuais e a preparação do esquema 3 descrita neste guia. Configuracao/Inicializacao/Esquema devem pertencer ao mesmo conjunto; não marcar a versão da planilha manualmente.

**Fontes atuais: 0.5.2.** Para atualizar de 0.5.0, siga [Observações 0.5.1](OBSERVACOES_BOLETOS_0_5_1.md), incluindo Operacoes.gs. Este guia conserva a preparação 1/2 → 3 da entrega 0.5.0; para instalação anterior/inicial, use todo o conjunto atual de 30 fontes. O diagnóstico mostrará App 0.5.2 / Esquema 3; manifesto/estrutura não mudaram na revisão de observações.

App 0.5.0, esquema 3, cálculo 1. O GitHub contém os fontes; atualizar o projeto e a implantação do Google Apps Script é necessário para disponibilizar o recurso no app.

## Antes de substituir

1. Faça uma cópia de segurança da planilha e guarde os fontes e a configuração atual.
2. No app anterior, confira Operacoes e conclua os pedidos pendentes com a versão que os criou. A migração de esquema 1/2 bloqueia diante de qualquer pedido não concluído/não recusado, antes de acrescentar cabeçalhos.
3. Faça o primeiro ensaio em uma cópia da base, com pasta de documentos de teste. Ajuste PLANILHA_ID/PASTA_BOLETOS_ID e os valores das pastas em Configuracoes para que o ensaio não use arquivos da operação real.
4. Mantenha um único projeto escritor. Não deixe uma implantação antiga continuar gravando depois da migração.

O estado real da planilha não foi reconferido nesta entrega. Não marque VersaoEsquema manualmente e não crie/renomeie as quatro colunas para simular a preparação.

## Atualizar uma instalação 0.4.2

Substitua o conteúdo completo destes 12 arquivos pelos fontes atuais de [appsscript](../appsscript):

| Arquivo | Alteração |
| --- | --- |
| [Configuracao.gs](../appsscript/Configuracao.gs) | APP_VERSAO 0.5.0 / ESQUEMA_VERSAO 3; preserve IDs/pastas do seu ambiente |
| [Esquema.gs](../appsscript/Esquema.gs) | Quatro campos ao final de Boletos |
| [Inicializacao.gs](../appsscript/Inicializacao.gs) | Migração preservadora 1/2 → 3, conflito e pendência antes de efeitos |
| [Boletos.gs](../appsscript/Boletos.gs) | Tipos, categorias, cadastro/arquivo/pagamento e recuperação |
| [DocumentosEVinculos.gs](../appsscript/DocumentosEVinculos.gs) | Outra conta não pode ser vinculada à compra |
| [Financeiro.gs](../appsscript/Financeiro.gs) | Totais de todos e discriminação por tipo |
| [Index.html](../appsscript/Index.html) | Formulário, filtros e navegação Boletos e contas |
| [Script.html](../appsscript/Script.html) | Campos por tipo, filtros/busca e detalhes |
| [Fluxo.html](../appsscript/Fluxo.html) | Compra somente em boletos de fornecedor |
| [FinanceiroCliente.html](../appsscript/FinanceiroCliente.html) | Valores de fornecedores e outras contas nos indicadores |
| [InterfaceFinanceiro.html](../appsscript/InterfaceFinanceiro.html) | Orientação para ler os totais |
| [LunarisAjuda.html](../appsscript/LunarisAjuda.html) | Guia e duas perguntas frequentes adicionais |

Não há novo arquivo de produção. Os 30 arquivos completos continuam sendo 14 scripts, 15 HTMLs e o manifesto. Para instalação anterior à 0.4.2 ou inicial, use todo o conjunto atual de appsscript, conferindo que cada include possui seu HTML. A calculadora usa os dois motores atuais, já com a correção de sintaxe 0.4.1.

No editor, crie scripts/HTMLs pelo nome sem a extensão. O manifesto appsscript.json é o arquivo especial mostrado pelas configurações do projeto, não um script .gs ou HTML. Nesta revisão o manifesto e os escopos não mudaram. Não cole package.json, docs, tests ou tools no Apps Script; esses arquivos são de documentação/desenvolvimento.

## Preparação automática

Salvar os fontes não migra a base sozinho. Na primeira abertura autorizada da versão nova, obterDados chama a preparação. Se ainda houver trabalho, use a ação de continuar a preparação apresentada pelo app; os lotes conservam o progresso. Também é possível executar a entrada pública prepararBase no editor com a conta autorizada.

Na aba Boletos, as colunas A:S permanecem na ordem anterior, com dados/IDs/pagamentos preservados. Serão acrescentados os seguintes cabeçalhos:

| Coluna | Campo | Regra |
| --- | --- | --- |
| T | TipoBoleto | FORNECEDOR ou DIVERSO |
| U | CategoriaDespesa | Categoria em código estável, somente para DIVERSO |
| V | Beneficiario | Quem recebe a outra conta |
| W | DescricaoBoleto | Descrição opcional pesquisável |

A base passa a 19 abas/324 campos. Não há nova aba nesta atualização. Tipo ausente nos registros antigos vira FORNECEDOR; o app não deduz que um fornecedor chamado Enel era uma conta geral. Categorias, descrições, valor efetivo e datas desconhecidas não são inventados.

A preparação também reconhece uma instalação em esquema 1 e acrescenta CotacoesPrecos quando ausente. Só ao finalizar a conferência completa registra esquema 3 / estado CONCLUIDA. Cabeçalho/conteúdo incompatível, classificação inválida ou versão futura bloqueiam a preparação com diagnóstico; nenhuma coluna ocupada é sobrescrita.

## Conferir no Google e publicar

1. Verifique no diagnóstico App 0.5.0, Esquema 3 e preparação concluída; confira os cabeçalhos T:W e compare a cópia com o original.
2. Na cópia de homologação, cadastre Energia/Enel, Internet e Aluguel com arquivo de teste; confira que Fornecedores não ganhou registros. Teste também o boleto de fornecedor com compra.
3. Confira ambos os tipos em A pagar/Pagos, os filtros/busca, o total filtrado e Mostrar todos. Abra/feche a ajuda mantendo o arquivo.
4. Registre pagamento integral com data/valor efetivos e depois desfazer; confira histórico e valores separados na Visão geral. Confirme calculadora, abas/menu lateral e temas.
5. Com o ensaio aprovado, aplique o conjunto ao projeto operacional, mantendo seus IDs, pastas e configuração de acesso. Execute a preparação na base operacional.
6. Em Implantar → Gerenciar implantações, edite a implantação existente, escolha Nova versão e implante. Mantenha a execução como usuário que acessa e o público autorizado da instalação existente. Esta revisão não altera autenticação; cada usuário precisa conservar o acesso à base/pastas.
7. Abra o endereço /exec, atualize a página e confira a versão e o cadastro. Se outro projeto/implantação antiga escreve na mesma base, desative essa escrita.

Não retorne código antigo de esquema 1/2 a uma base que já contém esquema 3. Para um rollback, use a cópia anterior e a configuração correspondente, sem apagar os novos dados de trabalho. Cópia de planilha não duplica os arquivos do Drive; a pasta de teste e os links devem ser conferidos separadamente.
