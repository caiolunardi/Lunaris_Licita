# Decisões e pendências

## Decisão atual — contas mensais 0.7.0

Recorrência mensal apenas em DIVERSO, arquivo opcional, início/dia/fim, título por competência, meses curtos sem deriva. Janela móvel e geração recuperável antes dos totais/lembretes; regra nunca é somada. Valor futuro e fim preservam pagos; códigos/notas do primeiro mês não se repetem. Sem feriados, pagamento automático, valor variável, parcelamento de fornecedor, reativação retroativa ou fusão de avulsos. A extensão deixa essas escolhas explícitas em vez de inferir contratos. Implantação Google e homologação real pendentes. [Contrato e instalação](CONTAS_RECORRENTES_0_7_0.md).


## Decisões atuais — próximos boletos 0.6.1

Limitar futuros por quantidade, sem horizonte de dias; padrão cinco, mínimo um/máximo cinquenta. Vencidos e hoje completos. Mostrar prazo em dias e quantos futuros foram exibidos, com total do recorte. Nenhum aberto: continuar os horários, apenas mensagem curta. Não omitir envios só porque o conteúdo é igual.

Extensão aditiva do JSON v1 com quantidadeProximos, ausência antiga equivalente a cinco; não alterar esquema, vigência ou gatilho só por atualizar o código. Prévia usa preenchimento atual sem persistir. Instalados 0.6.0 e envios reais confirmados pelo usuário; atraso não foi tratado como falha de autorização. Próximo passo: instalar os cinco fontes/publicar 0.6.1. [Guia](NOTIFICACOES_BOLETOS_0_6_1.md).

## Decisões atuais — notificações 0.6.0

Uma mensagem individual contém três grupos e se repete em todos os horários escolhidos; resumo é relido, inclusive sem mudanças ou sem pendências. D+1..D+5 corridos; datas não são antecipadas/prorrogadas por finais de semana. Um relógio de cinco minutos atende todos os dias/horários, com janela de 30 minutos. Até 24 horários/50 destinatários sujeitos à cota efetiva da remetente.

Configuração JSON única em Configuracoes e diário técnico separado de ESQUEMA/Operacoes para não mudar hashes ou esquema financeiro. Somente a remetente altera agendamento ativo; outra conta pode assumir depois de pausado. Nenhum destinatário inferido. Resultado incerto não se repete naquele horário; próximo horário continua. Estrutura real criada e conferida, mas faltam instalar oito fontes, autorizar/publicar e preencher destinatários no app. [Guia e testes](NOTIFICACOES_BOLETOS_0_6_0.md).

## Comprovantes — 0.5.2

Usar a coluna L existente e a pasta pai real do arquivo original; nenhuma nova hierarquia/movimentação. Nome legível com BoletoID/pedido e link na linha por identidade. Anexo independente disponível antes/depois do pagamento; upload na quitação opcional, com pedido único. Pagar sem anexo e desfazer conservam documento; substituir conserva anterior/histórico. Falta de acesso/URL/pasta única bloqueia sem fallback. Shared Drives/permissões reais ficam para homologação, sem alegar suporte verificado. [Contrato/evidências](COMPROVANTES_BOLETOS_0_5_2.md).

## Observações — 0.5.1

Reaproveitar a coluna J existente, sem migração extra. Texto opcional multilinha até 4.000 caracteres, preservado sem trim/conversão; descrição mantém finalidade curta. Disponível no cadastro e edição posterior de fornecedor/outra conta, aberto/pago; busca pelo conteúdo. Edição registra antes/depois e autoria, com revisão/diário/retomada e descarte consciente. Não modifica dados financeiros. 181 testes e três roteiros Chromium aprovados; aplicação no Google pendente. [Contrato/instalação](OBSERVACOES_BOLETOS_0_5_1.md).

## Contas gerais — decisões aplicadas em 0.5.0

| Escolha | Aplicação / razão |
| --- | --- |
| Mesmo cadastro/listas | Tipo Fornecedor/Outra conta, todos por padrão; evita mais área/aba |
| Beneficiário independente | Conta geral não exige nem cria fornecedor ou licitação |
| Categorias fixas | Nove códigos estáveis com rótulos legíveis e Outros; sem cadastro adicional |
| Descrição opcional | Identifica competência/finalidade e entra na busca, nos dois tipos |
| Busca compartilhada | A pagar/Pagos seguem o mesmo recorte; total/contadores indicam filtro |
| Financeiro completo | Soma todos e separa grupos; não atribui despesas gerais ao custo/margem das vendas |
| Migração aditiva | T:W, legado sem tipo vira FORNECEDOR; sem inferências ou duplicação |
| Pedidos anteriores | Concluir com versão anterior antes de 1/2 → 3; hash legado preservado |
| Pagamento existente | Integral efetivo, comprovante opcional, desfazer e histórico; sem novo mecanismo bancário |
| Auditoria e instalação | Comentários, 166 testes, três roteiros Chromium, guia/manual/relatório; implantação Google pendente |

A autorização de Caio cobre implementar e documentar esta entrega. Recorrência, assinaturas, editar/reclassificar contas antigas, pagamento parcial de boleto, rateio de despesas gerais e integração bancária são extensões. Não duplicar títulos anteriores para mudar classificação. [Contrato](BOLETOS_DIVERSOS.md) e [relatório](RELATORIO_BOLETOS_0_5_0.md). Decisões das revisões anteriores abaixo permanecem históricas.

## Revisão visual — 0.4.2

Usar ícones prontos Lucide Static, incorporados no HTML com licença; sem fonte/CDN ou biblioteca de produção. Brilho e elevação de 3 px no mouse, foco visível e sem movimento com a preferência de acessibilidade. Os rótulos e a navegação existente continuam orientando o operador. Atualização em Index.html e APP_VERSAO; nenhuma migração adicional. [Detalhes](REFINO_NAVEGACAO_0_4_2.md).

## Correção de compatibilidade — 0.4.1

Usar BigInt(valor) no motor, sem literais com sufixo n que o editor recusou na imagem enviada por Caio. Preservar cálculo 1/esquema 2 e regenerar o cliente da fonte GS. Validação sintática ES2019 acrescentada aos testes e à conferência estática; Acorn é somente dependência de desenvolvimento. A execução no Google continua sendo uma verificação separada. [Correção](CORRECAO_PRECIFICACAO_0_4_1.md).

## Decisões aplicadas na calculadora — 0.4.0

| Pedido / escolha | Aplicação | Limite |
| --- | --- | --- |
| Matemática delegada por Caio | Motor próprio auditável, centavos e metas conferidos no lote; não copia fórmulas experimentais | Alíquotas e custos informados pelo operador |
| Modal só fecha pelo X | Sem fechamento por fundo/Escape; salvar/consulta mantêm aberto | Recarregar a página não preserva rascunho |
| Consultar/buscar cotações | Busca por todos os termos em descrição/fornecedor/referência/observações; 15 por página | Backend lê tabelas em memória |
| Nova aba na base | CotacoesPrecos criada/conferida, 26 campos; esquema 2 aditivo | Versão real permanece 1 até preparar o app novo |
| Preservar histórico | Snapshots versionados e operação confirmada; reutilização cria outra com origem | Sem editar/apagar cotações no app |
| Mesmo cálculo no cliente/servidor | HTML gerado da fonte única; servidor recalcula ao salvar | Atualização matemática exige novo contrato |
| Recuperação de falha | Diário/hash/trava; mesmo ID/payload na retomada | Pendência mantém novas gravações bloqueadas |

Implementação, testes e aba real foram autorizados; implantação Google ainda depende de acesso/configuração do projeto, não de repetir aprovação para esses trabalhos. [Relatório atual](RELATORIO_CALCULADORA_0_4_0.md).

## Requisitos confirmados nesta rodada

| ID | Requisito | Origem |
| --- | --- | --- |
| R01 | Controle simplificado em Google Apps Script e Google Sheets | Pedido de adaptação do Licita |
| R02 | Sete etapas: licitação, empenho, compra, envio, NF, boleto e recebimento | Fluxo enumerado pelo usuário |
| R03 | Reaproveitar o módulo de boletos existente | Pacote fornecido e pedido anterior |
| R04 | Usar a planilha 1S4cBLHNpPPLmTJqZ0pBLvTIfBQeIjKwY-5p8i58-Gwk | Mensagem atual |
| R05 | Criar automaticamente todas as abas/campos necessários no primeiro uso | Mensagem atual |
| R06 | Documentar em Lunaris_APPSCRIPT antes de criar lógica/código | Mensagem atual |
| R07 | Discutir as implementações depois da documentação | Mensagem atual |
| R08 | Usar os sistemas GradIP como referência da adaptação e da interface | Pedido original, antes desta rodada documental |
| R09 | Organizar as abas na ordem do processo licitatório | Mensagem de 07/10/2026, após explicação das 18 abas |

A preservação dos dados existentes decorre da ampliação solicitada e do reaproveitamento do módulo; não há pedido para limpar ou substituir a base.

## Evidências observadas, sem decisão de produto adicional

| ID | Observação |
| --- | --- |
| E01 | A planilha tem Boletos e Fornecedores |
| E02 | Boletos A:F corresponde ao contrato do pacote recebido |
| E03 | Fornecedores usa o cabeçalho FORNECEDORES na coluna A |
| E04 | Localidade pt_BR e fuso America/Sao_Paulo |
| E05 | O pacote atual não guarda ID estável, compra ou licitação em cada boleto |
| E06 | O Licita documenta os ciclos de pós-venda e financeiro, com partes ainda planejadas |
| E07 | O repositório de destino estava vazio antes desta documentação |
| E08 | A revisão complementar encontrou 13 documentos já publicados e consultou diretamente as diretrizes GRADIP |

## Propostas deste planejamento

Desenho original. As escolhas aplicadas à etapa 1 estão registradas abaixo; as demais continuam como propostas:

- Um app integrado e um projeto responsável pelas escritas.
- 18 abas com tabelas de cabeçalho/itens e diários de histórico/operação.
- IDs estáveis, controle de versão e pedidos recuperáveis.
- Uma compra/envio/NF por empenho, com vários registros por empenho.
- Um boleto por compra vinculada, com vários boletos por compra.
- Recebimento parcial e retenção confirmada.
- Pagamento integral de boleto preservado na primeira versão.
- Documentos no Drive e interface com ajuda contextual.
- Entregas por fases, sem transportar a infraestrutura ou IA do Licita.

## Pendências para discussão

| ID | Escolha | Proposta inicial | Momento de decisão |
| --- | --- | --- | --- |
| P01 | Modelo de abas/campos | Revisar as 18 abas; manter tabelas de itens e IDs para relações | Antes da fase 1 |
| P02 | Relações e exceções de documentos | Um empenho por compra/envio/NF; vários registros por empenho. Empenho sem licitação e documento com vários empenhos precisam de decisão | Antes da fase 2; revisar antes da fase 4 |
| P03 | Proposta comercial | Primeiro guardar dados e arquivo; definir template, Word/Google Docs/PDF e momento de geração | Antes de implementar geração |
| P04 | Boletos e outras formas de pagar | Uma compra por boleto; pagamento integral com data real, valor efetivo e comprovante. Confirmar obrigatoriedade dos campos, rateio, parcial, PIX/cartão e obrigações sem arquivo | Antes da fase 3 |
| P05 | Projeto e transição do app | Escolher projeto existente ou novo; uma única implantação responsável por escrita | Antes da fase 1 |
| P06 | Identidade visual | Preservar tema/comportamento do app existente e adaptar marca; decidir uso da paleta Lunaris. Preferência individual permanece local ao navegador | Antes do shell visual |
| P07 | Pasta dos documentos | Preservar pasta de boletos; definir pasta-base para edital, empenho, pedido, envio e NF | Antes dos uploads novos |
| P08 | Recusa, troca e devolução | Registrar ocorrência no MVP; decidir controle de remessa de substituição e saldo sem dupla contagem | Antes da fase 4 |
| P09 | Recebimento e encerramento | Confirmar marco do prazo, retenções, créditos parciais e distinção venda/financeiro encerrados | Antes da fase 5 |
| P10 | Acesso ao app | Confirmar usuários e configuração real; não copiar automaticamente a exposição sugerida no ZIP | Antes de implantar |
| P11 | Alertas | Painel local preservado; notificações internas de boletos implementadas na 0.6.0, com três grupos, dias/horários/destinatários configuráveis | Instalar/autorizar e cadastrar destinatários antes de ativar |
| P12 | Caixa e margem | Indicadores separados e saldo bancário manual identificado; caixa conciliado exige escopo adicional | Antes de chamar qualquer indicador de saldo disponível |
| P13 | Pedido direto ou marketplace | Confirmar se a entrada genérica de operação será parte da primeira versão ou extensão posterior. Definir documento de origem e empenho opcional, sem criar licitação fictícia | Antes de fechar o modelo aprovado, caso incluído no MVP |
| P14 | Local da sidebar | Menu lateral do Web App como direção recomendada; navegação auxiliar na própria planilha é viável com script vinculado. Confirmar qual superfície será desejada antes de implementar | Antes de implementar a navegação |

Essas pendências orientam a conversa; não é necessário responder a todas para começar a discutir. Resolver primeiro as que afetam a base e o percurso mínimo.

## Como registrar uma decisão futura

Para cada decisão, registrar data, responsável, escolha, motivo, documentos afetados e consequência no modelo/fluxo. Alteração do esquema requer versão própria. A opção recomendada nesta página não deve ser convertida em decisão confirmada sem a discussão correspondente.

## Próxima atividade

Homologar 0.3.0 numa cópia do Google e registrar resultados. As escolhas aplicadas nas três etapas estão abaixo; extensões e configuração real de produção permanecem pendentes.

## Registro da implementação — etapa 1

Caio autorizou “então pode mandar bala na etapa 1”. A entrega corresponde à base e ao reaproveitamento dos boletos, conforme o agrupamento discutido na conversa. As escolhas técnicas abaixo concretizam essa entrega; não são respostas explícitas do usuário a todas as pendências.

| Referência | Escolha aplicada no app 0.1.0 | Limite / decisão que permanece |
| --- | --- | --- |
| P01 | Esquema 1 com 18 abas/294 campos; legado fixo e extensões à direita | Relações comerciais ainda serão validadas por suas fases; base real não migrada |
| P04 | Quitação integral com data real e valor desembolsado obrigatórios; link de comprovante opcional | Parcial, rateio, outras formas e vínculo com compra seguem futuros |
| P05 | Entregar todos os arquivos para atualizar o projeto de boletos; homologar primeiro num projeto/cópia de testes | Projeto real/URL não foram acessados; transição efetiva permanece pendente |
| P06 | Tema GradIP recebido, sem alteração; título Lunaris | Paleta/identidade definitiva ainda aberta |
| P07 | Pasta existente de boletos como padrão; demais documentos sem pasta-base | Teste real de acesso pendente; uploads novos de outras etapas não implementados |
| P10 | Padrão privado MYSELF, execução USER_ACCESSING, identidade conferida em cada entrada | Usuários adicionais e configuração real a decidir antes de ampliar acesso |
| P14 | Menu lateral recolhível do Web App, etapas na ordem e diagnóstico/ajuda | Sidebar no editor Sheets não entregue |

App 0.1.0, esquema 1, 33 testes locais aprovados. A implementação não confirmou automaticamente o tratamento de marketplace, empenho sem licitação, regras de recebimento ou fechamento financeiro.

## Registro da implementação — etapa 2

Caio autorizou o fluxo operacional após aprovar a etapa 1. As escolhas concretizam o pedido; não são respostas explícitas a cada pendência do planejamento.

| Referência | Aplicado em 0.2.0 | Permanece aberto |
| --- | --- | --- |
| P02 | Empenho ligado a licitação/itens ganhos; um empenho por compra, envio ou NF; vários documentos por empenho | Documentos sem licitação e multiempenho |
| P03 | Dados e arquivo de proposta, preços/custos informados e estimativa identificada | Template e geração |
| P04 | Compra opcional no boleto; vínculo administrativo de boleto novo/antigo; mesmo fornecedor, sem dupla despesa | Rateio, parcial e outras formas de pagar |
| P07 | Upload de documento em ficha salva, pasta existente configurável via PastaDocumentosID; fallback para pasta de boletos | Organização definitiva, compartilhamento e seletor de pasta na UI |
| P08 | Aceite/recusa com motivo e ocorrência; recusa não libera automaticamente saldo de envio | Remessa de substituição/devolução e seu saldo |
| P09 | NF externa e parcelas revisadas, sem crédito automático; prazo informado | Créditos, estornos, retenções confirmadas e encerramento na etapa 3 |
| P13 | Operação padrão parte da licitação; não cria licitação fictícia | Entrada direta/marketplace como extensão |
| P14 | Sidebar do Web App habilita áreas 1–6 e cadastros | Navegação auxiliar no editor Sheets |

Mantidos esquema 1, manifesto privado, identidade do operador, tema original e legado de boletos. Novas operações bloqueiam diante de pendência, confiam em IDs/versões/revisões e recusam sobrescrever dados alterados fora do plano. Documentos principais não têm exclusão física. Instalação e limites: [INSTALACAO_ETAPA_2.md](INSTALACAO_ETAPA_2.md), [RELATORIO_ETAPA_2.md](RELATORIO_ETAPA_2.md).

## Pedido e entrega de 0.2.1

Caio pediu escolha visual entre abas e sidebar e reforçou UX amigável para leigos. O Web App agora possui botão de alternância e preferência local. A revisão orienta as fichas por situação, explica resultados por produto/remessas parciais, indica campos obrigatórios, mostra campos pertinentes conservando valores e usa ações como Registrar entrega. O esquema e as regras comerciais permanecem. Não houve teste de usabilidade com usuários. [RELATORIO_UX_0_2_1.md](RELATORIO_UX_0_2_1.md).

## Etapa 3 — autorização e decisões aplicadas em 08/10/2026

Caio autorizou financeiro/acabamento e exigiu comentários em todos os códigos para auditoria. Isso autoriza concretizar a entrega; as escolhas abaixo são decisões de implementação, sem alegar resposta individual do usuário a cada pendência antiga.

| Referência | Aplicado em 0.3.0 | Limite |
| --- | --- | --- |
| P09 | Créditos em centavos, parciais, retenção confirmada e estorno integral; prazo informado/ajuste justificado | Sem motor fiscal ou prazo jurídico automático |
| P09 | Encerrar pela demanda de empenhos confirmados, com aceite/faturamento/liquidação completos e sem pendências; reabrir com motivo | Ganho ainda sem empenho é aviso explícito; novo empenho exige reabrir |
| P09 | Fornecedor separado da venda, com documentação/valores conhecidos antes de afirmar pagamentos conferidos | Boleto aberto não impede fechamento; sem conciliação bancária |
| P11 | Alertas locais por prazos e antecedência existente, cinco dias por padrão | Sem acionadores, e-mail, mensagens ou destinatários |
| P12 | Custo comercial, nominal de títulos e caixa conhecido separados; saldo a receber bruto menos créditos/retenções confirmadas | Não afirma saldo bancário disponível nem lucro final |
| R10 | Financeiro/acabamento entregue como terceiro bloco | Homologação Google e com usuários ainda pendente |
| R11 | Fontes de produção/testes comentados; 259 funções de produção verificadas; JSON explicado em documento | Comentário não substitui evidência de comportamento |

Estorno reproduz valores e data civil do original, retificando o período original. Não representa saída bancária. Correção parcial: estorno integral e novo registro correto. Um estorno por original, ambos preservados.

Operações financeiras protegem versões/revisões e fontes fora do plano; intervenção manual bloqueia retomada sem apagar dados. Pendências/inconsistências suspendem indicadores. Instalação: [INSTALACAO_ETAPA_3.md](INSTALACAO_ETAPA_3.md); evidências: [RELATORIO_ETAPA_3.md](RELATORIO_ETAPA_3.md).

## Revisão de ajuda 0.3.1

Pedido de Caio: ler o repositório IPUSP e implementar ajuda/guia/FAQ no Lunaris. Decisão R12: aplicar o mecanismo GRADIP com conteúdo comercial conferido contra a versão existente. Três camadas e busca local, sem dependência de backend.

Particularidade do Lunaris: ajuda independente do modal comercial para preservar ficha, pedido, rascunho e arquivo. IDs anteriores de botão/overlay/título/fechar conservados; abrir não altera negócio. Guia contextual usa um mapa único por área. Busca expande FAQ encontrado e depois restaura seus estados.

117 testes locais aprovados; homologação visual/Google/usuários continua pendente. [CENTRAL_DE_AJUDA.md](CENTRAL_DE_AJUDA.md).

