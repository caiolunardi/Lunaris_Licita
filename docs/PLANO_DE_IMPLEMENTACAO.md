# Plano de implementação por entregas

## Revisão atual — recorrências 0.7.0

Pedido implementado com cadastro, geração mensal, gestão de valor/término, pagamentos/comprovantes, painel e notificações. Código comentado, testes locais e fluxo de navegador; instalação e migração automática 3 → 4 a executar no projeto Google pelo usuário. Não há alteração real da planilha nesta revisão. [Contrato e instalação](CONTAS_RECORRENTES_0_7_0.md).


## Estado atual — 0.6.1

Concluída a mudança de horizonte por dias para quantidade de próximos futuros, com configuração/prévia, mensagem sem pendências, compatibilidade e documentação. 227 testes/estática; evidências de navegador no [guia atual](NOTIFICACOES_BOLETOS_0_6_1.md). Base recebe apenas quantidadeProximos=5 conservando agendamento ativo. Atualizar cinco fontes no Apps Script e publicar a implantação; manifesto e relógio existentes permanecem.

## Estado atual — 0.6.0

Notificações implementadas com configuração administrativa, resumo com três grupos repetido por horário, execução de fundo e diário auxiliar. Configuração pausada/aba de histórico criadas na base real e conferidas; esquema 3 preservado. 221 testes/estática; documentação e evidências de interface no [guia atual](NOTIFICACOES_BOLETOS_0_6_0.md). Próximo passo: instalar três fontes novos/cinco atualizados, autorizar remetente, publicar nova versão e ativar após cadastrar destinatários. Não confundir GitHub atualizado com webapp implantado.

## Estado atual — 0.5.2

Comprovantes implementados na mesma ficha/pagamento, com coluna/pasta existentes, recuperação e documentação. 204 testes, estática e quatro roteiros Chromium aprovados. Próximo passo: instalar seis fontes sobre 0.5.1, conferir preparação caso base ainda seja esquema 1/2, homologar numa cópia com documentos de teste e publicar nova versão da implantação. [Guia atual](COMPROVANTES_BOLETOS_0_5_2.md).

## Estado anterior — 0.5.1

Observações por boleto implementadas, documentadas e validadas: cadastro, consulta/edição recuperável, busca e guia. 181 testes e três roteiros Chromium aprovados; seis fontes a atualizar sobre 0.5.0, sem mudar esquema 3. Próxima execução: homologar numa cópia e publicar nova versão da implantação Google conforme [o guia atual](OBSERVACOES_BOLETOS_0_5_1.md).

**Estado da entrega 0.5.0: app 0.5.0 / esquema 3 / cálculo 1. Sete áreas, ajuda, calculadora e boletos de fornecedores/outras contas implementados, documentados e testados. Instalação desta revisão no Google pendente.** [Guia](INSTALACAO_BOLETOS_0_5_0.md), [relatório](RELATORIO_BOLETOS_0_5_0.md) e [auditoria](AUDITORIA_CODIGO.md).

## Entrega 0.5.0

Concluídos: contrato de contas gerais, migração aditiva, cadastro por tipo, filtros/busca/totais, discriminação financeira, guia/FAQs e código comentado. 166 testes, verificação estática e três roteiros Chromium aprovados. Próxima execução: ensaio em cópia, recuperação das pendências na versão anterior, instalar/preparar 1/2 → 3 e atualizar a implantação Google.

As revisões anteriores abaixo conservam sua sequência histórica; a instalação atual é a do guia 0.5.0.

## Revisão visual 0.4.2

Ícones e efeitos aplicados no HTML; verificações existentes e inspeção visual concluídas. Substituir Index.html, ajustar a versão e publicar a implantação; conferir no ambiente do usuário. Não exige mudança de esquema ou de cálculo.

## Correção 0.4.1

Concluída a troca dos literais BigInt e a geração do cliente; 136 testes locais aprovados. Aplicar os dois motores e a versão no editor, conferir cálculo/salvamento no Google e atualizar a implantação. A correção preserva o contrato matemático 1 e não exige migração adicional.

## Entrega adicional 0.4.0

Contrato publicado antes do código; motor/interface/persistência/migração implementados; CotacoesPrecos criada e conferida na base real. 135 testes e roteiros Chromium aprovados. Concluído o trabalho de implementação/documentação autorizado. Instalar seis fontes novos e oito atualizados, preparar 1 → 2 e publicar/homologar a nova implantação Google conforme o guia atual. As fases abaixo conservam o planejamento das sete áreas.

| Bloco da conversa | Fases técnicas abaixo | Situação |
| --- | --- | --- |
| Etapa 1 — base e boletos | Fase 1 | Implementada em 0.1.0, preservada em 0.3.0 |
| Etapa 2 — fluxo operacional | Fases 2–4 | Implementada em 0.2.0, conforme ESCOPO_ETAPA_2; geração de proposta e remessa de troca fora do escopo |
| Etapa 3 — financeiro/acabamento | Fases 5–6 | Código entregue em 0.3.0: créditos/estornos/painel/encerramento, ajuda e comentários; homologação Google pendente |

As sete etapas numeradas na sidebar são áreas do negócio; não são os três blocos de desenvolvimento. As listas abaixo preservam o planejamento técnico inicial; os relatórios registram o que foi efetivamente entregue e seus limites. Itens propostos nessas listas não devem ser confundidos com homologação concluída.

## Regras de trabalho propostas

- Discutir as decisões que afetam a próxima entrega e registrá-las.
- Manter o escopo de cada fatia explícito.
- Entregar arquivos completos do Apps Script, relatório e diferenças em relação à base.
- Preservar dados e o fluxo de boletos em todas as fatias.
- Validar em uma cópia antes de usar na planilha de trabalho.
- Atualizar contexto, decisões, fontes e histórico ao concluir a rodada.
- Registrar limites da simulação e da homologação real; não confundi-los.
- Não adicionar recursos do Licita por disponibilidade de código ou de esquema.

## Fase 0 — discussão do planejamento

**Planejamento inicial, preservado como histórico.**

Documentar o fluxo, o modelo inicial, a criação automática da estrutura, a compatibilidade e as pendências. Próxima atividade: discutir P01–P09 conforme prioridade.

Saída esperada: versão do modelo decidida para a base; percurso mínimo e limites operacionais claros. Nenhuma execução na planilha nesta fase.

## Fase 1 — base, preparação e compatibilidade

Entregas propostas:

- Configuração central da planilha, fuso e pastas.
- Preparação idempotente das 18 abas e de todos os campos do modelo aprovado.
- Migração dos IDs de boletos/fornecedores sem alterar os campos antigos.
- Mapeamento de cabeçalhos por nome nas novas tabelas.
- Contrato de escrita com ID de pedido, versão do registro e resultado conhecido.
- Diário mínimo de operações e histórico, com retomada conferível.
- Shell do app e diagnóstico de preparação.
- Cadastro/leitura/pagamento do boleto adaptados a ID estável.
- Plano concreto de transição para um único projeto responsável pelas escritas.

Aceite: preparar, interromper, retomar e repetir sem perda/duplicidade. Ordenar linhas não troca o boleto que será pago. Nenhuma escrita do app integrado é liberada com migração estrutural incompleta.

Dependências: P01, P05, P06 e P07.

## Fase 2 — licitações e empenhos

Entregas propostas:

- Cadastros de órgãos e fornecedores.
- Licitação, itens, documentos, resultado e filtros.
- Precificação estimada com valores informados; não motor fiscal.
- Empenhos e itens, endereço, prazo final confirmado e histórico de alterações.
- Ficha de processo com contexto e saldos de demanda.
- Dados de proposta comercial preparados; geração apenas se o formato estiver decidido.

Aceite: cadastrar processo com dois itens, resultado parcial e dois empenhos sem sobrescrever o primeiro. Preservar preço final e especificação comprometida mesmo após alteração posterior no cadastro do fornecedor/órgão.

Dependências: fase 1, P02 e P03 para geração de proposta.

## Fase 3 — compras e integração comercial dos boletos

Entregas propostas:

- Compras com fornecedor, condições, itens e custo.
- Conferência visual de especificações.
- Vínculo de boletos novos e existentes.
- Pendência de compra com condições/boletos incompletos.
- Visão por processo e por fornecedor.
- Histórico de cadastro, vínculo, pagamento e correção.
- Data efetiva do pagamento, valor pago conhecido e comprovante conforme P04, preservando as colunas e os dados antigos.

Aceite: uma compra parcelada com dois boletos; outra compra de fornecedor diferente; boleto legado sem vínculo ainda visível e pagável. Vínculo não duplica a despesa. Cliques/repetições com mesmo pedido não duplicam registro ou upload.

Dependências: fase 2 e P04.

## Fase 4 — envios e notas fiscais

Entregas propostas:

- Envios, rastreio, destino e comprovação.
- Aceite, recusa e ocorrência por item.
- Quantidades parciais e consolidação por empenho.
- NF de venda e itens; documento do fornecedor continua na compra.
- Apresentação da NF e condições financeiras.
- Contas a receber criadas a partir de valores revisados.
- Histórico de mudanças e arquivos.

Aceite: dois envios para um empenho, uma recusa e faturamento parcial; NF antes do despacho quando aplicável; falha após criação da NF não duplica contas na retomada.

Dependências: fase 3, P08 e P09 na definição de encerramento.

## Fase 5 — recebimentos e visão geral

Entregas propostas:

- Contas abertas, sem previsão, próximas e vencidas.
- Recebimento integral/parcial e retenção confirmada.
- Estorno de registro com trilha.
- Saldos por parcela, NF, empenho e processo.
- Cobrança registrada internamente.
- Painel com indicadores sem dupla contagem.
- Encerramento da venda e acompanhamento de fornecedor ainda aberto.
- Alertas locais calculados pelos prazos informados.

Aceite: dois créditos liquidam uma parcela, retenção estimada não quita saldo, estorno corrige o total, fornecedor aberto segue visível depois do crédito do órgão.

Dependências: fase 4 e P09–P11. Alertas por e-mail não são ativados sem decisão específica de canal e destinatários.

## Fase 6 — ajuda, acabamento e homologação integrada

A ajuda contextual de cada tela deve nascer junto com sua funcionalidade. Nesta fase, consolidar busca, guias e FAQ de ponta a ponta, melhorar navegação e conferir o conjunto.

Entregas propostas:

- Central e documentação de usuário coerentes com o código final.
- Teclado, foco, temas e telas menores.
- Testes do percurso completo, migração, gravação, falhas e concorrência.
- Pacote de instalação e relatório de validação.
- Homologação em cópia de Google Sheets / Apps Script.
- Plano de implantação na base de trabalho e ponto de retorno documentado.

Aceite: todo o fluxo pode ser operado pela interface; guias não prometem atomicidade, crédito bancário automático ou prazo genérico. Registros históricos ficam acessíveis.

## Contrato de escrita transversal

A futura implementação deverá separar a alteração persistida de sua leitura posterior. O resultado deve informar, de forma equivalente:

| Estado | Comportamento esperado |
| --- | --- |
| Recusada antes de efeitos | Mostrar motivo e manter o rascunho |
| Concluída e tela atualizada | Confirmar a ação e exibir dados atuais |
| Concluída, leitura falhou | Confirmar a escrita e preservar aviso de recarga |
| Parcial / pendente | Manter referência de operação e oferecer diagnóstico/retomada específica |
| Sem resposta / desconhecida | Conferir o pedido original antes de repetir |
| Registro mudou | Mostrar conflito e exigir revisão dos dados atuais |

O ID do pedido deve continuar o mesmo para repetir a mesma intenção. Mesmo ID com dados diferentes é conflito. Nova intenção recebe outro ID. A aplicação não pode tratar todos os erros como “nada foi salvo”.

## Atualizações futuras do esquema

Todas as abas da base aprovada serão criadas na primeira execução do app integrado. Isso não obriga publicar todas as telas ao mesmo tempo. Alterações posteriores de campos exigem nova versão de esquema, migração preservadora e validação.

A versão do app, a versão do esquema e a versão de cada registro têm finalidades diferentes e devem aparecer separadamente no diagnóstico.

## Formato de entrega futura

| Artefato | Finalidade |
| --- | --- |
| Arquivos .gs e .html completos | Instalação e revisão da versão |
| Manifesto do projeto, quando necessário | Configuração explícita de fuso/serviços |
| Patch sobre base aprovada | Conferir o que mudou |
| Relatório | Escopo, verificações, falhas conhecidas e limites |
| Evidências reprodutíveis | Relacionar teste ao código entregue |
| Documentação atualizada | Instalar, operar e continuar em outra conversa |

A fase documental foi preservada. A implementação da etapa 1 foi autorizada posteriormente e agora está em appsscript. A conversa agrupou as entregas em três blocos. Os três blocos de código estão entregues; a etapa 3 concretiza as fases 5–6, com homologação integrada no Google ainda pendente.

A revisão 0.2.1 acrescenta navegação escolhida pelo usuário e clareza das fichas, sem ampliar o escopo comercial ou antecipar o financeiro. [Relatório de UX](RELATORIO_UX_0_2_1.md).

## Entrega 0.3.0 e trabalho restante

Recebimentos, retenções confirmadas, estornos, comprovantes, vencimento/cobrança, indicadores e encerramento/reabertura implementados. Fontes comentados e manual/instalação/auditoria atualizados. 98 testes locais e verificação estática aprovados.

Resta homologar a versão integrada numa cópia do Google e registrar resultados visuais, de uso e serviços reais. Extensões comerciais/integrações permanecem fora desta entrega. [RELATORIO_ETAPA_3.md](RELATORIO_ETAPA_3.md).

## Revisão 0.3.1 — pedido posterior de ajuda

Central GRADIP implementada, com guias/contexto e comentários preservados; 117 testes locais. Nenhuma fase comercial nova nem alteração do esquema. Homologar a versão atual integrada numa cópia do Google. [Relatório](RELATORIO_AJUDA_0_3_1.md).

