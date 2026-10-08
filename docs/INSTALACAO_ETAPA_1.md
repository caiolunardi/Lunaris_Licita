# Instalação — etapa 1, versão 0.1.0

**Guia histórico. Para a versão atual 0.3.0 completa, use [INSTALACAO_ETAPA_3.md](INSTALACAO_ETAPA_3.md).**

> Registro histórico da versão 0.1.0. A pasta appsscript contém agora 0.2.0; para instalar/atualizar use [INSTALACAO_ETAPA_2.md](INSTALACAO_ETAPA_2.md) e consulte o [relatório atual](RELATORIO_ETAPA_2.md).

Esta entrega prepara as 18 abas do esquema 1 e adapta o controle de boletos. As outras seis etapas possuem tabelas e campos; suas telas e regras serão entregues depois. Os arquivos estão completos em [appsscript](../appsscript).

## Arquivos do projeto Google

| Arquivo | Responsabilidade |
| --- | --- |
| Configuracao.gs | IDs, versões, fuso, lote e limite de arquivo |
| Esquema.gs | As 18 abas e os 294 campos do dicionário |
| Utilitarios.gs | Acesso, trava, tabelas, datas, texto literal e hashes |
| Inicializacao.gs | Diagnóstico, criação, migração preservadora e ordem das abas |
| Operacoes.gs | Diário, consulta, retomada e histórico |
| Boletos.gs | Leitura, cadastro, pagamento e desfazer por ID |
| Codigo.gs | Entrada do Web App e inclusão dos arquivos HTML |
| Index.html | Página, navegação lateral, formulários e ajuda |
| Script.html | Interface e conferência dos pedidos |
| GradipTema.html | Tema recebido, preservado |
| GradipTemaControle.html | Seletor de aparência recebido, preservado |
| appsscript.json | V8, fuso, escopos e implantação privada |

`tests`, `package.json` e os documentos permanecem no GitHub. Não são arquivos do projeto Apps Script nem dependências para usar o app. Não há biblioteca externa de produção.

## Instalar e conferir numa cópia

1. No Google Sheets, faça uma cópia da planilha de trabalho. Preserve também uma cópia dos arquivos do projeto Apps Script atual.
2. Crie um projeto Apps Script para a homologação. Cadastre os sete arquivos de script e os quatro HTML com os nomes exatos da tabela. No editor, nomes de scripts normalmente aparecem sem a extensão `.gs`.
3. Ative a exibição do manifesto nas configurações do projeto e substitua `appsscript.json` pelo manifesto entregue. Não misture o `Codigo.gs` antigo com o novo: a versão entregue já substitui todas as funções antigas.
4. Em `Configuracao.gs`, troque `PLANILHA_ID` pelo ID da **cópia**. Para ensaiar uploads, use uma pasta de testes em `PASTA_BOLETOS_ID`. A pasta precisa permitir criar arquivos com a conta usada.
5. Execute `prepararBase` no editor e conceda as permissões solicitadas pelo Google. A função retorna `pronta`, `estado` e possíveis conflitos. `diagnosticarBase` permite conferir o resultado sem preparar de novo.
6. Se o resultado for `EM_ANDAMENTO`, execute `prepararBase` novamente. Cada chamada identifica até 200 registros que precisam de preparação. Registros já identificados mantêm seus IDs. Em caso de tempo esgotado, repita a preparação e confira o diagnóstico.
7. Em **Implantar → Nova implantação → App da Web**, selecione **Executar como: usuário que acessa** e **Quem pode acessar: somente eu**. O manifesto usa `USER_ACCESSING` e `MYSELF`. Abra a URL com a conta que implantou o projeto.
8. A primeira leitura do Web App também prepara a base se necessário; a tela continua os lotes automaticamente quando não há erro. Não libera novos boletos enquanto a preparação estiver incompleta.
9. Confira os casos do [relatório da entrega](RELATORIO_ETAPA_1.md), incluindo boletos iguais, um pagamento anterior a hoje e desfazer a marcação. Não há integração de pagamento bancário.

O Google verifica as permissões do próprio usuário sobre Sheets e Drive. Cada entrada remota confere a identidade ativa e a identidade efetiva antes de acessar a base. Identidade indisponível ou execução em nome de outro usuário é recusada. A implantação de vários operadores depende da configuração de acesso a definir; esta entrega usa acesso privado como padrão.

## Preparação automática

O script cria as 16 abas ausentes, amplia Boletos e Fornecedores e organiza o grupo de 18 abas na ordem do processo. Abas adicionais permanecem depois do grupo, na ordem relativa que tinham.

Preserva os valores de Boletos A:F e Fornecedores A, inclusive URLs e datas conhecidas. Apenas títulos ausentes em colunas vazias podem ser acrescentados. Confere uma assinatura dos valores e fórmulas históricos antes/depois de cada lote; mudança durante a preparação impede anunciar conclusão. Não muda a localidade nem o fuso existentes da planilha.

Acrescenta BoletoID e FornecedorID uma vez, sem fundir boletos iguais ou fornecedores parecidos. Um nome de fornecedor só gera vínculo quando há um único cadastro correspondente. Datas históricas de criação e valores pagos desconhecidos ficam vazios.

Cabeçalho inesperado, coluna futura com dados sem título, fórmula em coluna nova, ID duplicado ou versão incompatível bloqueiam a preparação. Não limpe a planilha para contornar o diagnóstico. Preserve uma cópia, identifique a coluna apontada e revise a estrutura antes de continuar.

As novas abas usam a ordem de campos do esquema 1. O backend localiza os campos pelos nomes, mas a preparação verifica também as posições previstas; não mova colunas do esquema nesta versão.

## Operar os boletos

- **Cadastro:** fornecedor por ID, valor, vencimento e arquivo PDF/imagem de até 10 MB. Um fornecedor novo é criado durante o cadastro. Nomes equivalentes aparecem separados e identificados quando houver ambiguidade.
- **A pagar / Pagos:** agrupamento e busca preservados. “Falta pagar no mês” soma vencidos abertos e boletos abertos do mês atual pelo valor nominal, em centavos.
- **Pagamento:** informe a data real até hoje e o valor efetivamente desembolsado. O valor nominal continua em `Valor`; o efetivo vai para `ValorPago`. O link HTTPS do comprovante é opcional. O registro representa quitação integral, mesmo quando juros/desconto alteram o desembolso. Não use para pagamento parcial.
- **Desfazer:** corrige uma marcação, limpa os campos de pagamento e mantém os valores anteriores no histórico. Não realiza estorno bancário.
- **Menu:** recolhível no Web App; apresenta as sete etapas na ordem, com Boletos disponível. As outras etapas aparecem como “em breve”. Há diagnóstico da base e ajuda. Em telas menores, o menu começa recolhido.

O menu desta entrega pertence ao Web App. Não substitui a faixa de abas do Google Sheets e não instala uma sidebar no editor da planilha.

## Resposta perdida ou gravação interrompida

O navegador gera um ID para cada intenção de escrita e o guarda enquanto confere o resultado. O servidor registra o plano antes de enviar o arquivo ou alterar o negócio. Binários/base64 não ficam em Operacoes ou Historico.

| Situação | Ação |
| --- | --- |
| `CONCLUIDA` | O registro e seu histórico foram conferidos. Se a lista falhar, use Atualizar; a operação não precisa ser repetida. |
| `INEXISTENTE` após consulta | O diário ainda não contém o pedido. Confira o rascunho e as mensagens antes de reenviar. |
| `PENDENTE_REVISAO` | Use Consultar e depois Retomar. O servidor confere as etapas já aplicadas. Não crie outro boleto para substituir esse pedido. |
| `DESCONHECIDA` / consulta falhou | Mantenha o ID e volte a consultar. O formulário bloqueia uma nova intenção enquanto o resultado está incerto. |
| Arquivo ainda não chegou | Use Reenviar arquivo original. O servidor exige o mesmo hash, tamanho e tipo. |
| Arquivo ou célula mudou fora do pedido | A retomada fica pendente. Revise a base; não força o plano sobre os dados alterados. |

`consultarOperacao` é somente leitura. `retomarOperacao` é uma ação explícita que pode completar upload já encontrado, cadastro, pagamento e histórico. Não envia arquivo novo sem bytes; nesse caso exige reenvio. Arquivos recuperáveis usam um nome que contém o ID do pedido. Não renomeie nem remova o arquivo enquanto existir pendência.

O script nunca apaga automaticamente um arquivo depois de uma falha de escrita. Um arquivo pode permanecer associado a uma operação pendente. A exclusão de órfãos e o abandono definitivo de operações não estão disponíveis nesta entrega; exigem revisão, não um cadastro substituto silencioso.

## Transição para a base de trabalho

Depois de homologar a cópia:

1. Faça um snapshot recente da planilha real e dos arquivos/implantação antigos. Interrompa cadastros, marcações e edições manuais durante a transição.
2. Atualize **o projeto responsável pelos boletos** com todos os arquivos desta versão e o manifesto; use o ID real e a pasta original em `Configuracao.gs`. Confirme que não ficou uma segunda definição de `CONFIG` ou de funções antigas.
3. Execute a preparação na base real; confira o diagnóstico, contagens e os campos históricos. Sem conclusão, não libere a operação.
4. Publique uma nova versão da implantação privada e confira a URL que será usada. Pare de usar a implantação antiga para gravar. Se optar por projeto novo, retire também as escritas pelo projeto antigo.
5. Faça um cadastro e uma marcação controlados, consulte o histórico e confira a reabertura da página. Somente essa conferência no Google caracteriza a implantação real.

A trava coordena chamadas do mesmo projeto. Não coordena outros projetos nem uma pessoa que edita diretamente a planilha. Não mantenha duas versões escrevendo na mesma base.

Para retorno, interrompa as escritas e preserve os dados produzidos depois da transição. Restaurar um snapshot sem revisar os novos registros perderia essas operações. O app antigo ignora as colunas novas; sua volta não deve ocorrer paralelamente à versão integrada e exigirá nova preparação antes de retornar a ela.
