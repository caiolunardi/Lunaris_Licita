# Requisitos e cobertura do planejamento

**Data:** 07/10/2026, America/Sao_Paulo.  
**Estado:** etapa 1 implementada; instalação/homologação no Google pendentes. Código e evidências em [RELATORIO_ETAPA_1.md](RELATORIO_ETAPA_1.md).

## Pedido confirmado

Usar Google Apps Script e a planilha existente `1S4cBLHNpPPLmTJqZ0pBLvTIfBQeIjKwY-5p8i58-Gwk` para acompanhar licitação, empenho, compra, envio, nota fiscal, boleto do fornecedor e recebimento na conta. Reaproveitar o módulo de boletos e a referência visual dos sistemas GradIP.

O futuro script deverá criar automaticamente, na primeira execução autorizada, todas as abas e campos necessários ao modelo aprovado. Nesta rodada, registrar o planejamento em Lunaris_APPSCRIPT e discutir as implementações depois.

## Onde cada parte está documentada

| Parte do pedido | Documento de referência | Situação |
| --- | --- | --- |
| Sete etapas e suas funcionalidades | [ESCOPO_E_SETE_ETAPAS.md](ESCOPO_E_SETE_ETAPAS.md) | Detalhamento funcional proposto |
| Abas, campos, tipos e vínculos | [MODELO_DE_DADOS.md](MODELO_DE_DADOS.md) | Esquema 1 implementado; não aplicado à base real |
| Preparação automática no primeiro uso | [INICIALIZACAO_E_MIGRACAO.md](INICIALIZACAO_E_MIGRACAO.md) | Preparação implementada e testada localmente |
| Preservar Boletos e Fornecedores | [INTEGRACAO_BOLETOS.md](INTEGRACAO_BOLETOS.md) | Adaptação por ID entregue; homologação pendente |
| Visual, navegação, componentes, guias e FAQ | [INTERFACE_E_AJUDA.md](INTERFACE_E_AJUDA.md) | Direção GRADIP documentada; marca a decidir |
| Decisões confirmadas e propostas em aberto | [DECISOES_E_PENDENCIAS.md](DECISOES_E_PENDENCIAS.md) | Separação explícita para discussão |
| Continuidade entre conversas | [START_HERE.md](../START_HERE.md) e [CONTEXTO_ATUAL.md](CONTEXTO_ATUAL.md) | Entrada e próximo passo registrados |
| Ordem de implementação futura | [PLANO_DE_IMPLEMENTACAO.md](PLANO_DE_IMPLEMENTACAO.md) | Fase 1 entregue; fases 2–6 futuras |
| Critérios de verificação e homologação | [VALIDACAO_E_HOMOLOGACAO.md](VALIDACAO_E_HOMOLOGACAO.md) | Cenários do todo + relatório dos testes da etapa 1 |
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

Esses itens são critérios documentados para a implementação, não ações executadas nesta rodada.

## Discussão antes do código

Revisar primeiro o percurso mínimo e as relações: vários empenhos por licitação, compras e documentos por empenho, boletos avulsos ou vinculados e recebimentos parciais. O desenho de 18 abas é uma proposta para apoiar essa conversa.

Depois decidir o projeto Apps Script de destino, a transição do app de boletos, os usuários autorizados, a pasta dos demais documentos e a identidade visual. Se o marketplace ou pedido direto precisar entrar já na primeira versão, resolver P13 antes de implementar as referências obrigatórias.

As etapas 1 e 2 foram autorizadas depois da documentação e estão implementadas em app 0.2.0. Áreas 1–6 e cadastros possuem telas/regras; NF gera parcelas, mas créditos reais ficam na etapa 3. As escolhas comerciais aplicadas estão em ESCOPO_ETAPA_2 e DECISOES_E_PENDENCIAS. Próximo passo: homologar a versão numa cópia do Google. Não houve acionador, implantação ou escrita real nesta entrega.
