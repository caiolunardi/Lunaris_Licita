# Contexto atual

## Revisão atual — contas mensais recorrentes 0.7.0

Caio autorizou internet/aluguel/outras contas recorrentes mensais, sem necessidade de boleto, junto aos compromissos do mês. Contrato escrito antes do código em [Contas recorrentes](CONTAS_RECORRENTES_0_7_0.md). Cadastro DIVERSO aceita arquivo opcional, repetição, dia mensal e término. Arquivo e notas do cadastro são somente do primeiro mês; outros meses começam sem código de barras.

Cada mês gera um título real e independente. A regra nunca é somada ao financeiro; totais/listas/recebimentos/e-mails preservam seus conceitos. Janela atual+11, ampliada ao consultar período futuro, lote máximo 24 antes do resumo completo. Identificação determinística e diário impedem duplicar após falhas. Gestão permite valor desde o próximo mês e término inclusivo, preservando mês atual/pagos/histórico; comprovante futuro sem baixa impede alteração desse título.

App 0.7.0/esquema 4/cálculo 1; 20 tabelas centrais/338 campos + diário de e-mail/12 = 21 abas padrão; 36 fontes. Migrar só após concluir pedidos antigos e instalar todos os fontes compatíveis. Não há nova permissão, relógio, integração bancária ou mensalidade variável automática.

Base remota de partida 5e2f555562b83e90ec9bb7968b8cd8cf2c8252e9, todos os 97 blobs conferidos; fontes não alterados são preservados. Nenhuma leitura/escrita da planilha/Drive reais, envio real ou implantação Apps Script nesta revisão. O guia atual registra a instalação manual e evidências locais; estados anteriores abaixo são históricos.


## Revisão atual — 16/10/2026, próximos boletos 0.6.1

Caio aprovou substituir a janela de cinco dias pelos próximos boletos futuros, sem limite de data, com quantidade configurável (1–50, padrão cinco). Vencidos/hoje continuam completos; futuros são ordenados antes do limite, com “vence em X dias”, contagem do recorte e totais somente dos exibidos. Sem abertos, texto curto em vez de tabelas zeradas. A prévia usa o número digitado sem salvar/enviar.

JSON ganha quantidadeProximos; ausência em 0.6.0 usa cinco sem escrever/reiniciar vigência. Cliente antigo conserva valor salvo. Esquema 3/cálculo 1/20 abas/33 fontes/manifesto/acionador mantidos. 227 testes/estática, validação de navegador e instalação de cinco fontes no [guia atual](NOTIFICACOES_BOLETOS_0_6_1.md).

Estado real: 0.6.0 já instalado pelo usuário, configuração ativa nos sete dias, 11:00/15:00/18:00, quatro destinatários, acionador identificado. Histórico das 11h teve quatro envios e usuário confirmou chegada para si após atraso. Não houve correção de código por essa demora. Nesta entrega, somente quantidadeProximos=5 é acrescentado ao JSON real, sem mudar outras chaves e sem enviar mensagens adicionais. A implantação Google 0.6.1 continua dependente da substituição/publicação dos cinco fontes.

## Revisão atual — 15/10/2026, notificações 0.6.0

Caio confirmou um e-mail completo com três grupos, repetido em cada horário, e pediu dias da semana, quantidade, horários e destinatários configuráveis, com alterações na planilha. Implementados Notificacoes.gs, InterfaceNotificacoes.html e NotificacoesUI.html; preparação, menu, ajuda, versão e manifesto integrados. As entradas remotas conservam autorização; o acionador privado verifica conta efetiva/trigger/projeto/base. Diário auxiliar não altera hashes financeiros. Janela de 30 minutos e resultados incertos documentados.

Base real conferida em esquema 3 e Boletos A:W; somente Configuracoes!A20:E20 e nova NotificacoesEnvios/12 campos foram escritos e relidos. Configuração pausada, sem destinatários. App 0.6.0/esquema 3/cálculo 1, 20 abas na base padrão/33 fontes. Nenhuma instalação no Apps Script, relógio Google ou e-mail real. 221 testes/estática e Chromium de notificações/sete áreas aprovados; evidências visuais e os oito fontes a instalar no [guia atual](NOTIFICACOES_BOLETOS_0_6_0.md). Destinatários serão digitados pelo usuário, sem inferência de contatos. Publicação no GitHub não ativa o recurso no webapp.

## Revisão atual — 14/10/2026, arrastar comprovante 0.5.3

Caio pediu arrastar/soltar no campo de anexo do modal. Área tracejada do comprovante em Anexar/Substituir e Confirmar pagamento; botão/teclado preservados. Eventos delegados funcionam após remontagem e usam a mesma validação: um PDF/imagem com conteúdo até 10 MB, sem enviar sozinho. Destaque durante arraste, erros para múltiplos/inválidos e proteção fora da área; File/data/valor conservados com ajuda/descarte.

App 0.5.3, esquema 3, cálculo 1, 19 abas/324 campos/30 fontes. Somente Script.html, LunarisAjuda.html e APP_VERSAO em Configuracao.gs mudam na produção; Index/backend/Drive/manifesto não mudam. 207 testes/estática e roteiros Chromium comprovantes/sete áreas aprovados; bytes do arquivo de drop efetivamente conferidos no Drive sintético. Capturas claro/escuro/celular/desktop revisadas. Nenhuma escrita real/implantação Google. [Guia atual](ARRASTAR_COMPROVANTE_0_5_3.md).

Atualizar os três fontes sobre 0.5.2 e publicar nova versão. Instalação anterior usa conjunto completo e guias de preparação; resultado da migração real ainda não foi reconferido.

## Revisão anterior — 14/10/2026, comprovantes 0.5.2

Caio pediu anexo por boleto para comprovante, identificado com a obrigação, link na planilha e arquivo junto ao boleto no Drive. Reaproveitada ComprovantePagamentoURL (L). Anexar nos detalhes em aberto/pago, nos dois tipos; também na confirmação do pagamento. Pasta real do arquivo original, nome com BoletoID/pedido; sem novas pastas/movimentos ou compartilhamento. Substituição explícita conserva documento anterior/histórico; quitação sem anexo e desfazer conservam link.

App 0.5.2 / esquema 3 / cálculo 1; 19 abas/324 campos/30 fontes. Plano recuperável com digest/ID/pasta e antes/depois; reenvio só aceita original. Reconferência e relocalização por ID após Drive impedem gravar em outro boleto após reordenar linhas. Sem acesso/URL Drive/pasta única bloqueia, sem fallback. 204 testes e quatro roteiros Chromium aprovados; capturas claro/escuro/celular/desktop inspecionadas. Nenhuma base/pasta/implantação Google alterada nesta entrega. [Contrato, instalação e evidências](COMPROVANTES_BOLETOS_0_5_2.md).

Continuidade da instalação: em 13/10, a leitura real encontrou esquema 2 concluído e Boletos com A:S, sem os quatro campos T:W. Reprodução mostrou mensagem de versão com Inicializacao.gs antigo e Configuracao novo. A orientação foi substituir Configuracao/Inicializacao/Esquema da mesma versão e publicar novamente; o sucesso real posterior não foi informado/verificado. Para instalar agora, não presumir esquema 3 pronto; manter o guia de migração e não alterar VersaoEsquema manualmente.

## Revisão anterior — 13/10/2026, observações 0.5.1

Caio pediu campo por boleto para anotações diversas, inclusive código de barras. Reaproveitada Observacoes (J), sem mudar esquema 3/19 abas/324 campos. Observações opcionais até 4.000 caracteres no cadastro dos dois tipos, com quebras/espaços/zeros; consulta/edição posterior inclusive em títulos antigos/pagos e busca pelas notas. Salvar altera somente notas/metadados, com ID/revisão/diário/histórico e retomada.

App 0.5.1 / cálculo 1 / 30 fontes; seis fontes atualizados desde 0.5.0. Ajuda: 14 seções, 39 cards e 19 FAQs. 181 testes, verificação estática e três roteiros Chromium aprovados; capturas no celular claro/escuro conferidas. Autenticação/manifesto/IDs/valores/pagamentos/estrutura/calculadora preservados. Nenhuma base real ou implantação Google alterada. [Contrato, testes e instalação](OBSERVACOES_BOLETOS_0_5_1.md).

A edição de observações passa a estar disponível; edição/reclassificação de outros dados continua extensão. A atualização preserva hash de cadastro sem a chave nova e recuperação dos planos de pagamento 0.5.0. Instalar também Operacoes.gs, necessário ao despacho da edição; publicação no GitHub não equivale a instalar no Google.

## Revisão anterior — 13/10/2026, boletos e outras contas 0.5.0

Caio autorizou implementar e documentar energia/Enel, internet, aluguel e outros boletos na mesma tela dos fornecedores. Foi lida a main atual 82208ac09252f3c832dcb65f6881ec615861673b, preservando calculadora e visual 0.4.2; não usar um checkout antigo 0.3.1 para sobrescrever o projeto.

Entregue: Fornecedor ou Outra conta; beneficiário e categoria obrigatórios para a segunda, descrição opcional para ambos; valor/vencimento/arquivo obrigatório, nove categorias. Outra conta não cria fornecedor e não pode ter compra. A pagar/Pagos mostram todos, com filtros de tipo/categoria e busca comum; o total do mês segue o recorte com indicação explícita e Mostrar todos. Visão geral usa o conjunto completo e separa os grupos sem alterar custos/margens/encerramento dos processos.

App 0.5.0 / esquema 3 / cálculo 1; 19 abas/324 campos e os mesmos 30 arquivos Apps Script. Migração acrescenta T:W ao final de Boletos e marca tipo antigo ausente como FORNECEDOR. Preserva A:S, IDs e pagamentos; não adivinha categorias ou valores/datas antigos. Pedidos pendentes em esquema 1/2 bloqueiam migração antes de efeitos, para concluir com a versão anterior. Campos incompatíveis/ocupados são preservados e diagnosticados.

166 testes Node, verificação estática e três roteiros Chromium aprovados com serviços sintéticos. Cadastro/pagamento/desfazer, filtro/busca/total, diário/upload/retomada, sete áreas, calculadora e telas 360–1280 px/temas conferidos. Ajuda com 14 seções/19 FAQs; comentários e documentação para auditoria. Nenhuma leitura/escrita na base real nem atualização da implantação nesta rodada. Autenticação/manifesto/IDs e matemática preservados.

Próximo passo: [instalação 0.5.0](INSTALACAO_BOLETOS_0_5_0.md) em cópia, preparação 1/2 → 3, homologação e nova versão da implantação existente. [Contrato](BOLETOS_DIVERSOS.md), [relatório](RELATORIO_BOLETOS_0_5_0.md). Sem geração recorrente, edição/reclassificação retroativa ou pagamento parcial de boleto. Não recriar títulos antigos só para classificá-los; não deixar código antigo escrevendo depois da migração.

As revisões abaixo registram estados históricos, não a situação atual da instalação Google.

## Última revisão — 10/10/2026, navegação 0.4.2

Caio aprovou a aparência anterior e pediu ícones prontos em todas as opções do menu/abas, com brilho e elevação ao passar o mouse. Foram incorporados 13 ícones Lucide Static 1.55.0 em Index.html, com avisos de licença, rótulos/IDs preservados e sem carregamento externo. A mesma navegação usa o novo visual em ambas as posições. Hover sobe 3 px, com sombra e brilho; foco destacado, toque sem elevação e movimento reduzido respeitado. Layout revisado para acomodar os nomes.

App 0.4.2, esquema 2, cálculo 1, 30 fontes do Apps Script. 136 testes existentes, verificação estática e roteiro Chromium aprovados; temas/abas/menu/celular inspecionados. Nenhuma escrita na base nesta rodada. Atualização concreta: Index.html e APP_VERSAO, seguida de nova versão da implantação Google. [Revisão e instruções](REFINO_NAVEGACAO_0_4_2.md). Não inferir implantação pelo GitHub; o projeto Google continua sem acesso direto do agente.

## Última correção — 10/10/2026, motor 0.4.1

Caio enviou imagem do editor BOLETOS com `ParseError: Unexpected token ILLEGAL`, linha 24 de PrecificacaoMotor.gs. O literal `10n` e as outras 27 ocorrências de literais BigInt foram substituídos por BigInt(valor); a cópia HTML foi regenerada. Os testes anteriores em Node/Chromium não cobriam essa rejeição do editor. Agora, teste de regressão e verificação estática analisam ambos os motores com Acorn em perfil ES2019 conservador, sem alegar emulação do Google.

App 0.4.1, esquema 2 e cálculo 1; 136 testes locais e roteiro Chromium da calculadora aprovados, com serviços sintéticos. Atualizar os dois motores e APP_VERSAO no editor, preservando IDs/pastas. Não há nova migração nem escrita na base nesta correção. Execução do cálculo e publicação de nova versão no projeto Google permanecem pendentes. [Correção e instruções](CORRECAO_PRECIFICACAO_0_4_1.md).

As entregas anteriores abaixo conservam suas versões e evidências históricas.

## Última entrega — 10/10/2026, calculadora 0.4.0

Caio pediu um ícone de calculadora para precificar considerando compra, impostos, fretes e lucro; após a análise do Licita/Controle.xlsx, delegou a matemática e autorizou implementar/documentar. Exigiu modal fechado somente pelo X, histórico pesquisável e nova aba na base existente. O contrato foi publicado no GitHub antes do código, em `9f687a4e91348a44b6e406a07a315d61e6a8b18f`.

Entregue: cinco objetivos; custos por unidade/total; taxas sobre compra/venda separadas; lucro/margem e resultados unitários/totais; aritmética inteira com verificação da oferta em centavos. Motor cliente gerado da fonte do servidor. Salvar recalcula e usa diário/retomada; consultar preserva snapshot; reutilizar cria outra cotação com origem. Modal independente, foco/rascunho preservados, guia na ajuda e resumo de resultado no celular.

App 0.4.0, esquema 2, cálculo 1, 30 arquivos Apps Script. A base real tinha 18 abas e configuração 1 concluída; recebeu `CotacoesPrecos` (26 campos, ID `810040026`) com cabeçalho/formatos/filtro e nenhuma cotação fictícia. IDs/ordem/propriedades das 18 abas anteriores foram conferidos e preservados. `Configuracoes.VersaoEsquema` permanece 1 até preparar a instalação nova.

135 testes locais e verificações estáticas aprovados; 18 testes novos incluem 160 cenários de arredondamento. Chromium passou na calculadora e no fluxo comercial/financeiro completo, com serviços sintéticos, temas, ajuda, teclado e celular. O roteiro anterior corrigiu uma asserção sobre input de arquivo: o app conserva a referência e limpa o seletor por design; agora verifica nome exibido e bytes efetivamente enviados. O navegador também revelou acesso a campo de endereço inexistente em compra/NF; corrigido em Fluxo.html.

Próximo passo concreto: instalar seis arquivos novos e oito atualizados, preparar 1 → 2, publicar uma nova versão na implantação Google e homologar. ID do projeto/implantação não foi informado nem verificado; não afirmar que o Web App já foi atualizado. [Contrato](CALCULADORA_DE_PRECOS.md), [instalação](INSTALACAO_CALCULADORA_0_4_0.md), [relatório](RELATORIO_CALCULADORA_0_4_0.md).

As seções seguintes conservam o histórico de observações e decisões anteriores.

## Objetivo e motivação

Caio quer controlar a operação familiar de vendas ao governo, hoje resumida em sete etapas: licitação, empenho, compra, envio, nota fiscal, boleto do fornecedor e recebimento na conta.

O projeto Licita contém uma modelagem ampla, mas demanda mais recursos. A possibilidade de mudança do ambiente comercial para um marketplace torna desejável uma solução menor em Apps Script, usando Sheets como banco e Drive para os documentos.

Este repositório foi criado para manter a continuidade entre conversas. Seu conteúdo deve explicar o que será feito, o que já existe e o que ainda precisa de decisão.

## Pedido que originou esta documentação

Registrar todo o plano em `caiolunardi/Lunaris_APPSCRIPT` **antes de criar lógica ou código**. O futuro script deverá preparar automaticamente, na primeira execução, todas as abas e campos necessários na planilha já existente.

Esse foi o escopo da rodada documental. Depois, Caio autorizou a implementação da etapa 1: “então pode mandar bala na etapa 1”.

## O que foi efetivamente observado

| Objeto | Resultado |
| --- | --- |
| Repositório de destino | Vazio na leitura inicial; acesso de escrita disponível |
| Licita | Documentação operacional, contrato do licitante, modelo de dados, financeiro e identidade visual consultados |
| ZIP de boletos | Seis arquivos; backend, interface, comportamento, tema e instruções examinados |
| Planilha | Título Boletos, localidade pt_BR, fuso America/Sao_Paulo |
| Aba Boletos | Cabeçalhos A:F: Fornecedor, Valor, Vencimento, Pago, Arquivo, Pago em |
| Aba Fornecedores | Cabeçalho A: FORNECEDORES |
| Dados comerciais das linhas | Não copiados para esta documentação |

A leitura de cabeçalhos não equivale a uma auditoria de todos os registros. Duplicidades, linhas sem ID, datas inválidas e vínculos ausentes deverão ser verificados na preparação da implementação.

## Configuração existente

- Planilha: `1S4cBLHNpPPLmTJqZ0pBLvTIfBQeIjKwY-5p8i58-Gwk`.
- Pasta de boletos indicada no código recebido: `1ZLkl8g9P-tIO4lAgJeRshUnw8_kkR72D`.
- Fuso esperado: America/Sao_Paulo.
- O app recebido grava boletos e fornecedores; não cobre as outras seis áreas.
- A pasta foi identificada pelo código, sem teste de acesso ou listagem de seu conteúdo nesta rodada.
- O ZIP não comprova qual versão está implantada no Apps Script. ID do projeto, URL do web app e configuração real de acesso ainda não foram verificados.

## Revisão documental complementar — 07/10/2026

Nesta revisão, o repositório já continha os 13 documentos iniciais no commit `13c8f38b54029883e1318e21f9f4dc96e6b135bb`. Todos foram recuperados para conferência de cobertura e consistência. A tabela de observações acima descreve a leitura inicial registrada naquele planejamento; a planilha e o ZIP não foram novamente inspecionados nesta revisão.

Foram consultadas diretamente as diretrizes de interface, componentes, tema e ajuda de `caiolunardi/Sistemas_IPUSP_GoogleScript`, no commit `5d961f4069e74eec16369860c3da74a79195af93`.

A revisão acrescenta a matriz de cobertura do pedido e as fontes GRADIP, esclarece o registro proposto da data real/valor/comprovante de pagamento e corrige a preferência individual de tema para permanecer no navegador. A adaptação para pedido direto/marketplace foi explicitada como pendência, sem alterar a quantidade proposta de 18 abas ou confirmar uma arquitetura nova. Somente documentos foram alterados.

## Proposta de arquitetura

Um único app web Apps Script, dividido internamente por módulo, usando a mesma planilha. O usuário trabalha nas telas; a quantidade de abas técnicas não deve aparecer como complexidade na operação cotidiana.

A proposta mantém cadastros simples, documentos no Drive, identificadores estáveis e registros vinculados. Suporta vários empenhos, compras, envios e recebimentos quando necessários, com um percurso padrão curto para o caso de um único registro por etapa.

## Estado dos artefatos — app 0.3.1 / esquema 1

| Artefato | Situação |
| --- | --- |
| ZIP recebido e temas | Referência inicial; comportamento preservado, com comentários de auditoria |
| Estrutura de 18 abas/294 campos | Implementada e preservada; não aplicada à base real por esta entrega |
| Inicialização e boletos | Preparação em lotes, IDs e legado; pagamentos efetivos e compras vinculáveis |
| Fluxo operacional | Cadastros, licitação/resultados, empenho, compra, envio, NF e parcelas |
| Financeiro | Créditos parciais, retenção confirmada, estorno integral, comprovante, cobrança e vencimento |
| Acompanhamento | Saldos por vínculo, Visão geral, alertas locais e encerramento/reabertura |
| Operações/histórico | Planos recuperáveis, revisões e fontes protegidas; conflitos externos preservados |
| Navegação e UX | Abas/menu lateral, áreas 1–7, cadastros, Visão geral e central de ajuda GRADIP |
| Comentários | Fontes de produção/testes comentados; 275 funções de produção com comentário adjacente |
| Testes | 117 locais aprovados e verificação estática; serviços e DOM simulados |
| Navegador e Google reais | Homologação pendente; Chromium ausente e download de instalação inválido |
| Implantação | Não realizada nesta entrega; ID do projeto/URL não verificados |

Código em [appsscript](../appsscript), [atualização](INSTALACAO_AJUDA_0_3_1.md), [manual](MANUAL_OPERACAO.md), [auditoria](AUDITORIA_CODIGO.md) e [relatório](RELATORIO_ETAPA_3.md). Serviços simulados usam dados sintéticos. Não houve leitura/escrita da base comercial ou da pasta reais nesta rodada.

Caio autorizou as três etapas após revisar cada entrega. O app opera a partir de licitação/itens ganhos; marketplace/pedido direto e documentos sem/multiempenho permanecem extensões. A publicação do código não comprova qual versão está instalada no Google.

## Pedido posterior — ordem e sidebar

Em 07/10/2026, depois da explicação das 18 abas, Caio pediu sua organização na ordem do processo licitatório e perguntou se poderia haver sidebar devido ao espaço da faixa horizontal. A ordem foi registrada como R09. O inventário e o dicionário agora acompanham o processo, com cadastros e suporte ao final como proposta de organização.

Foram documentadas duas possibilidades de sidebar: menu do Web App e navegação auxiliar no editor Google Sheets. Na etapa 1, a implementação adotou o menu do Web App para o shell, seguindo a direção recomendada. Navegação no editor Sheets continua como extensão possível. Nenhuma aba da planilha real foi reordenada.

## Ponto de retomada

Homologar 0.3.1 numa cópia do Google e registrar o percurso completo, os dois visuais, autorização, arquivos, diário e concorrência reais. O projeto completo tem 24 arquivos; a revisão de ajuda atualiza sete e acrescenta três HTMLs. Publique nova versão da implantação e mantenha um único projeto de escrita. Não há nova migração numa base pronta no esquema 1.

As decisões mais recentes deste repositório prevalecem sobre sugestões antigas. Referências do Licita orientam o negócio, mas suas escolhas de infraestrutura não são automaticamente decisões do Apps Script.

## Revisão 0.2.1 — escolha visual e UX

Caio pediu botão para alternar abas/sidebar e reforçou clareza para usuários leigos. A revisão preserva os mesmos painéis e dados; preferência local, orientações por etapa/situação, campos condicionais que conservam valores, ações específicas e menos identificadores técnicos nas seleções. 60 testes locais aprovados. Não houve teste com usuários ou conferência visual real. Atualização sem novas abas/arquivos: [RELATORIO_UX_0_2_1.md](RELATORIO_UX_0_2_1.md).

## Etapa 3 — autorização e escolhas de 08/10/2026

Caio aprovou a revisão visual e autorizou “Pode ir para a etapa 3 (Financeiro e acabamento)”, exigindo comentários em todos os códigos do GitHub. A versão 0.3.0 concretiza esse pedido.

Saldo é bruto menos créditos/retenções confirmadas, líquidos de estornos; retenção prevista não quita. Estorno integral preserva o original e corrige seu período, sem devolução bancária. Valores/data/vínculos não são editados.

Encerramento confere a demanda dos empenhos confirmados. Ganho ainda sem empenho é aviso explícito para revisão humana, sem criar obrigação fictícia; depois de fechar é necessário reabrir para novos empenhos. Boletos/fornecedores permanecem separados. O painel distingue custo, títulos e caixa informado; dados desconhecidos não são inferidos.

As escolhas aplicadas a P09/P11/P12 e os limites estão em [DECISOES_E_PENDENCIAS.md](DECISOES_E_PENDENCIAS.md). Os três blocos de código estão entregues; a homologação real está pendente.

## Revisão 0.3.1 — Central de Ajuda

Caio pediu ler Sistemas_IPUSP_GoogleScript e implementar seu sistema de ajuda/guia/FAQ. A referência foi relida no commit 5d961f4069e74eec16369860c3da74a79195af93, incluindo documentos universais, componentes compartilhados e exemplo Painel.

Central com conteúdo/estilos/UI separados; 13 seções, guias das sete áreas, problemas e 17 FAQs. Busca local por texto/sinônimos, atalhos e abertura contextual. Diálogo independente para preservar o modal comercial, campos, arquivos e rolagem. Sem RPC/armazenamento para ajuda.

117 testes locais aprovados e verificações estáticas. Navegador padrão/alternativo não executaram os cenários; layout/usuários/Google reais pendentes. [CENTRAL_DE_AJUDA.md](CENTRAL_DE_AJUDA.md), [RELATORIO_AJUDA_0_3_1.md](RELATORIO_AJUDA_0_3_1.md).

