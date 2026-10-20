# Inicialização automática e migração

## Migração atual — esquema 1/2/3 → 4, app 0.7.0

O código novo acrescenta somente RecorrenciaID/Competencia em Boletos X:Y e ContasRecorrentes/12 campos. As 19 tabelas anteriores conservam nomes, IDs e contratos anteriores; a ordem relativa delas é mantida. São 20 tabelas/338 campos centrais + NotificacoesEnvios/12 campos = 21 abas padrão. A:W e todos os pagamentos permanecem intactos na migração 3 → 4.

Preparação automática por obterDados ou Conferir base: inspeciona conflitos/coluna ocupada, recusa migrar com qualquer pedido antigo pendente antes dos efeitos, cria cabeçalhos e a tabela, confere legado/formatos/ordem e só então grava esquema 4. Repetir é seguro. Não editar VersaoEsquema manualmente. Não há conversão automática de contas avulsas em recorrências.

Concluir pendências na versão anterior e instalar todos os fontes juntos; nenhuma versão antiga deve escrever depois da migração. O relógio executa o código salvo, mesmo sem nova implantação. Horários/destinatários/diário preservados; nenhuma nova permissão ou relógio. A base real não foi alterada nesta revisão. [Instalação e testes](CONTAS_RECORRENTES_0_7_0.md). Demais seções são histórico.


## Extensão atual — quantidade de próximos boletos 0.6.1

Somente quantidadeProximos é acrescentado ao JSON de NotificacoesBoletos, com padrão cinco. Ausência em configuração 0.6.0 é aceita na leitura, sem gravação implícita/reinício da vigência; será persistida no próximo salvamento pelo app. Não há nova aba, coluna, permissão ou versão de esquema. Agendamento e chaves anteriores preservados. [Contrato e instalação](NOTIFICACOES_BOLETOS_0_6_1.md).

## Extensão técnica atual — notificações 0.6.0

A preparação e a abertura de Notificações acrescentam a chave JSON NotificacoesBoletos (pausada, sem destinatários) e a aba auxiliar NotificacoesEnvios. Não instalam acionador nem enviam e-mail; reconhecem a extensão já criada e preservam conteúdo/configuração existentes. Cabeçalho homônimo incompatível é erro.

ESQUEMA/VersaoEsquema continuam em 3; o diário de mensagens não integra fontes/hashes comerciais. Base padrão: 19 tabelas centrais/324 campos + 1 diário auxiliar/12 campos. A base real foi conferida já migrada em 15/10/2026 e recebeu somente a nova chave/aba. [Estrutura, escrita real e atualização](NOTIFICACOES_BOLETOS_0_6_0.md).

## Migração atual — 1/2 → 3, app 0.5.0

A preparação aceita base sem versão, esquema 1, esquema 2 ou o próprio 3; versões futuras/desconhecidas são recusadas. Conserve a versão registrada pela finalização automática, sem editar para contornar diagnóstico.

Antes dos efeitos estruturais, uma base de esquema 1/2 com pedido pendente em Operacoes é bloqueada: conclua a recuperação usando a versão anterior. A inspeção de cabeçalhos/conteúdo ocupado e classificação inválida também precede a alteração. A preparação interrompida conserva checkpoint e retoma lotes; a versão final só muda após a conferência completa.

Em Boletos acrescenta TipoBoleto, CategoriaDespesa, Beneficiario e DescricaoBoleto em T:W, preservando A:S. Nos registros antigos, preenche apenas TipoBoleto ausente como FORNECEDOR; não infere categoria/beneficiário, não fabrica data/valor pago e não vincula DIVERSO a fornecedor. CotacoesPrecos é reconhecida ou criada para base em esquema 1. Destino: 19 abas/324 campos, nenhuma tabela adicional sobre esquema 2.

Testes físicos em base sintética confirmam preservação, conflitos sem sobrescrita, pendência antes dos cabeçalhos e retomada. A migração real desta revisão não foi executada. [Guia](INSTALACAO_BOLETOS_0_5_0.md) e [evidências](RELATORIO_BOLETOS_0_5_0.md). A atualização 0.4.0 abaixo é histórica.

## Requisito confirmado

O script entregue deve usar a planilha `1S4cBLHNpPPLmTJqZ0pBLvTIfBQeIjKwY-5p8i58-Gwk` e, na primeira execução autorizada, criar todas as abas e campos necessários às sete etapas.

A configuração de IDs e a autorização inicial do Google são descritas em [INSTALACAO_ETAPA_1.md](INSTALACAO_ETAPA_1.md). Em 10/10/2026 a base real já tinha o esquema 1 concluído e recebeu CotacoesPrecos. O app 0.5.0 prepara o esquema 3 conforme [o guia atual](INSTALACAO_BOLETOS_0_5_0.md); a estrutura inicial abaixo conserva o registro do primeiro planejamento.

## Estrutura inicial observada

### Atualização aditiva 0.4.0

O esquema 2 acrescenta somente CotacoesPrecos, após Operacoes; as 18 tabelas anteriores mantêm campos e identidade. `versaoPreparavel_` aceita instalação sem versão, a versão atual ou a migração conhecida 1 → 2. Uma versão posterior/desconhecida é recusada. A inspeção de títulos/conteúdo acontece antes dos efeitos; aba homônima incompatível não é sobrescrita.

A preparação reconhece a aba já criada, completa apenas o necessário, mantém IDs/linhas antigas e configura formatos. `MigracaoAtual` acompanha a versão de destino e `VersaoEsquema` só é 2 quando a conferência final termina. Os testes incluem migração de base pronta em 1, repetição com cotação existente e conflito antes de escrita. Não marque a versão manualmente para liberar o app.

- Boletos: A:F já ocupadas por Fornecedor, Valor, Vencimento, Pago, Arquivo e Pago em.
- Fornecedores: A1 = FORNECEDORES; nomes na coluna A segundo o contrato do app.
- Localidade pt_BR e fuso America/Sao_Paulo.
- As demais 16 abas propostas ainda não existem.
- Apenas cabeçalhos e metadados foram lidos; a validação de todas as linhas pertence à implementação.

## Comportamento proposto

A entrada normal do app deverá garantir a preparação antes de liberar gravações. A autorização não será tratada como sucesso da migração.

A preparação só pode ser iniciada por uma entrada autorizada conforme o mecanismo de acesso a decidir em P10. A visita de pessoa sem acesso não pode criar abas ou migrar registros. A verificação periódica de uma estrutura já preparada deve ser leve; não repetir o percurso completo de migração a cada consulta.

1. Abrir a planilha pelo ID explícito.
2. Adquirir a trava compartilhada do projeto para inspeção e mudança de estrutura.
3. Identificar abas e cabeçalhos por nome e esquema; não usar a posição da aba como identidade.
4. Ler o registro de versão e progresso, quando existir.
5. Inspecionar colunas novas e identificar conflitos antes de escrever.
6. Criar as abas ausentes, com todos os cabeçalhos previstos no modelo aprovado.
7. Preservar A:F de Boletos e A de Fornecedores; acrescentar somente campos novos em posições verificadas.
8. Gerar IDs apenas nos registros reais que ainda não tenham ID.
9. Registrar mapeamentos inequívocos de fornecedor; deixar ambiguidades para revisão.
10. Aplicar tipos, formatos e validações somente às faixas controladas pelo novo esquema.
11. Conferir o resultado por leitura: abas, cabeçalhos, IDs, unicidade e preservação dos campos antigos.
12. Marcar a versão como concluída apenas após a conferência.
13. Liberar a trava e apresentar um resumo do que foi criado, preservado ou ficou pendente.

Chamadas posteriores verificam a versão e completam apenas preparação pendente. Não duplicam abas, IDs ou cadastros.

## Ordem física das abas

Depois de conferir a estrutura, a preparação organizará as 18 abas do aplicativo na ordem documentada em [MODELO_DE_DADOS.md](MODELO_DE_DADOS.md), acompanhando as sete etapas. Cadastros e suporte técnico ficam ao final do grupo proposto. Abas desconhecidas não serão excluídas e preservarão sua ordem relativa.

Essa organização não altera o nome da aba nem as colunas/linhas dos registros. Leituras e vínculos usam nomes/esquema e IDs, nunca primeira/segunda aba. A reordenação também deve poder ser retomada sem duplicar ou recriar tabelas.

## Não perder conteúdo existente

- Nenhum dado legado será apagado, reordenado ou substituído durante a preparação.
- Nunca inserir colunas antes das seis colunas atuais de Boletos.
- Não substituir FORNECEDORES por outro título só para padronizar a capitalização.
- Se uma coluna nova esperada já tiver outro conteúdo, interromper a parte afetada e informar o conflito.
- Se houver uma aba de mesmo nome com estrutura incompatível, não sobrescrevê-la.
- Datas de criação antigas, relação com compras, CNPJ, licitação e data de pagamento desconhecida não serão inventadas.
- Valor, vencimento, Pago, Pago em e URLs antigos devem permanecer iguais.
- Registros antigos pagos sem data de pagamento continuam sem data e recebem indicação de informação histórica ausente.
- Linhas vazias não recebem IDs; nomes duplicados não são fundidos automaticamente.

## Identidade e vínculos

Cada boleto e cada fornecedor real recebe um identificador estável, gerado uma vez. Não usar número da linha, nome normalizado ou combinação fornecedor/valor/vencimento como chave definitiva.

A migração tenta relacionar o nome do boleto ao fornecedor somente quando a correspondência é única. Dois fornecedores com nomes equivalentes exigem revisão. Boletos iguais em fornecedor, valor e vencimento podem ser legítimos e recebem IDs distintos.

O vínculo com compra não é deduzido de nomes, datas ou valores parecidos. O operador seleciona a compra, ou o boleto permanece sem vínculo.

## Versão e retomada

Configurações propostas: VersaoEsquema, EstadoInicializacao, MigracaoAtual, UltimaEtapaConcluida, InicializacaoIniciadaEm, InicializacaoConcluidaEm e UltimoErroInicializacao.

Estado: não iniciado, em andamento, concluído ou precisa de revisão.

Cada etapa deve poder ser repetida com o mesmo efeito. A versão final não pode ser gravada antes de IDs e cabeçalhos estarem completos. Uma interrupção depois de criar três abas deve permitir criar as restantes sem recriar as primeiras.

Em falha de resposta, o app informa que a preparação pode ter avançado e confere o registro antes de repetir. Não declarar que “nada foi criado”.

## Concorrência e limite de execução

A proposta é um único projeto Apps Script controlando todas as escritas. A trava do projeto não coordena automaticamente outro projeto independente que também escreva na mesma planilha.

O app antigo deve sair da operação de escrita no momento de transição. Editar diretamente as colunas controladas pela aplicação durante migração ou gravação não faz parte do percurso operacional proposto.

Se o volume existente exigir mais de uma execução, usar lotes e checkpoint persistente. Até a conclusão, liberar somente diagnóstico/leitura compatível; não liberar gravações do novo app com IDs incompletos.

## Configuração e arquivos no Drive

- Preservar a pasta de boletos já configurada.
- Definir a pasta-base dos demais documentos na discussão.
- Preparar subpastas novas apenas quando houver pasta-base válida e acesso conferido.
- Na ausência de acesso ao Drive, apresentar pendência de configuração sem criar arquivos em local arbitrário.
- A preparação de abas e a de pastas têm progresso distinto; falha no Drive não significa que a estrutura da planilha foi desfeita.

## Resumo esperado na tela

Exibir versão do esquema, abas criadas, campos acrescentados, registros identificados e pendências de revisão. Oferecer “Verificar preparação” ou “Retomar preparação” conforme o estado, sem botões que limpem a base.

## Critérios de aceite

A primeira execução sobre uma cópia representativa cria a estrutura completa. A segunda mantém dados e IDs. A migração interrompida retoma. Abas desconhecidas e conflitos são preservados. O acesso insuficiente falha com diagnóstico claro. O módulo de boletos continua lendo seus dados antigos depois da preparação.

## Implementação do esquema 1

Disponível em Inicializacao.gs. Preflight inspeciona o conjunto antes de alterar a estrutura. Cada chamada identifica até 200 registros pendentes; os próprios IDs e Configuracoes permitem retomar. A migração escreve apenas extensões, confere uma assinatura dos dados históricos e só anuncia conclusão depois da conferência, ordem e formatos. Preparação interrompida pode já ter criado campos; consulte e complete a preparação.

O acesso privado e sob as credenciais do operador está implementado. A entrada de dados do Web App prepara automaticamente se não houver versão concluída, mantendo o formulário bloqueado. Leitura normal confere cabeçalhos, versão e IDs necessários; não refaz a migração inteira. Diagnóstico completo é uma ação própria.

Configurações desconhecidas e abas adicionais são preservadas. O fuso/localidade não são alterados. O esquema 1 verifica a ordem dos campos e não admite colunas reordenadas manualmente. A pasta dos outros documentos permanece vazia; não se criam subpastas nessa etapa. Limites e resultados executados estão no [relatório](RELATORIO_ETAPA_1.md).

## Atualização 0.3.0

As descrições da base observada acima são históricas. Esquema 1 e preparação continuam, sem novos campos nesta versão; uma base pronta não precisa de nova migração. Para instalar os 21 arquivos atuais, use [INSTALACAO_ETAPA_3.md](INSTALACAO_ETAPA_3.md). A planilha real não foi novamente inspecionada nem alterada nesta entrega.

