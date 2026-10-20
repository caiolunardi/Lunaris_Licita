# Guia de auditoria do código — 0.6.0

## Pontos atuais — recorrências 0.7.0

- Recorrencias.gs: calendário civil, IDs por regra/mês, geração máxima de 24 por leitura, guarda global contra pendências, planos recuperáveis e gestão de valor/término. Nenhuma regra soma diretamente no financeiro.
- Esquema/Configuracao/Inicializacao: esquema 4, somente X:Y e ContasRecorrentes, migração bloqueada antes de efeitos se há operação antiga pendente.
- Boletos.gs: arquivo opcional apenas em DIVERSO, criação de regra junto ao primeiro título, metadados mensais em revisão/DTO e comprovante sem original na pasta já configurada. Arquivo/notas do cadastro não se propagam.
- Operacoes.gs: novos despachos de geração e edição. Edição usa plano compacto: diferenças + digest dos campos preservados, permitindo notas de 4.000 caracteres por mês sem extrapolar o limite de célula; lote inteiro reconferido antes de efeitos.
- Financeiro.gs/FinanceiroCliente: compromissos por vencimento/nominal, abertos por período e rótulo explícito de todos os meses preparados. Fluxo comercial/margem não inclui despesas sem vínculo com compra.
- Index/Script/InterfaceRecorrencias/RecorrenciasUI: escolha mensal no cadastro e gestão na mesma tela; rascunho/ajuda, modal com ações fixas e campos do tema GRADIP. Novo valor vale a partir do próximo mês; encerramento conserva mês atual e pagos.
- Notificacoes.gs: sincroniza competências antes do resumo e bloqueia novos tipos pendentes; autorização/horários/destinatários e acionador preservados.

[Contrato, atualização e evidências](CONTAS_RECORRENTES_0_7_0.md). Nenhum acesso real ao Google nesta revisão. Os estados abaixo são históricos.


## Revisão atual — próximos boletos 0.6.1

Notificacoes.gs valida quantidade 1–50, normaliza ausência antiga sem gravar, conserva campo ausente em cliente antigo e ordena antes de recortar somente futuros. Totais são recalculados dos exibidos; vencidos/hoje são completos. Mensagem vazia omite tabelas/zeros. Prévia autenticada aceita quantidade transitória, sem efeito de envio/persistência.

NotificacoesUI/InterfaceNotificacoes oferecem controle separado da frequência e preservam rascunho. Ajuda/versão atualizadas; mesmos escopos, identidade, relógio e diário. 227 testes, incluindo seis novos contratos de seleção/compatibilidade/prévia. [Regra, escrita real e cinco fontes para atualizar](NOTIFICACOES_BOLETOS_0_6_1.md).

## Revisão atual — notificações 0.6.0

[Notificacoes.gs](../appsscript/Notificacoes.gs) centraliza validação, configuração JSON com revisão, instalação/pausa do relógio, resumo por data/ID e diário por destinatário/horário. A entrada de fundo usa usuário efetivo e vínculo explícito; autorizar_ permanece intacto para RPCs. Reserva anterior ao envio e supressão de repetição em resultado incerto; próximos horários são independentes. Quotas/dados em revisão permitem retentativa na janela.

[InterfaceNotificacoes.html](../appsscript/InterfaceNotificacoes.html) e [NotificacoesUI.html](../appsscript/NotificacoesUI.html) cuidam de formulário/rascunho/prévia/histórico com dados escapados. Inicializacao prepara apenas a área técnica. Novos escopos MailApp/ScriptApp no manifesto. Contrato próprio fora de ESQUEMA preserva hashes comerciais. Código/testes comentados e 221 testes/estática. [Contrato, limites, escrita real e instalação](NOTIFICACOES_BOLETOS_0_6_0.md).

## Revisão atual — arrastar/soltar 0.5.3

tratarArrasteComprovante em Script.html delega eventos no corpo do modal, reconhece somente data-drop-comprovante e chama escolherComprovanteBoleto. Impede envio de múltiplos e não faz RPC no drop; o CSS zonaArquivo existente dá realce/foco. Estado/rastreio/upload/pasta/ID permanecem na implementação anterior. Três novos testes DOM e DragEvent/DataTransfer/File reais no Chromium conferem bytes salvos, modos, rascunho e reabertura. [Contrato, atualização e 207 testes](ARRASTAR_COMPROVANTE_0_5_3.md).

## Revisão atual — comprovantes 0.5.2

Boletos.gs resolve arquivo/pasta real, cria nome com BoletoID/pedido e planeja upload por digest. anexarComprovanteBoleto/ANEXAR_COMPROVANTE_BOLETO alteram somente link/metadados; PAGAR_BOLETO com arquivo conclui upload antes da baixa. aplicarPagamento_ recebe bytes opcionais; hash sem arquivo e planos antigos preservados. Reconferência de pais/ID/células após Drive relocaliza por BoletoID, protegendo reordenação e edição manual durante envio. Substituição guarda anterior/histórico; desfazer novo conserva comprovante.

Operacoes.gs despacha/reenvia só tipos/planos com arquivo. Script.html mantém File em memória, guarda data/valor na remontagem, pede descarte e envia um pedido único. Sem bytes em Sheets/localStorage. Testes simulam várias pastas/IDs/pais/chaves/lixeira, interrupções e intervenção externa; 204 testes e quatro roteiros Chromium. [Contrato, seis fontes e evidências](COMPROVANTES_BOLETOS_0_5_2.md).

## Revisão 0.5.1 — observações

Boletos.gs valida texto opcional (4.000 caracteres), inclui notas no DTO/revisão e preserva hash de cliente sem a chave. salvarObservacoesBoleto cria plano com antes/depois, autoria e base dos demais campos; aplicarObservacoesBoleto_ aceita células ainda no antes/depois. Operacoes.gs despacha OBSERVACOES_BOLETO. Código/formato texto protege códigos longos e fórmulas literais. Snapshot opcional de notas protege pagamentos novos e mantém planos antigos recuperáveis.

Script.html envia o texto exato, pesquisa notas e oferece editar/limpar com confirmação de descarte. Index.html tem textarea e ficha com rolagem interna. Sem mudança de esquema, cálculo, autenticação ou manifesto. [Contrato, seis arquivos e evidências atuais](OBSERVACOES_BOLETOS_0_5_1.md): 181 testes e três roteiros Chromium; os 166 da entrega abaixo são a linha de base 0.5.0.

## Pontos adicionais de auditoria — contas gerais

Boletos.gs centraliza catálogo de categorias, classificação, beneficiário e validação dos vínculos. Cadastro/planos/revisão/hash carregam os quatro campos; intenção legada sem chaves novas mantém o hash antigo. Inicializacao.gs acrescenta T:W em lotes, preenche apenas tipo ausente e bloqueia pedidos pendentes de esquema anterior antes dos efeitos.

DocumentosEVinculos.gs recusa DIVERSO em compra. Financeiro.gs separa totais atuais/pagamentos conhecidos por tipo, enquanto o financeiro de processo continua usando apenas vínculos comerciais. Script.html filtra ambos os painéis, informa o recorte e envia somente os campos do tipo ativo; dados de texto são escapados. Index.html mantém Fechar/Salvar acessíveis com rolagem interna.

30 testes novos e roteiro Chromium exercitam cadastro, hash/retomada/upload, pagamento/desfazer, intervenção manual, vínculos, migração, filtros/busca/valores e layout. Autenticação/manifesto/IDs e arquivos da calculadora permanecem idênticos à main 0.4.2 de referência. [Relatório](RELATORIO_BOLETOS_0_5_0.md).

Caio pediu todos os códigos do GitHub comentados. Os fontes de produção e os scripts de teste explicam responsabilidades, regras e efeitos relevantes. Funções nomeadas declaradas nos fontes de produção têm comentário adjacente; a verificação estática exige essa condição. Grupos de dados, controladores e callbacks também têm orientação por blocos.

Comentários facilitam a leitura; a evidência de comportamento está nos testes, na revisão do código e nos registros de Operacoes/Historico. Não substituem homologação.

## Mapa dos fontes

| Arquivo | Responsabilidade / ponto de revisão |
| --- | --- |
| [Configuracao.gs](../appsscript/Configuracao.gs) | IDs, versões, fuso e limites; configuração do ambiente |
| [Esquema.gs](../appsscript/Esquema.gs) | Contrato das 19 tabelas/324 campos, tipos e legado |
| [Utilitarios.gs](../appsscript/Utilitarios.gs) | Autorização, trava, tabelas, datas, serialização e hashes |
| [Inicializacao.gs](../appsscript/Inicializacao.gs) | Diagnóstico, preparação em lotes e preservação da base |
| [Operacoes.gs](../appsscript/Operacoes.gs) | Diário, ID/hash, efeitos, resultados, consulta e retomada |
| [Boletos.gs](../appsscript/Boletos.gs) | Títulos, upload, pagamento efetivo e desfazer |
| [Codigo.gs](../appsscript/Codigo.gs) | Entradas do Web App e inclusão de HTML |
| [CatalogoOperacional.gs](../appsscript/CatalogoOperacional.gs) | Cadastros, carregamento e contexto do fluxo |
| [FluxoOperacional.gs](../appsscript/FluxoOperacional.gs) | Planos de licitação, empenho, compra, envio e NF/parcelas |
| [ValidacaoFluxo.gs](../appsscript/ValidacaoFluxo.gs) | Centavos, quantidades, versões, vínculos e saldos |
| [DocumentosEVinculos.gs](../appsscript/DocumentosEVinculos.gs) | Documentos recuperáveis e vínculo administrativo de boletos |
| [Financeiro.gs](../appsscript/Financeiro.gs) | Créditos, estornos, saldos, painel, diagnóstico e encerramento |
| [PrecificacaoMotor.gs](../appsscript/PrecificacaoMotor.gs) | Fonte única do cálculo: parser decimal, inteiros, bases, centavos, cinco objetivos e verificação da meta |
| [Precificacao.gs](../appsscript/Precificacao.gs) | Autenticação, recálculo, diário, snapshot, busca, consulta e retomada |
| [PrecificacaoMotorCliente.html](../appsscript/PrecificacaoMotorCliente.html) | Motor gerado, sem serviços; não editar independentemente |
| [InterfaceCalculadora.html](../appsscript/InterfaceCalculadora.html) | Campos, resultados e histórico no diálogo |
| [CalculadoraEstilos.html](../appsscript/CalculadoraEstilos.html) | Layout responsivo e tokens existentes |
| [CalculadoraUI.html](../appsscript/CalculadoraUI.html) | Somente X fecha, preservação de foco/rascunho, simulação, pedidos, busca e reutilização |
| [Index.html](../appsscript/Index.html) | Shell, navegação, ícones prontos com licença, brilho/elevação, ajuda e FAQ |
| [Script.html](../appsscript/Script.html) | Estado comum do cliente, boletos, RPC e recuperação |
| [InterfaceFluxo.html](../appsscript/InterfaceFluxo.html) | Estrutura e apresentação das fichas operacionais |
| [Fluxo.html](../appsscript/Fluxo.html) | Formulários operacionais, navegação, anexos e histórico |
| [InterfaceFinanceiro.html](../appsscript/InterfaceFinanceiro.html) | Parcelas, visão geral e formulários financeiros |
| [FinanceiroCliente.html](../appsscript/FinanceiroCliente.html) | Leitura financeira, intenções, crédito/estorno e encerramento |
| [GradipTema.html](../appsscript/GradipTema.html) | Estilos do tema recebido; comentários sem mudar as regras |
| [GradipTemaControle.html](../appsscript/GradipTemaControle.html) | Preferência individual de tema no navegador |
| [LunarisAjuda.html](../appsscript/LunarisAjuda.html) | Conteúdo estático/semântica dos guias e FAQ |
| [LunarisAjudaEstilos.html](../appsscript/LunarisAjudaEstilos.html) | Tokens, diálogo, gatilhos e responsividade |
| [LunarisAjudaUI.html](../appsscript/LunarisAjudaUI.html) | Busca, FAQ, foco, fundo e mapa contextual; sem RPC |
| [appsscript.json](../appsscript/appsscript.json) | Manifesto explicado abaixo, sem comentários inválidos |
| [tests](../tests) | Serviços/DOM simulados, integração, verificador estático e roteiro de navegador |
| [package.json](../package.json) | Comandos e dependência de desenvolvimento, explicados abaixo |

## Contrato das escritas financeiras

1. Conferir identidade, base pronta, trava do projeto e ausência de outra operação pendente.
2. Identificar intenção por ID/hash tipado. Repetição usa o plano persistido; mesmo ID com conteúdo diferente é conflito.
3. Conferir versão/revisão da parcela e dos vínculos no servidor. Valores derivados não vêm do navegador.
4. Validar centavos, data, saldo, estorno/referência e venda aberta; criar plano antes dos efeitos.
5. Guardar hash das fontes comerciais fora das linhas planejadas. Na retomada, mudança externa impede continuação.
6. Conferir também as linhas do plano como antes/depois e a ausência de fórmulas, inclusive antes de upload.
7. Aplicar alterações comparando antes/depois; registrar evento com ID estável e resultado do pedido.

Valores, data civil e vínculos de créditos não são editados. Estorno integral acrescenta um movimento. Comprovante/metadados podem ser atualizados de forma auditada. A versão da parcela acompanha crédito, correção, prova, cobrança e vencimento, invalidando fichas antigas.

Concluída, pendente e desconhecida são situações diferentes. Uma leitura posterior falhar não significa que a gravação falhou. Sheets/Drive não têm transação conjunta: preserve o diário e os arquivos para diagnosticar; não apague registros para liberar a operação.

## JSON e configuração

JSON não admite comentários. Mantê-lo válido exige explicar as propriedades neste documento.

| Propriedade de appsscript.json | Finalidade |
| --- | --- |
| timeZone: America/Sao_Paulo | Fuso do projeto |
| dependencies: objeto vazio | Nenhum serviço avançado declarado |
| exceptionLogging: STACKDRIVER | Configuração de registro de exceções |
| runtimeVersion: V8 | Runtime JavaScript do Apps Script |
| oauthScopes: spreadsheets | Leitura/escrita da base do app |
| oauthScopes: drive | Arquivos e comprovantes |
| oauthScopes: userinfo.email | Identificação do operador |
| webapp.access: MYSELF | Padrão privado da implantação |
| webapp.executeAs: USER_ACCESSING | Execução sob a pessoa que acessa |

| Propriedade de package.json | Finalidade |
| --- | --- |
| name / version | Identificação local; versão 0.5.3 |
| private | Evita publicação acidental como pacote npm |
| description | Escopo financeiro e acabamento |
| scripts.test | 207 testes de lógica/cliente e regressão de sintaxe em serviços simulados |
| scripts.check | Sintaxe, motor em perfil ES2019, inclusões, IDs, comentários, esquema e vínculos de documentos |
| scripts.test:browser | Roteiro opcional no navegador real |
| scripts.test:receipts | Upload/pasta/ID, pagamento/substituição/desfazer e recuperação do comprovante no Chromium |
| scripts.test:expenses | Cadastro/contas gerais, filtros, pagamento, financeiro e layout no Chromium |
| scripts.test:calculator | Roteiro específico do modal e histórico em Chromium |
| scripts.generate:calculator | Gera o HTML a partir da fonte única do motor |
| engines.node: >=20 | Runtime dos comandos de desenvolvimento |
| devDependencies.linkedom: 0.18.12 | Parser DOM apenas dos testes; foco/visibilidade adaptados, sem layout |
| devDependencies.playwright: 1.62.1 | Ferramenta local de navegador; não é dependência do Web App |
| devDependencies.acorn: 8.15.0 | Parser de desenvolvimento; perfil ES2019 dos motores, sem emular execução no Google |

IDs de planilha e pastas permanecem em Configuracao.gs. Não há credencial bancária. A preferência de visual/tema é local; formulários financeiros e arquivos não são guardados em localStorage.

Os 13 ícones Lucide Static 1.55.0 da revisão visual são cópias dos gráficos do catálogo dentro de Index.html, com atributos de acessibilidade. Não há dependência npm de ícones no app nem carregamento externo. Os avisos de licença estão no próprio HTML. [Revisão visual](REFINO_NAVEGACAO_0_4_2.md).

## Verificação reprodutível

Na raiz, com Node compatível:

    npm install
    npm test
    npm run check

O navegador é opcional ao teste local e exige seu executável:

    npx playwright install chromium
    npm run test:browser
    npm run test:calculator
    npm run test:expenses
    npm run test:receipts

Na revisão 0.5.1 passaram 181 testes locais, verificação estática e três roteiros Chromium. O binário pode ser indicado por LUNARIS_CHROMIUM_EXECUTABLE; resultados e limites constam de [Observações 0.5.1](OBSERVACOES_BOLETOS_0_5_1.md). Serviços simulados não comprovam permissões, quotas, rede ou execução no Google. O [guia atual](INSTALACAO_BOLETOS_0_5_0.md) inclui ensaio em cópia e migração 1/2 → 3.

## Auditoria da central

Ajuda tem diálogo independente do controlador comercial. Guarda/restaura inert, aria-hidden, overflow e foco; consome ESC/Tab em captura. Não altera campos, arquivos, revisão ou pedido. Busca usa texto + sinônimos + título; resultados FAQ ficam legíveis e sua limpeza restaura os estados anteriores.

Na revisão de ajuda 0.3.1, os .gs permaneceram idênticos à base 0.3.0, exceto APP_VERSAO. A revisão 0.4.0 acrescenta a precificação, migração e despacho de operações descritos no mapa acima; tema/manifesto permanecem preservados. [CENTRAL_DE_AJUDA.md](CENTRAL_DE_AJUDA.md).

## Auditoria da calculadora

O parser cria centavos/milésimos/taxas inteiras; BigInt existe apenas na aritmética intermediária. Razões são arredondadas uma vez na base total. Os centavos das incidências são distribuídos pelas maiores frações e conciliam com o total. O preço mínimo e as metas são verificados com receita e impostos efetivamente arredondados; o lucro médio unitário apresentado não substitui essa verificação.

`salvarCotacaoPreco` ignora resultados recebidos e recalcula; o hash contempla entradas normalizadas e metadados. `aplicarCotacaoPreco_` confere uma linha já existente na retomada, preservando qualquer edição externa divergente. A listagem/consulta só exibem operação concluída. JSONs guardam versão, entradas e resultado; consultas históricas não recalculam. Reutilização preenche o simulador e cria uma nova cotação com origem.

O modal tem controlador próprio e não substitui a ficha operacional. Não existe listener de fechamento no fundo e Escape é consumido. Salvar não fecha. Busca/consulta usam gerações de resposta para evitar sobrescrita por requisições antigas. O navegador guarda apenas o ID do pedido pelo mecanismo comum, sem persistir dados comerciais locais. [Contrato](CALCULADORA_DE_PRECOS.md).

