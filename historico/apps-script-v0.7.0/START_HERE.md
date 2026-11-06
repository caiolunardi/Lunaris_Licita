# Entrada para retomar o projeto

**Atual: app 0.7.0 / esquema central 4 / cálculo 1.** Base desta revisão: main `5e2f555562b83e90ec9bb7968b8cd8cf2c8252e9`, 97 arquivos conferidos por SHA, sem AGENTS.md. Não usar o antigo checkout 0.3.1.

1. Leia [Contas recorrentes 0.7.0](docs/CONTAS_RECORRENTES_0_7_0.md), [contexto](docs/CONTEXTO_ATUAL.md) e [manual](docs/MANUAL_OPERACAO.md).
2. Confira [modelo](docs/MODELO_DE_DADOS.md), [migração](docs/INICIALIZACAO_E_MIGRACAO.md) e [auditoria](docs/AUDITORIA_CODIGO.md).
3. [Notificações 0.6.1](docs/NOTIFICACOES_BOLETOS_0_6_1.md) conserva o contrato de próximos N; [0.6.0](docs/NOTIFICACOES_BOLETOS_0_6_0.md) explica autorização/acionador. Horários/destinatários permanecem configuráveis.

Entrega: Outra conta com arquivo opcional e Repetir todo mês. Títulos reais por competência, dias 29–31 ajustados sem deriva, fim opcional, geração automática recuperável, alteração do valor a partir do próximo mês e encerramento com preservação dos pagamentos. Comprovante por mês funciona sem original. Notas/arquivo do cadastro pertencem somente ao primeiro mês; códigos de barras não se propagam.

Boletos ganha somente X:Y; ContasRecorrentes tem 12 campos. São 20 tabelas centrais/338 campos + NotificacoesEnvios/12 campos = 21 abas na base padrão. 36 fontes (16 GS, 19 HTML, manifesto), sem nova dependência de produção/escopo/acionador. A regra não é somada: só os títulos participam do total inferior, painel e e-mails. Compromissos do período usam vencimento e nominal; pagamentos usam a data/valor efetivos.

O GitHub recebe código/documentação; o projeto Apps Script e a base real não foram alterados nesta revisão. Instalar os fontes juntos, concluir pedidos antigos, preparar 1/2/3 → 4 e publicar nova versão. O relógio existente executa o código salvo do projeto; evitar uso de fontes parcialmente atualizados. Homologação Google continua separada dos testes sintéticos.

Autorização: Caio pediu implementar recorrências mensais, sem boleto, somadas aos compromissos do mês. O contrato foi escrito antes do código. Não enviar e-mails de teste reais nem inferir destinatários. Preservar as sete áreas, calculadora, autenticação, dados antigos e comentários de auditoria.

Estado anterior observado: em 16/10 o usuário confirmou recebimento dos e-mails após atraso; agenda ativa 11:00/15:00/18:00, sete dias, quatro destinatários. Em 0.6.1 somente quantidadeProximos=5 foi acrescentado ao JSON real. Não repetir essa escrita nem presumir versão Google instalada pela publicação no GitHub. O estado atual do Google não foi reconferido na 0.7.0.

Validação atual: 251 testes (24 novos), verificação estática e cinco roteiros Chromium aprovados: sete áreas, contas diversas, recorrências, comprovantes e notificações. Capturas claro/escuro/celular/desktop revisadas. Homologação nativa Google não foi realizada.
