# Instalação da calculadora — registro da entrega 0.4.0/0.4.2

**Guia histórico:** para instalar os fontes atuais 0.5.0 / esquema 3, use [INSTALACAO_BOLETOS_0_5_0.md](INSTALACAO_BOLETOS_0_5_0.md). A lista abaixo conserva a atualização da calculadora a partir de 0.3.1; não representa a versão atual ou comprovação da implantação Google.

App 0.4.2, esquema 2, contrato matemático 1. Publicar no GitHub não instala uma nova versão no Google Apps Script.

**Fontes atuais: 0.4.2.** Este guia conserva o escopo da instalação completa. Use os arquivos atuais do repositório; o diagnóstico mostrará App 0.4.2 / Esquema 2. Para um projeto 0.4.1, siga [a atualização visual](REFINO_NAVEGACAO_0_4_2.md). Para um projeto 0.4.0 com o erro de sintaxe, aplique também [a correção do motor](CORRECAO_PRECIFICACAO_0_4_1.md).

## Estado da base real

Em 10/10/2026 foi criada e conferida a aba `CotacoesPrecos` na base `1S4cBLHNpPPLmTJqZ0pBLvTIfBQeIjKwY-5p8i58-Gwk`: 26 cabeçalhos em A1:Z1, primeira linha congelada, formatos de moeda/quantidade/percentuais/data e filtro. Não foram inseridas cotações de exemplo. As 18 abas anteriores conservaram seus IDs, ordem e propriedades de grade.

`Configuracoes.VersaoEsquema` permanece em 1 e o estado anterior permanece concluído. Essa separação permite continuar usando o app antigo até instalar os fontes novos. A preparação do app 0.4.0 confere todas as tabelas e só então marca o esquema 2. Não altere a versão manualmente.

## Atualizar um projeto 0.3.1

Acrescente os seis arquivos abaixo. No editor, scripts têm extensão `.gs`; para os arquivos HTML, selecione **HTML** e informe o nome sem extensão.

| Arquivo novo | Responsabilidade |
| --- | --- |
| [PrecificacaoMotor.gs](../appsscript/PrecificacaoMotor.gs) | Motor matemático privado do servidor |
| [Precificacao.gs](../appsscript/Precificacao.gs) | Salvar, listar, consultar e retomar cotações |
| [PrecificacaoMotorCliente.html](../appsscript/PrecificacaoMotorCliente.html) | Cópia gerada do mesmo motor para simulação imediata |
| [CalculadoraEstilos.html](../appsscript/CalculadoraEstilos.html) | Estilos nos temas existentes |
| [InterfaceCalculadora.html](../appsscript/InterfaceCalculadora.html) | Modal, formulário e histórico |
| [CalculadoraUI.html](../appsscript/CalculadoraUI.html) | Interações, busca, consulta e recuperação |

Substitua pelo conteúdo completo atual estes oito arquivos:

| Arquivo atualizado | Mudança |
| --- | --- |
| [Configuracao.gs](../appsscript/Configuracao.gs) | App 0.4.2 / esquema 2 |
| [Esquema.gs](../appsscript/Esquema.gs) | Nova tabela com 26 campos |
| [Inicializacao.gs](../appsscript/Inicializacao.gs) | Migração aditiva 1 → 2 e formato de pontos percentuais |
| [Operacoes.gs](../appsscript/Operacoes.gs) | Aplicação recuperável do salvamento da cotação |
| [FluxoOperacional.gs](../appsscript/FluxoOperacional.gs) | Histórico separado da carga das sete etapas |
| [Fluxo.html](../appsscript/Fluxo.html) | Correção do preenchimento de endereço em fichas que não têm esse campo |
| [Index.html](../appsscript/Index.html) | Ícone no cabeçalho, modal e includes |
| [LunarisAjuda.html](../appsscript/LunarisAjuda.html) | Guia de cálculo e consulta |

O projeto completo tem **30 arquivos: 14 scripts, 15 HTMLs e o manifesto**. Preserve as configurações de IDs do seu ambiente e evite funções duplicadas. Não copie `tests`, `tools`, documentos ou `package.json` para o Google. O app de produção não depende de npm.

## Preparar e publicar

1. Resolva pedidos pendentes e guarde a versão anterior dos fontes. Use uma cópia da base para o ensaio completo.
2. Instale os arquivos novos e atualizados. Confira `appsscript.json`: runtime V8 e acesso privado já definidos no projeto.
3. Execute `prepararBase` no editor autenticado como proprietário. Repita se o resultado indicar preparação em andamento. Alternativamente, use **Base de dados → Conferir e completar preparação** na nova versão do Web App.
4. Confira diagnóstico: **App 0.4.2 / Esquema 2**, base pronta e 19 tabelas. `CotacoesPrecos` já criada deve ser reconhecida e preservada; nenhuma limpeza é necessária.
5. Em **Implantar → Gerenciar implantações**, edite a implantação existente e selecione uma nova versão. Salvar no editor apenas não atualiza a URL publicada.
6. Reabra a URL e execute a conferência abaixo. Registre a versão de implantação e o resultado do ensaio.

Não execute o app antigo contra uma base já preparada no esquema 2: ele recusará uma versão mais nova. Para voltar os fontes, mantenha os dados e planeje a compatibilidade; não apague histórico nem reduza a versão da base manualmente.

## Conferência no Google

| Ação | Resultado esperado |
| --- | --- |
| Ícone no topo, nas duas navegações | Abre Calculadora / Cotações salvas |
| Clique fora ou Escape | Calculadora continua aberta |
| X, seguido de reabertura na mesma página | Fecha, devolve foco e conserva os campos |
| Quantidade 10, custo 100, compra 5%, frete total 50, outros 2/unidade, venda 10%, margem 20% | Preço unitário 160; receita 1.600; lucro total 320 |
| Objetivo de lucro nominal ou teste de preço | Resultados por unidade e total, perda identificada quando aplicável |
| Salvar descrição + fornecedor + referência | Uma linha em CotacoesPrecos, um pedido e um evento de histórico |
| Busca `friopecas` para nome com acento | Encontra a cotação |
| Ver cotação e Usar como nova cotação | Consulta original intacta; novo salvamento cria outra linha com origem |
| Resposta de salvamento incerta | Confere/retoma o mesmo pedido sem duplicar |
| Ajuda, teclado, claro/escuro e celular | Controles alcançáveis e campos preservados |

Resultados locais e limite da validação estão no [relatório da entrega](RELATORIO_CALCULADORA_0_4_0.md). Regras e bases de incidência estão no [contrato da calculadora](CALCULADORA_DE_PRECOS.md).

## Manutenção do motor

`PrecificacaoMotor.gs` é a fonte única. Depois de alterá-lo, rode `npm run generate:calculator` e inclua o HTML gerado no mesmo commit. `npm run check` recusa uma cópia divergente. Mudança matemática futura precisa incrementar a versão do contrato e preservar a consulta dos snapshots anteriores.

Desde a 0.4.1, testes e conferência estática também validam a sintaxe dos dois motores em perfil ES2019 conservador. Use BigInt(valor), preservando a compatibilidade sintática observada no editor; consulte a correção para a evidência e os limites desse teste.
