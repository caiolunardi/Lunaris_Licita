# Próximos boletos por quantidade — 0.6.1

> Atualização vigente: [contas recorrentes 0.7.0](CONTAS_RECORRENTES_0_7_0.md). Os três grupos e a quantidade deste documento continuam válidos; recorrências agora geram títulos antes do resumo. A lista de cinco fontes abaixo corresponde apenas à atualização histórica 0.6.0 → 0.6.1.


## Resultado e regra

Pedido de Caio em 16/10/2026: substituir os próximos cinco dias pelos próximos boletos a vencer, independentemente da data; quantidade ajustável nas configurações e mensagem curta quando não houver nenhum boleto em aberto. Autorização de implementar/documentar/publicar: “gostei, pode mandar bala”.

Partida: main `dc2eff3d92f73e95281fad7e71806dbec8497ffd`, app 0.6.0; os 96 arquivos existentes foram conferidos por SHA de blob antes de editar. Destino: app 0.6.1, esquema central 3/cálculo 1. Mantidos 33 fontes, 20 abas na base padrão e os mesmos escopos/acionador.

O e-mail passa a reunir:

1. **Vencidos**: todos os boletos abertos com vencimento anterior a hoje.
2. **Vencem hoje**: todos os abertos do dia.
3. **Próximos boletos a vencer**: os próximos N boletos abertos com vencimento posterior a hoje, sem limite de data. Padrão N=5, configurável de 1 a 50.

Só a terceira seção é limitada. Ordena todas as obrigações por vencimento, beneficiário e ID antes de aplicar o limite. Obrigações de IDs diferentes continuam distintas, inclusive mesmo valor/data/nome. Fornecedor e Outra conta entram juntos. Pagos e cancelados são excluídos, e anexar comprovante sozinho não quita.

Cada futuro mostra data e **“vence em X dias”**. A seção informa quantos foram exibidos e quantos futuros existem. Seu subtotal e o total do resumo somam **somente os itens exibidos**; não são o total de todas as contas futuras do sistema. Valores continuam em centavos inteiros.

Se houver menos de N futuros, mostra todos. Se não houver futuro, mas houver vencidos/hoje, esses grupos continuam presentes. Se não houver nenhum aberto, mantém os envios nos horários escolhidos, usando apenas cabeçalho e **“Não há boletos em aberto cadastrados no sistema.”**, sem três tabelas ou totais zerados.

## Uso e prévia

Em **Notificações**, preencha **Quantos próximos boletos mostrar?**. Esse campo é diferente de **Quantas vezes por dia?**, que controla a frequência. Dias, horários e destinatários são conservados enquanto se muda a quantidade de boletos ou abre a ajuda.

A prévia usa a quantidade preenchida, mesmo antes de salvar, e não envia e-mail nem persiste a preferência. **Salvar configurações** aplica a escolha ao próximo horário programado; não faz envio imediato. A mensagem completa continua repetida nos três horários escolhidos, mesmo com os mesmos boletos.

## Compatibilidade e persistência

O JSON `NotificacoesBoletos` em Configuracoes ganha o campo numérico `quantidadeProximos`, de 1 a 50. Mantém versao=1: extensão aditiva com padrão conhecido para ausência.

- JSON 0.6.0 sem o campo é lido como cinco, sem escrita implícita, pausa, novo acionador ou alteração de vigenteDesde.
- Valor explícito inválido (zero, nulo, fração, texto, booleano, acima de 50) gera erro; não assume cinco silenciosamente.
- A revisão continua sendo o SHA do JSON bruto, para preservar proteção contra sobrescrita concorrente.
- Cliente antigo sem o campo, ao salvar contra backend novo, conserva a preferência já salva.
- Salvar as mesmas preferências conserva a vigência e o acionador existente.
- IDs de envio, janela de tempo, conta remetente, reservas, cotas, resultados incertos e diário financeiro não mudam.
- QuantidadeBoletos e TotalCentavos no diário continuam descrevendo o conteúdo efetivamente enviado.

Não se criam abas/colunas e não se altera VersaoEsquema. A base real recebe apenas o novo campo com valor cinco no JSON existente; estado ativo, dias, horários, destinatários, remetente, gatilhoID, projetoID, planilhaID e metadados de vigência são preservados. A atualização usa comparação do texto completo da célula, para não sobrescrever uma configuração que tenha mudado entre leitura e gravação. O estado final é conferido por leitura de volta. Formatação e demais células permanecem como estavam.

## Atualizar sobre 0.6.0

Substitua o conteúdo completo destes **cinco arquivos existentes**, sem criar funções duplicadas:

| Arquivo | Alteração |
| --- | --- |
| [Notificacoes.gs](../appsscript/Notificacoes.gs) | Quantidade, compatibilidade, ordenação/recorte, totais, prévia e mensagem vazia |
| [InterfaceNotificacoes.html](../appsscript/InterfaceNotificacoes.html) | Novo campo, rótulos e orientação |
| [NotificacoesUI.html](../appsscript/NotificacoesUI.html) | Leitura/salvamento da quantidade e prévia não salva |
| [LunarisAjuda.html](../appsscript/LunarisAjuda.html) | Guia pesquisável com regra atual |
| [Configuracao.gs](../appsscript/Configuracao.gs) | APP_VERSAO 0.6.1 |

1. Atualize os cinco fontes no editor Apps Script e salve.
2. Atualize a implantação existente: **Implantar → Gerenciar implantações → Editar → Nova versão**.
3. Reabra o app e Notificações. Confira a quantidade cinco e os dias/horários/destinatários anteriores.
4. Use a prévia; se quiser outra quantidade, altere, confira e salve.

**Não há mudança em appsscript.json, novas permissões ou necessidade de recriar o acionador.** Uma instalação que já enviava pela 0.6.0 continua usando a conta autorizada. Para versões anteriores, use o conjunto completo atual e o [guia de instalação inicial de notificações](NOTIFICACOES_BOLETOS_0_6_0.md).

Publicação no GitHub não atualiza o código/implantação Google. O acionador Google roda o código salvo no projeto, enquanto a interface web pode continuar numa versão antiga até atualizar a implantação; instale backend e interface em conjunto. A modificação isolada do JSON não transforma o código 0.6.0 na nova regra.

## Estado real e evidências

Em 16/10/2026 a configuração real foi lida ativa, todos os dias, três horários (11:00/15:00/18:00), quatro destinatários e acionador identificado. O usuário confirmou o recebimento do e-mail para a própria conta após atraso na entrega; ENVIADO não foi confundido com confirmação de chegada à caixa de entrada. Nenhuma alteração de código foi necessária para esse episódio.

Nesta entrega, somente quantidadeProximos=5 é acrescentado à configuração, com conferência de preservação de todas as chaves anteriores. Não há envio de teste para pessoas reais, alteração de horários, destinatários, boletos, pagamentos, comprovantes ou arquivos do Drive. A implantação Google da 0.6.1 depende da atualização descrita acima.

## Validação

- 227 testes Node aprovados: 20 de notificações, incluindo seis novos cenários desta revisão.
- Cobertura: datas distantes e virada de ano, limite por quantidade, ordenação anterior ao recorte, vencidos/hoje completos, subtotais do recorte, registros iguais de IDs distintos, pagos/cancelados, limite maior que a lista, compatibilidade 0.6.0/cliente antigo, prévia não salva e repetição dos três horários.
- Verificação estática de sintaxe, comentários, IDs/includes, manifesto, motor de cálculo e links aprovada.
- Chromium de notificações aprovado: quantidade salva/não salva, datas distantes, prévia sem gravar, mensagem vazia, três horários × dois destinatários, histórico, ajuda/rascunho, dias/frequência, ativar/pausar, sidebar/abas e 390/768/1280 px nos temas claro/escuro.
- Capturas do formulário em desktop/celular e do HTML do e-mail inspecionadas. O botão Salvar permanece visível enquanto o conteúdo rola.
- Configuracoes!B20 atualizada por correspondência literal da célula; exatamente uma substituição. Leitura de volta confirmou quantidadeProximos=5 e todas as 12 chaves anteriores preservadas, incluindo vigência, remetente e acionador. Nenhuma formatação foi alterada.

Testes usam serviços e dados sintéticos; não garantem pontualidade nem entrega pelos provedores de e-mail.
