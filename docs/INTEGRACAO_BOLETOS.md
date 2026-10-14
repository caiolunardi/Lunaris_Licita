# Integração da Gestão de Boletos

## Complemento atual — comprovantes 0.5.2

Upload PDF/imagem em detalhes ou pagamento, link em L e destino igual à pasta real do arquivo original. Identidade por BoletoID/pedido, sem semelhança de títulos ou posição de linha. Anexo isolado não quita; pagamento sem anexo/desfazer conservam link. Substituição é explícita e não apaga arquivo anterior. Trava/revisão/diário/digest/reenvio e reconferência por ID/pasta após Drive. [Contrato e atualização](COMPROVANTES_BOLETOS_0_5_2.md).

## Complemento atual — 0.5.1

Observacoes (coluna J) é reaproveitada no cadastro/consulta/edição dos dois tipos, inclusive boletos antigos/pagos. Texto opcional até 4.000 caracteres, sem conversão numérica. Edição por OBSERVACOES_BOLETO usa ID/revisão, antes/depois, histórico e retomada, sem afetar valor/documento/quitação; a busca inclui notas. [Contrato e atualização](OBSERVACOES_BOLETOS_0_5_1.md).

## Contrato atual — 0.5.0

A tela Boletos e contas reúne FORNECEDOR e DIVERSO. Conta geral exige beneficiário/categoria, mantém anexo obrigatório e não possui Fornecedor, FornecedorID ou CompraID. Descrição opcional nos dois tipos. O nome do arquivo usa quem recebe, valor, vencimento e ID do pedido, mantendo upload/hash/retomada.

A pagar/Pagos compartilham filtros de tipo/categoria e busca. Contadores e total mensal seguem esse recorte, indicado na tela; Visão geral considera todos, separando fornecedores/outras contas. Pagamento integral efetivo e desfazer usam o mesmo contrato de ID/versão/revisão/histórico. Outra conta não compõe custo de compra ou financeiro de processo.

Esquema 3 acrescenta T:W; registro antigo sem tipo vira FORNECEDOR. Pedido legado sem chaves novas mantém o hash anterior. Resolva pendências com o app anterior antes de migrar e não mantenha o app antigo como escritor. [Contrato](BOLETOS_DIVERSOS.md), [instalação](INSTALACAO_BOLETOS_0_5_0.md) e [relatório](RELATORIO_BOLETOS_0_5_0.md). As seções de origem abaixo documentam o pacote recebido e a evolução histórica.

## Fonte existente

Pacote recebido: GestaoBoletos_AppsScript (1).zip.

| Arquivo | Responsabilidade observada |
| --- | --- |
| Codigo.gs | Configuração, leitura, upload, cadastro e alteração de pagamento |
| Index.html | Estrutura, estilos e componentes da página |
| Script.html | Interação, validação, busca e apresentação |
| GradipTema.html | Tema Claro / Escuro / Sistema |
| GradipTemaControle.html | Controle de aparência |
| LEIAME.md | Instalação e regras do app |

Não foi feita auditoria completa ou homologação do app existente nesta rodada. Ele é a base de compatibilidade, não uma prova de que todos os tratamentos de falha já existem.

## Contratos a preservar

| Contrato | Comportamento observado |
| --- | --- |
| Colunas Boletos | A:F fixas, com moeda numérica, vencimento, SIM/NÃO, link e Pago em |
| Fornecedores | Nomes na coluna A, com normalização de espaços/maiúsculas/acentos para seleção |
| Arquivo | Obrigatório no cadastro atual; PDF ou imagem aceita, limite configurado de 10 MB |
| Nome no Drive | Boleto + fornecedor + valor + vencimento |
| Pagamento | Marca SIM e data; desfazer marca NÃO e limpa a data |
| Interface | A pagar / Pagos, busca, confirmação e proteção do cadastro preenchido |
| Total mensal | Boletos vencidos não pagos + boletos não pagos com vencimento no mês atual |
| Gravação | Trava de script no cadastro e na alteração de pagamento |

Os 10 MB são a regra do pacote recebido, não uma afirmação sobre a quota geral do Apps Script.

## Limitações relevantes para a integração

- Não há BoletoID ou FornecedorID persistidos.
- O pagamento localiza o registro por linha e, como alternativa, por fornecedor, valor e vencimento. Dois boletos iguais tornam essa identidade insuficiente para os novos vínculos.
- O cadastro grava somente seis colunas; uma versão antiga ativa pode produzir registros novos sem os IDs acrescentados.
- A leitura pode usar a primeira/segunda aba como fallback quando o nome não é encontrado. A versão integrada deve conferir nomes e esquemas explícitos.
- Não há ligação com compra, empenho ou licitação.
- A data de pagamento antiga pode estar ausente.
- A função recebida grava a data do dia da marcação. O app integrado deverá permitir informar a data efetiva, preservando a coluna Pago em.
- A resposta do cadastro depende de uma leitura posterior. Falha dessa leitura não demonstra, por si só, ausência de gravação.
- O fluxo atual tenta remover o arquivo quando a gravação falha; essa tentativa não é garantia de transação ou rollback entre Drive e Sheets.

Esses pontos orientam a adaptação. Não justificam reescrever toda a interface ou apagar a base.

## Extensão proposta

Manter A:F e acrescentar campos documentados no modelo de dados. O backend integrado usa ID e versão; a linha passa a ser apenas uma localização temporária.

Uma compra pode ter vários boletos; um boleto pode ter uma compra ou permanecer sem vínculo. Vincular boleto existente nunca cria outra obrigação financeira. Desvincular não o remove nem desfaz pagamento.

Fornecedores são ampliados à direita, preservando a coluna A. A seleção futura usa ID com nome visível. CNPJ é texto e não deve ser inferido do nome.

## Compatibilidade na transição

1. Conferir a base em cópia.
2. Preparar IDs e colunas.
3. Atualizar leitura, cadastro e pagamento para preencher/usar os novos identificadores.
4. Verificar busca, agrupamento, valor mensal e arquivos antigos.
5. Publicar o único app responsável por escrita.
6. Encerrar a utilização de escrita da implantação antiga antes de cadastrar pelo app integrado.

Se o projeto atual for reutilizado, preservar o acesso anterior enquanto a versão nova é homologada. Se for outro projeto, documentar a transição e a URL vigente. A escolha do projeto não foi feita.

## Pagamento e correção

O MVP proposto mantém pagamento integral. Registra confirmação, data e histórico antes/depois. “Desfazer” corrige uma marcação equivocada; não representa estorno realizado no banco.

Na proposta complementar, a confirmação sugere hoje, mas permite registrar uma data anterior real. O valor nominal do boleto permanece em Valor; ValorPago guarda o desembolso efetivo informado, e ComprovantePagamentoURL guarda a evidência, quando disponível. Juros/descontos não são calculados automaticamente. A obrigatoriedade desses campos e sua apresentação ficam em P04. Não inferir comprovante, valor pago ou data para registros antigos.

O indicador “Falta pagar no mês” continua baseado no valor nominal dos boletos abertos. Indicadores futuros de pagamento efetivo usam os valores efetivos conhecidos e identificam lacunas do legado, sem chamar esses dados de caixa bancário conciliado.

Boletos pagos não serão cancelados ou alterados em valor por ação silenciosa. Cancelamento administrativo precisa de motivo e de uma regra aprovada. Pagamentos parciais e rateio exigem desenho próprio antes da implementação.

## Resultado da operação e recarga

A integração deve distinguir recusa antes da gravação, gravação concluída, pedido parcialmente aplicado e resultado desconhecido. Se salvar funcionou, mas atualizar a lista falhou, preservar o aviso para recarregar e o identificador da operação.

Repetir o mesmo pedido não pode duplicar boleto, upload ou marcação de pagamento. A ajuda não deve prometer “tente novamente” sem orientar primeiro a consulta ao resultado.

## Regressões essenciais

Preservar boletos iguais como registros distintos; funcionar após ordenar linhas; não alterar A:F; preservar links e datas; manter o total mensal; registrar novo fornecedor uma vez; preencher ID em todo cadastro novo; continuar tratando arquivos e confirmações como no percurso existente.

## Entrega efetiva — app 0.1.0

O ZIP foi recuperado e seu hash conferido nesta implementação. A interface foi adaptada; arquivos de tema foram preservados por bytes. O novo backend usa BoletoID, FornecedorID e Versao, sem fallback para posição da aba ou combinação de valor/data. O campo de revisão também detecta mudança econômica manual anterior à confirmação.

Data efetiva e valor pago são obrigatórios no novo registro integral; comprovante é link HTTPS opcional. Desfazer guarda antes/depois e não representa estorno bancário. Cancelado é respeitado pelos totais, mas não há ação de cancelamento nesta entrega. CompraID existe no esquema, sem tela/ação de vínculo até a fase comercial.

Cadastro e pagamento retornam o estado da operação; a leitura da lista acontece separadamente. Consulta não retoma por conta própria. A retomada explícita verifica o plano, usa um nome de arquivo com ID e não elimina arquivos automaticamente. Hash/tamanho/tipo precisam corresponder ao arquivo original para reenviar. Os casos pertinentes foram testados localmente, conforme [relatório](RELATORIO_ETAPA_1.md); homologação no Google permanece pendente.

## Integração entregue em 0.2.0

Compra opcional no cadastro do boleto e vínculo/remoção na ficha de boleto existente. Exige compra confirmada e o mesmo FornecedorID; para boleto histórico sem FornecedorID, a escolha explícita da compra resolve apenas um fornecedor de nome equivalente. Não há fusão automática de nomes ambíguos. O vínculo grava somente a extensão G:S e incrementa versão/histórico, preservando A:F e dados financeiros. Vários boletos podem pertencer à mesma compra; seu nominal não é somado novamente ao custo comercial. A NF do fornecedor permanece na compra e a NF de venda na área Notas fiscais.

## Situação no app 0.3.0

O painel financeiro usa nominal, pagamento efetivo e data conhecidos separadamente do custo comercial. Legado pago sem esses dados fica preservado e sinalizado; não se infere saída de caixa pelo nominal. Fornecedor continua acompanhado depois do encerramento da venda. Pagamento parcial/rateio e conciliação bancária permanecem extensões.

[RELATORIO_ETAPA_3.md](RELATORIO_ETAPA_3.md), [MANUAL_OPERACAO.md](MANUAL_OPERACAO.md).
