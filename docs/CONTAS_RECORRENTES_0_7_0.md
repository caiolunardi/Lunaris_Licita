# Contas mensais recorrentes — 0.7.0

## Contrato aprovado e plano

Outra conta pode existir sem arquivo e repetir todo mês: internet, aluguel e outras despesas fixas. O cadastro informa beneficiário, categoria, valor, primeiro vencimento, dia mensal e último mês opcional. Dias 29–31 usam o último dia de meses menores, retornando ao dia original depois. A competência é o mês do vencimento; não há ajuste automático para fins de semana/feriados.

Cada competência vira um título DIVERSO real em Boletos, com ID estável, referência à recorrência e competência. Não se soma o cadastro da regra ao financeiro: somente seus títulos, uma vez, junto às contas avulsas e fornecedores. Pagamento, desfazer, observações e comprovante continuam individuais. Não se presume quitação, cobrança bancária, contrato ou saldo em conta.

A geração prepara até o mês atual mais onze meses (ou o primeiro vencimento, se começar depois), conserva todos os vencidos desde o início e amplia a janela ao abrir/atualizar o app, consultar o financeiro e antes dos lembretes agendados. Cada chamada limita 24 novos títulos; se houver mais, a mensagem pede atualizar novamente, suspendendo o resumo incompleto. Não há segundo acionador nem dependência de aba aberta para os lembretes. Uma regra encerrada continua histórica.

Gestão na própria tela de boletos: lista das recorrências, valor mensal, próximo vencimento e término. Alterar valor aplica-se a partir do próximo mês, preservando títulos pagos e o mês atual. Encerrar informa o último mês, nunca anterior ao atual; cancela os títulos ainda abertos posteriores e conserva o histórico. Títulos futuros com comprovante exigem conferência antes dessas alterações. Todo pedido usa trava, revisão, diário e retomada, sem apagar arquivos ou dados antigos.

## Estrutura planejada

Esquema 4: conserva A:W de Boletos, acrescenta RecorrenciaID e Competencia em X:Y e a tabela ContasRecorrentes (12 campos). Total: 20 tabelas centrais/338 campos, mais NotificacoesEnvios/12 campos. A preparação cria os campos automaticamente, preserva configurações de e-mail e recusa migração com pedidos antigos pendentes. Não mudar VersaoEsquema manualmente. Não aplicar o esquema 4 enquanto código antigo estiver escrevendo.

Arquivo é opcional para Outra conta, inclusive avulsa; fornecedor mantém o requisito. Sem arquivo original, o comprovante é salvo na pasta de boletos já configurada, com BoletoID e pedido no nome; com original, segue a pasta real dele. Nenhum compartilhamento é alterado.

## Instalação e evidências

A publicação no GitHub entrega o código e este registro de instalação. A migração é executada pelo próprio app depois de instalar todos os fontes compatíveis, sem mudar o esquema antecipadamente na base real.

## Resultado implementado

O contrato acima foi implementado. Consultar período futuro também amplia a projeção até seu fim, com limite de dez anos à frente; se houver mais de 24 novos títulos, repita a consulta conforme a mensagem. Nenhum resumo parcial é devolvido como completo. Inicialmente, há no máximo o mês atual e os onze seguintes, incluindo vencidos desde o início. Se a conta começar além dessa janela, seu primeiro mês já aparece.

Arquivo e observações digitados no cadastro pertencem **somente ao primeiro mês**. Os meses seguintes começam sem ambos: códigos de barras não são copiados automaticamente. Descrição fixa, beneficiário e categoria se repetem. Ajustar observações ou anexar comprovante num mês não altera os outros.

### Fontes para atualizar a partir da 0.6.1

Criar os três novos arquivos no editor Apps Script, com nomes exatos:

| Arquivo | Tipo no editor | Função |
| --- | --- | --- |
| Recorrencias.gs | Script | Calendário, títulos mensais, revisão, geração e gestão |
| InterfaceRecorrencias.html | HTML | Modal de gestão das contas mensais |
| RecorrenciasUI.html | HTML | Interação, rascunho e envio dos pedidos |

Substituir estes doze arquivos existentes pelo conteúdo atual do repositório:

| Arquivo | Mudança |
| --- | --- |
| Configuracao.gs | App 0.7.0 / esquema 4 |
| Esquema.gs | X:Y e ContasRecorrentes |
| Inicializacao.gs | Aceita preparação 1/2/3 → 4 |
| Boletos.gs | Arquivo opcional DIVERSO, regra inicial, DTO e comprovante sem original |
| Operacoes.gs | Despacho dos novos pedidos e retomada |
| Financeiro.gs | Geração antes dos totais e compromissos por período |
| Notificacoes.gs | Geração antes de cada resumo e bloqueio de pendências novas |
| Index.html | Opção mensal, campos e inclusões dos novos HTMLs |
| Script.html | Intenção mensal, arquivo opcional e identificação por competência |
| InterfaceFinanceiro.html | Orientação sobre período e compromissos |
| FinanceiroCliente.html | Indicadores com rótulos e recortes explícitos |
| LunarisAjuda.html | Guia contextual de cadastro e gestão mensal |

O total são **3 novos + 12 alterados = 15 fontes**. Os demais arquivos de produção são idênticos à 0.6.1. Manifesto appsscript.json, motor de preços, autenticação e permissões preservados. Se estiver numa versão anterior, usar o conjunto completo atual; não misturar versões.

### Aplicar no projeto Google

1. Concluir os pedidos pendentes com a versão anterior. Fechar outras sessões do app. Se há lembretes ativos, pausar temporariamente pela conta remetente evita execução com fontes pela metade durante a cópia; horários/destinatários ficam salvos.
2. Criar/substituir os arquivos listados, mantendo IDs de planilha e pasta. Salvar todos. O acionador usa o código salvo do projeto, mesmo antes de publicar o webapp.
3. Executar **prepararBase** no editor, ou abrir o app novo e usar **Conferir base → Preparar/continuar**. A preparação faz lotes se necessário; continuar até Base preparada/esquema 4. Coluna X/Y ocupada ou aba homônima incompatível é preservada e diagnosticada, sem sobrescrever.
4. Publicar uma **nova versão da implantação existente** e reabrir a URL `/exec`. Confirmar app 0.7.0/esquema 4. Não deixar a versão anterior escrevendo após migrar.
5. Se pausou os lembretes, reativar na mesma conta remetente com seus horários/dias/destinatários. Não é necessário criar um segundo acionador nem alterar o JSON.
6. Conferir cadastro sem arquivo, mês atual/futuro, baixa e comprovante de um mês, novo valor e término. Testes com lançamentos fictícios devem ser feitos numa cópia, para não criar compromissos reais por engano.

Nesta revisão **não houve leitura/escrita da base ou pastas reais, criação de relógio, envio real de e-mail nem instalação no Apps Script**. A estrutura será preparada pelo código novo, na planilha configurada; não foi alterada antecipadamente enquanto a instalação Google antiga pode estar em uso.

## Auditoria técnica

- BoletoID mensal = `rec_` + SHA-256(RecorrenciaID + `|` + competência); par regra/mês nunca é liberado por pagar/cancelar.
- Cada geração tem OperacaoID determinístico, plano antes dos efeitos e evento histórico. Um título removido após geração concluída causa diagnóstico, sem reaparecer como nova cobrança. Primeiro título removido também bloqueia.
- Geração não avança enquanto há qualquer pedido pendente, preservando os hashes/revisões financeiros. Falha deixa o pedido original retomável. O resumo de e-mail bloqueia geração/edição em conferência.
- Edição usa revisão da regra e de seus títulos, guarda das demais fontes e plano compacto de diferenças/digest dos campos preservados. Há pré-conferência do lote inteiro antes de efeitos, e notas de 4.000 caracteres por título não tornam o plano excessivo.
- Alterar valor preserva mês atual e meses pagos; demais títulos futuros abertos recebem novo nominal. Encerrar não aceita último mês anterior ao atual/início ou antes de um futuro pago. Títulos abertos após o término ficam cancelados com motivo e histórico. Comprovante futuro sem baixa bloqueia alteração/cancelamento desse título.
- Comprovante sem boleto usa somente a pasta configurada já existente; pasta/arquivo são reconferidos na retomada e o nome inclui vencimento/BoletoID/pedido. Anexo sozinho nunca quita. Nenhum compartilhamento ou arquivo antigo é removido.
- Compromissos por período são nominal por vencimento, abertos ou pagos; contas canceladas ficam fora. Abertos por período filtra os não pagos. Pagamentos usam valor/data efetivos, mantendo os conceitos anteriores.
- Não há pagamento bancário, valor mensal variável automático, feriados, frequência semanal/anual, correção retroativa de valores pagos, fusão de contas avulsas, boleto emitido pelo app ou propagação de códigos de barras.

## Validação

- `npm test`: **251 testes aprovados**, incluindo 24 novos de recorrências. Cobrem opcionalidade do arquivo, calendário/bissexto/virada anual, IDs/idempotência, meses distantes, fim inclusivo, total mensal/projeção futura, pagamento individual, relógio sem navegador, falhas após efeitos, planos com observações longas, encerramento/pagos, intervenção externa, comprovante sem original, preparação e autenticação.
- `npm run check`: sintaxe, comentários adjacentes, includes/IDs, manifesto, motor de preços, dicionário exato de 20 tabelas/338 campos e links locais.
- `npm run test:recurring`: Chromium com cadastro sem boleto, ajuda/rascunho, 12 competências, total do mês, gestão com resposta perdida, comprovante ao pagar, encerramento e painel. Larguras 390/768/1280, claro/escuro; rodapé de ação visível e sem overflow horizontal. Capturas revisadas.
- Regressões Chromium das sete áreas, outras contas, notificações e comprovantes aprovadas: dias/horários, próximos N, prévia, mensagem vazia, acionador/diário sintéticos, anexos/arrastar/soltar, substituição, pagamento e recuperação.
- Todos os serviços são sintéticos. Não equivalem à execução nativa no Google, à cota real ou à entrega de mensagem em caixa de entrada.
