# Correção do motor de precificação — 0.4.1

Caio reportou no editor do projeto BOLETOS: **ParseError: Unexpected token ILLEGAL, linha 24, arquivo PrecificacaoMotor.gs**. Na versão 0.4.0, essa linha contém `10n`. Os testes em Node e Chromium aceitaram a sintaxe, mas não detectaram a rejeição observada no editor do Apps Script.

## Correção

As 28 ocorrências de literais BigInt no motor foram trocadas por chamadas equivalentes: `10n` virou `BigInt(10)`, `0n` virou `BigInt(0)`, e assim por diante. A cópia do navegador foi regenerada a partir da fonte GS. A aritmética inteira, as bases de incidência, os arredondamentos e os cinco objetivos permanecem iguais.

App **0.4.1**, esquema **2**, contrato de cálculo **1**. Esta correção não exige migração de dados nem criação de novas abas. As cotações salvas conservam o contrato existente.

## Aplicar no editor

Se já acrescentou os arquivos da calculadora 0.4.0, substitua o conteúdo completo destes dois arquivos:

| Arquivo | Tipo no editor | Atualização |
| --- | --- | --- |
| [PrecificacaoMotor.gs](../appsscript/PrecificacaoMotor.gs) | Script | Motor sem literais BigInt |
| [PrecificacaoMotorCliente.html](../appsscript/PrecificacaoMotorCliente.html) | HTML | Cópia gerada do motor corrigido |

Em [Configuracao.gs](../appsscript/Configuracao.gs), atualize somente `APP_VERSAO` para `'0.4.1'`, preservando IDs de planilha, pastas e demais ajustes do seu ambiente. Salve os arquivos e confirme que a mensagem de sintaxe desapareceu. O manifesto deve continuar com runtime V8.

Se estiver instalando a calculadora pela primeira vez, siga também o [guia completo de instalação](INSTALACAO_CALCULADORA_0_4_0.md), usando os fontes atuais 0.4.1. A preparação 1 → 2 continua necessária para a instalação inicial; não precisa ser repetida apenas por causa desta correção.

Para atualizar a URL publicada, acesse **Implantar → Gerenciar implantações**, edite a implantação existente e selecione uma nova versão. Salvar arquivos no editor não atualiza uma implantação versionada.

## Conferir no Google

1. Salve os dois motores e confirme a ausência do ParseError.
2. Abra a calculadora: quantidade 10, custo unitário 100, compra 5%, frete de compra total 50, outros custos 2 por unidade, venda 10%, margem 20%.
3. Confira preço unitário **R$ 160,00**, receita **R$ 1.600,00** e lucro total **R$ 320,00**.
4. Salve uma cotação, busque e consulte o registro. O servidor deve executar o mesmo cálculo exibido na simulação.

## Evidência local e limites

- O teste novo falhou antes da correção, identificando o literal na linha 24.
- Depois da correção, **136 testes locais passaram**, incluindo os 160 cenários matemáticos já existentes.
- `npm run check` verifica sintaxe, correspondência entre os motores, includes, comentários, links e 19 tabelas/320 campos.
- O roteiro da calculadora em Chromium passou: fechamento somente pelo X, foco, ajuda, cinco objetivos, salvar/buscar/consultar/reutilizar, paginação, resposta perdida, temas e tela móvel, com serviços sintéticos.
- Acorn 8.15.0, somente de desenvolvimento, valida os dois motores com um perfil sintático conservador ES2019, que rejeita os literais BigInt. Isso não é uma emulação do Apps Script nem prova de execução no Google.
- A execução no projeto Google e a atualização da implantação permanecem pendentes; o erro original foi observado na imagem enviada pelo usuário.

O [relatório 0.4.0](RELATORIO_CALCULADORA_0_4_0.md) conserva a evidência da entrega anterior. A documentação oficial descreve [limitações do runtime Apps Script](https://developers.google.com/apps-script/guides/v8-runtime#v8_runtime_limitations); o diagnóstico específico desta correção vem da imagem e da linha correspondente no código.
