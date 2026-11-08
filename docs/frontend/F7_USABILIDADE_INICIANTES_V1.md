# F7 — roteiro de avaliação por pessoas com dificuldade com números

**Propósito:** validar o vocabulário e o comportamento reais com usuários que não dominam contabilidade. Não presumir que testes automatizados equivalem a pessoas compreendendo a tela.

| Pergunta que a pessoa faz | Resposta / linguagem exibida |
| --- | --- |
| Quanto ainda devo? | "Ainda precisa pagar", lista de prazos, atrasadas e recorrências |
| Quanto eu já paguei? | "Já pagou no mês", mas não descontar novamente do saldo atual do banco |
| O órgão emitiu empenho ou nota. Tenho esse dinheiro? | Não; "Ainda pode entrar no mês" não vira saldo bancário |
| Quanto entrou? | "Já entrou de verdade", só créditos efetivos confirmados, retenção separada |
| Posso comprar algo de R$ 100? | Solicitar saldo atual do banco, reservar obrigações e reserva pessoal, exibir limite estimado apenas após conferência |
| Não sei meu saldo? | "Ainda não calculado", com ação de consultar aplicativo do banco |
| O cliente atrasou? | "Recebimento atrasado" distinto de entrada efetiva |
| O órgão reteve imposto? | Só com atestado e documento íntegro; não é dinheiro depositado |
| Recebi parte do valor? | "Quanto entrou no banco?", confirma parcial, mantém saldo restante |
| Errei um lançamento? | "Corrigir lançamento"; preserva histórico, não transfere dinheiro de volta pelo banco |

## Roteiro de sessão sem dicas

1. Em 390px e 768px, pedir: "Você tem R$ 2.000 no banco hoje, deve R$ 1.500, quer reservar R$ 500 e espera uma nota de R$ 10.000. Quanto pode gastar?" **Resposta segura: R$ 0**, independentemente da nota prometida.
2. Esconder o saldo: observar se entende por que não existe limite sem banco, e se é capaz de localizar os três passos de preenchimento.
3. Incluir conta atrasada e conta histórica com valor desconhecido: observar se o usuário entende que o limite ficou indisponível e o que deve revisar.
4. Abrir NF parcelada, registrar crédito parcial com data de hoje. Perguntar se o saldo esperado caiu e se a conta bancária foi alterada pelo app. Resposta: o sistema grava registro financeiro local, **não transfere dinheiro**.
5. Executar "Corrigir lançamento", perguntar se evento anterior permanece visível e se estorno move banco. Confirmar distinção.
6. Alternar Empresa Aurora e Horizonte: verificar se compreende mudança de contexto e não vê registros entre empresas.
7. Revisar atalhos de teclado, leitor de tela, zoom 200%, espaçamento e rolagem horizontal; nenhuma cor isolada deve transmitir status.
8. Registrar taxa de respostas corretas, duração, tropeços, palavras não compreendidas e correções necessárias em rodada futura, sem afirmar pesquisa concluída.

**Critério para declarar UX validada:** observação com pelo menos três participantes sem treinamento financeiro, avaliador independente, correções e reteste. **Não executado na F7 local**. E5/E6 e dados reais ainda não autorizados.
