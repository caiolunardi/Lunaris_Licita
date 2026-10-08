# Guia de auditoria do código — 0.3.0

Caio pediu todos os códigos do GitHub comentados. Os fontes de produção e os scripts de teste agora explicam responsabilidades, regras e efeitos relevantes. As 259 funções nomeadas declaradas nos fontes de produção têm comentário adjacente; a verificação estática exige essa condição. Grupos de dados, controladores e callbacks também têm orientação por blocos.

Comentários facilitam a leitura; a evidência de comportamento está nos testes, na revisão do código e nos registros de Operacoes/Historico. Não substituem homologação.

## Mapa dos fontes

| Arquivo | Responsabilidade / ponto de revisão |
| --- | --- |
| [Configuracao.gs](../appsscript/Configuracao.gs) | IDs, versões, fuso e limites; configuração do ambiente |
| [Esquema.gs](../appsscript/Esquema.gs) | Contrato das 18 tabelas/294 campos, tipos e legado |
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
| [Index.html](../appsscript/Index.html) | Shell, navegação, ajuda e FAQ |
| [Script.html](../appsscript/Script.html) | Estado comum do cliente, boletos, RPC e recuperação |
| [InterfaceFluxo.html](../appsscript/InterfaceFluxo.html) | Estrutura e apresentação das fichas operacionais |
| [Fluxo.html](../appsscript/Fluxo.html) | Formulários operacionais, navegação, anexos e histórico |
| [InterfaceFinanceiro.html](../appsscript/InterfaceFinanceiro.html) | Parcelas, visão geral e formulários financeiros |
| [FinanceiroCliente.html](../appsscript/FinanceiroCliente.html) | Leitura financeira, intenções, crédito/estorno e encerramento |
| [GradipTema.html](../appsscript/GradipTema.html) | Estilos do tema recebido; comentários sem mudar as regras |
| [GradipTemaControle.html](../appsscript/GradipTemaControle.html) | Preferência individual de tema no navegador |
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
| name / version | Identificação local; versão 0.3.0 |
| private | Evita publicação acidental como pacote npm |
| description | Escopo financeiro e acabamento |
| scripts.test | 98 testes de lógica/cliente em serviços simulados |
| scripts.check | Sintaxe, inclusões, IDs, comentários, esquema e vínculos de documentos |
| scripts.test:browser | Roteiro opcional no navegador real |
| engines.node: >=20 | Runtime dos comandos de desenvolvimento |
| devDependencies.playwright: 1.62.1 | Ferramenta local de navegador; não é dependência do Web App |

IDs de planilha e pastas permanecem em Configuracao.gs. Não há credencial bancária. A preferência de visual/tema é local; formulários financeiros e arquivos não são guardados em localStorage.

## Verificação reprodutível

Na raiz, com Node compatível:

    npm install
    npm test
    npm run check

O navegador é opcional ao teste local e exige seu executável:

    npx playwright install chromium
    npm run test:browser

Nesta entrega passaram 98 testes locais e as verificações estáticas. O navegador não executou os cenários por ausência do binário; sua instalação tentou baixar um arquivo inválido. Os simuladores não comprovam permissões, quotas, rede, layout, acessibilidade ou usabilidade reais. Veja [RELATORIO_ETAPA_3.md](RELATORIO_ETAPA_3.md) e o roteiro de cópia em [INSTALACAO_ETAPA_3.md](INSTALACAO_ETAPA_3.md).
