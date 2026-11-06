# Requisitos e cobertura do planejamento

## Pedido atual — contas mensais sem boleto

Caio pediu contas como internet, com mesmo valor/dia todo mês, mesmo sem arquivo, somadas aos compromissos. Atendido no cadastro DIVERSO, regra mensal, lançamentos independentes, total inferior, painel do período e e-mails existentes. Gestão de valor/término, preparação preservadora e comentários fazem parte da entrega. Não foi instalada no Google. [Contrato e instalação](CONTAS_RECORRENTES_0_7_0.md).


## Cobertura atual — comprovantes 0.5.2

Anexo adicional por boleto; link em ComprovantePagamentoURL (L); arquivo na mesma pasta do documento original, nome com ID/pedido. Detalhes aberto/pago e quitação opcional dos dois tipos. Substituição preservadora, dados/rascunho, hash/revisão/retomada e defesa de reordenação durante Drive. 204 testes e quatro roteiros Chromium aprovados. [Rastreabilidade, instalação e limites](COMPROVANTES_BOLETOS_0_5_2.md).

## Cobertura atual — observações 0.5.1

Campo opcional por boleto no cadastro, texto para código de barras/linha digitável/lembretes; várias linhas e até 4.000 caracteres. Consulta/edição posterior em ambos os tipos e estados; busca pelas notas. Reaproveita Observacoes (J), sem novo esquema. Backend/DOM/Chromium cobrem zeros/quebras, autorização, limites, escaping, hash anterior, idempotência, concorrência/retomada, histórico, ajuda/descarte e valores preservados. [Entrega e 181 testes](OBSERVACOES_BOLETOS_0_5_1.md).

**Atualização:** 14/10/2026.  
**Estado:** app 0.5.2 / esquema 3; sete áreas, ajuda, calculadora e boletos diversos implementados. 204 testes e quatro roteiros Chromium aprovados. Instalação/homologação/implantação Google desta revisão pendentes; [evidências](RELATORIO_BOLETOS_0_5_0.md).

## Cobertura adicional — boletos diversos

| Requisito | Implementação / evidência |
| --- | --- |
| Energia/Enel, internet, aluguel e outros | Outra conta com beneficiário e nove categorias; descrição opcional |
| Mesma tela dos fornecedores | A pagar/Pagos mostram ambos; filtros tipo/categoria e busca comum |
| Controle das contas | Total filtrado explícito, pagamentos efetivos e Visão geral com grupos separados |
| Sem fornecedor fictício | Backend/UI bloqueiam fornecedor/compra em DIVERSO; testes de ausência de efeitos |
| Base existente preparada | Esquema 3 em lotes, quatro colunas T:W, legado/IDs/pagamentos preservados |
| Recuperação e auditoria | Hash/revisão/upload/histórico, comentários e regressões de retomada |
| Documentar no GitHub | Contrato, modelo/manual/ajuda, instalação/relatório e contexto atualizados |

[Contrato](BOLETOS_DIVERSOS.md), [teste servidor](../tests/boletos-diversos.test.cjs), [teste cliente](../tests/boletos-diversos-cliente.test.cjs), [roteiro navegador](../tests/boletos-diversos-interface.cjs).

## Cobertura adicional — calculadora

| Requisito | Implementação / evidência |
| --- | --- |
| Ícone e UX prática | Cabeçalho, modal com áreas de simulação/histórico e resumo no celular |
| Compra, venda, fretes e impostos | Grupos separados, custos por unidade/total e conferência das bases |
| Margem percentual e lucro nominal | Cinco objetivos, resultados unitários/totais, meta verificada em centavos |
| Fechar somente pelo X | Controlador independente e teste Chromium de fundo/Escape/salvar/consulta |
| Buscar e visualizar anteriores | Busca/paginação e consulta do snapshot confirmado |
| Armazenar na mesma base | CotacoesPrecos criada/conferida; Esquema.gs e migração 1 → 2 |
| Preservar cotações | Reutilização com origem cria nova linha; testes de imutabilidade/retomada |
| Documentar e auditar | Contrato antes do código, dicionário, comentários, manual e guia de instalação |

[Contrato](CALCULADORA_DE_PRECOS.md), [teste matemático/persistência](../tests/precificacao.test.cjs), [teste de interface](../tests/calculadora-interface.cjs).

## Pedido confirmado

Usar Google Apps Script e a planilha existente `1S4cBLHNpPPLmTJqZ0pBLvTIfBQeIjKwY-5p8i58-Gwk` para acompanhar licitação, empenho, compra, envio, nota fiscal, boleto do fornecedor e recebimento na conta. Reaproveitar o módulo de boletos e a referência visual dos sistemas GradIP.

O futuro script deverá criar automaticamente, na primeira execução autorizada, todas as abas e campos necessários ao modelo aprovado. Nesta rodada, registrar o planejamento em Lunaris_APPSCRIPT e discutir as implementações depois.

## Onde cada parte está documentada

| Parte do pedido | Documento de referência | Situação |
| --- | --- | --- |
| Sete etapas e suas funcionalidades | [ESCOPO_E_SETE_ETAPAS.md](ESCOPO_E_SETE_ETAPAS.md) | Plano original; escopos das etapas registram o comportamento entregue |
| Abas, campos, tipos e vínculos | [MODELO_DE_DADOS.md](MODELO_DE_DADOS.md) | Esquema 3 implementado; instalação desta revisão no Google pendente |
| Preparação automática no primeiro uso | [INICIALIZACAO_E_MIGRACAO.md](INICIALIZACAO_E_MIGRACAO.md) | Preparação implementada e testada localmente |
| Preservar Boletos e Fornecedores | [INTEGRACAO_BOLETOS.md](INTEGRACAO_BOLETOS.md) | Adaptação por ID entregue; homologação pendente |
| Visual, navegação, componentes, guias e FAQ | [INTERFACE_E_AJUDA.md](INTERFACE_E_AJUDA.md) | Direção GRADIP documentada; marca a decidir |
| Decisões confirmadas e propostas em aberto | [DECISOES_E_PENDENCIAS.md](DECISOES_E_PENDENCIAS.md) | Separação explícita para discussão |
| Continuidade entre conversas | [START_HERE.md](../START_HERE.md) e [CONTEXTO_ATUAL.md](CONTEXTO_ATUAL.md) | Entrada e próximo passo registrados |
| Ordem de implementação futura | [PLANO_DE_IMPLEMENTACAO.md](PLANO_DE_IMPLEMENTACAO.md) | Três blocos de código entregues; homologação real pendente |
| Critérios de verificação e homologação | [VALIDACAO_E_HOMOLOGACAO.md](VALIDACAO_E_HOMOLOGACAO.md) | Critérios do todo + resultados atuais de 98 testes locais |
| Origem das informações | [FONTES_E_RASTREABILIDADE.md](FONTES_E_RASTREABILIDADE.md) | Fontes, commits e limites das leituras registrados |

## Cobertura das sete áreas

| Etapa | Registros propostos | Resultado operacional esperado |
| --- | --- | --- |
| Licitação | Licitacoes e ItensLicitacao | Identificar processo, especificações, valores e resultado por item |
| Empenho | Empenhos e ItensEmpenho | Guardar documento, quantidades, condições, destino e prazo confirmado |
| Compra | Compras e ItensCompra | Registrar fornecedor, produtos adquiridos, custo e condições |
| Envio | Envios e ItensEnvio | Acompanhar despacho, entrega, aceite, recusa e ocorrência |
| Nota fiscal | NotasFiscais e ItensNotaFiscal | Organizar NF externa e condições de faturamento/pagamento |
| Boleto do fornecedor | Boletos e Fornecedores ampliados | Preservar o controle atual e permitir vínculo com compra |
| Recebimento | ContasReceber e Recebimentos | Registrar créditos reais informados, parciais e retenções confirmadas |

Configuracoes, Orgaos, Historico e Operacoes complementam o conjunto. As abas técnicas ficam por trás das telas; o usuário não precisa preenchê-las manualmente para operar.

## Compromisso da primeira execução

- Usar a planilha informada, sem criar outra como substituta.
- Preparar todas as abas e todos os campos do esquema aprovado, mesmo que as telas sejam entregues por partes.
- Preservar as seis colunas atuais de Boletos e a coluna A de Fornecedores.
- Acrescentar apenas o que estiver ausente e for compatível; apontar conflitos.
- Atribuir IDs estáveis sem fundir boletos ou fornecedores parecidos.
- Poder repetir ou retomar a preparação sem duplicar a estrutura nem perder dados.
- Conferir o resultado antes de declarar a versão do esquema concluída.

Esses critérios estão implementados/testados localmente; a entrega não os executou na planilha real.

## Discussão antes do código

Revisar primeiro o percurso mínimo e as relações: vários empenhos por licitação, compras e documentos por empenho, boletos avulsos ou vinculados e recebimentos parciais. O desenho de 18 abas é uma proposta para apoiar essa conversa.

Depois decidir o projeto Apps Script de destino, a transição do app de boletos, os usuários autorizados, a pasta dos demais documentos e a identidade visual. Se o marketplace ou pedido direto precisar entrar já na primeira versão, resolver P13 antes de implementar as referências obrigatórias.

As três etapas foram autorizadas depois da documentação e estão implementadas no app 0.3.0. Áreas 1–7, cadastros e Visão geral possuem telas/regras. Homologação numa cópia do Google permanece pendente; não houve acionador, implantação ou escrita real nesta entrega.

## Pedidos adicionais da etapa 3

| ID | Pedido | Cobertura |
| --- | --- | --- |
| R10 | Implementar financeiro e acabamento | [ESCOPO_ETAPA_3.md](ESCOPO_ETAPA_3.md), [RELATORIO_ETAPA_3.md](RELATORIO_ETAPA_3.md), Financeiro.gs e clientes |
| R11 | Todos os códigos comentados para auditoria | [AUDITORIA_CODIGO.md](AUDITORIA_CODIGO.md); fontes de produção/teste comentados; 259 funções nomeadas de produção verificadas |

[Instalação atual](INSTALACAO_ETAPA_3.md) e [manual](MANUAL_OPERACAO.md) permitem atualizar e revisar o percurso completo. Testes simulados não constituem aprovação visual/Google/usuários reais.

## R12 — Central de Ajuda GRADIP

Pedido de 08/10/2026: ler o repositório de referência e implementar ajuda/guia/FAQ. Cobertura em [CENTRAL_DE_AJUDA.md](CENTRAL_DE_AJUDA.md), [RELATORIO_AJUDA_0_3_1.md](RELATORIO_AJUDA_0_3_1.md) e [INSTALACAO_AJUDA_0_3_1.md](INSTALACAO_AJUDA_0_3_1.md).

Guias das sete etapas, problemas reais, FAQ e ajuda contextual, busca local/ARIA e proteção de rascunho. 117 testes locais; homologação real permanece pendente.

