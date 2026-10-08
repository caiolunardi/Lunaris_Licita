# Atualização — etapa 2, app 0.2.1 / esquema 1

**Guia histórico. Para a versão atual 0.3.0 completa, use [INSTALACAO_ETAPA_3.md](INSTALACAO_ETAPA_3.md).**

Código completo em [appsscript](../appsscript). Esta versão acrescenta o fluxo de licitação até NF e integra compras/boletos. Mantém as 18 abas/294 campos e os IDs existentes; não exige recriar a planilha.

## Arquivos a instalar

Instale **todos os 18 arquivos** da pasta appsscript. Substitua os conteúdos existentes e acrescente os nomes novos. Não mantenha cópias antigas das mesmas funções em outros arquivos.

| Tipo | Nomes exatos no editor |
| --- | --- |
| Script (.gs), mantidos/atualizados | Configuracao, Esquema, Utilitarios, Inicializacao, Operacoes, Boletos, Codigo |
| Script (.gs), novos | CatalogoOperacional, FluxoOperacional, ValidacaoFluxo, DocumentosEVinculos |
| HTML, mantidos/atualizados | Index, Script, GradipTema, GradipTemaControle |
| HTML, novos | InterfaceFluxo, Fluxo |
| Manifesto | appsscript.json |

No editor Apps Script, use **+ → Script** para os `.gs` e **+ → HTML** para os `.html`, com os nomes acima. Para o manifesto, abra **Configurações do projeto → Mostrar arquivo de manifesto appsscript.json no editor**. Volte ao editor e substitua o conteúdo do arquivo que apareceu; não crie um HTML ou GS chamado appsscript.json.

`tests`, documentos e package.json não são importados para o Apps Script. Não é necessário instalar npm para operar no Google.

## Atualizar a instalação da etapa 1

1. Preserve uma cópia da planilha e dos arquivos atuais. Faça o primeiro ensaio em uma cópia de testes, mantendo um único projeto responsável por suas gravações.
2. Instale os arquivos completos acima. Em Configuracao, confira `PLANILHA_ID` e `PASTA_BOLETOS_ID`; use IDs de teste na homologação. O repositório contém os IDs reais anteriormente fornecidos.
3. Execute `diagnosticarBase`. Se a etapa 1 já preparou a base, ela continua pronta e os IDs permanecem. Se faltam abas/campos/IDs, execute `prepararBase` até concluir. Não apague ou renomeie as abas para atualizar.
4. Opcionalmente, na aba **Configuracoes**, localize a linha cuja Chave é `PastaDocumentosID` e preencha apenas seu Valor com o ID de uma pasta existente onde a conta pode criar arquivos. Sem valor, os documentos operacionais usam a pasta configurada de boletos. Isso é configuração administrativa, feita fora de pedidos pendentes; o app não cria pastas nem altera compartilhamento.
5. Em **Implantar → Gerenciar implantações**, edite a implantação do Web App e selecione **Nova versão**. Mantenha a execução como usuário que acessa e acesso somente ao implantador, conforme o manifesto. Salve e reabra a URL da implantação. Salvar código no editor, sozinho, não atualiza a versão publicada.
6. Abra **Conferir base** e confirme **App 0.2.1 / Esquema 1**. A navegação deve habilitar Licitações, Empenhos, Compras, Envios, Notas fiscais, Boletos, Órgãos e Fornecedores. Use “Usar abas” ou “Usar menu lateral” para escolher o visual. Recebimento continua para a etapa 3.
7. Execute o roteiro operacional abaixo na cópia. Só depois aplique a atualização ao projeto de trabalho, com cópia recente e sem duas versões gravando na mesma base.

Para instalação do zero e detalhes da migração, use também [INSTALACAO_ETAPA_1.md](INSTALACAO_ETAPA_1.md), substituindo sua lista de arquivos pela lista atual desta página.

## Operar o percurso mínimo

1. **Cadastros:** crie órgão e fornecedor. O endereço do órgão é sugestão para um novo empenho; a ficha preserva o endereço efetivamente conferido.
2. **Licitação:** informe órgão, número, ano, objeto e itens. Preencha produto/especificação ofertados, proposta e resultado. Para Ganho, informe quantidade ganha e preço final. Os custos estimados são opcionais; margem só aparece quando todos os componentes foram informados, inclusive zero quando conhecido.
3. **Empenho:** selecione a licitação e seus itens ganhos. Confira quantidade, descrição, especificação e preço copiados. Salve um rascunho, reabra e anexe o documento; alternativamente, cole seu link. Para Confirmado, informe emissão, arquivo, endereço e data limite de entrega. Se informar valor do documento, ele deve coincidir com os itens.
4. **Compra:** selecione empenho confirmado e fornecedor. Os itens copiam o produto comprometido; informe o custo contratado, frete e condição de pagamento. A comparação mostra o que foi comprometido no empenho. Diferenças de marca/modelo/especificação/unidade precisam de justificativa no item, em Mais detalhes. Confirme quando estiver conferido.
5. **Envio:** selecione os itens de compras confirmadas do empenho. Planejado prepara a remessa; Despachado exige data efetiva e destino. Na entrega, informe data, quantidade aceita/recusada, motivo e ocorrência. Uma recusa não libera automaticamente saldo para uma remessa de troca. Acompanhe essa exceção na ocorrência até definirmos sua modelagem.
6. **NF de venda:** registre número/série, emissão externa, PDF, itens e parcelas. Para Emitida/Apresentada, as parcelas devem somar os itens e possuir vencimento. Retenção é previsão; não registra crédito. A NF pode ser cadastrada antes do envio. Para Apresentada, informe a data de apresentação. As datas limite são revisadas manualmente, sem cálculo fiscal ou de dias úteis.
7. **Boleto:** no cadastro, a compra é opcional e aparece após selecionar o fornecedor. Em um boleto existente, abra a ficha e use Salvar vínculo. A compra precisa estar confirmada e ser do mesmo fornecedor. Se o boleto histórico não tem FornecedorID, escolher a compra identifica explicitamente o cadastro equivalente. Vários boletos podem pertencer à compra, sem duplicar seu custo.

A ficha do empenho mostra quantidades empenhada, comprada, enviada, aceita, recusada e faturada. A ficha da compra mostra seus boletos vinculados; o custo comercial e os valores dos boletos permanecem separados.

## Gravações, correções e arquivos

- Cada ficha salva cabeçalho, itens e parcelas sob o mesmo pedido recuperável. Concluído também significa histórico concluído.
- Ficha antiga ou alterada manualmente é recusada. Feche, atualize e reabra antes de corrigir.
- Uma pendência bloqueia novas gravações até consulta/retomada. Fichas afetadas aparecem em conferência; o progresso consolidado fica suspenso enquanto houver pendência.
- Use **Conferir pedido** para sair do formulário e acessar Consultar/Retomar. Se o arquivo não chegou, use **Reenviar arquivo original**, inclusive XML. Outro arquivo é recusado.
- Anexos são feitos em ficha já salva, sem alterações pendentes. Depois de anexar, reabra a ficha atualizada. O arquivo recuperável leva o identificador da operação no nome; não o renomeie durante uma pendência.
- Documentos principais não são apagados. Cancelamento exige justificativa e ausência de dependências incompatíveis. Envios físicos não voltam a planejado/cancelado. Itens referenciados não são removidos. Parcelas substituídas ficam canceladas com motivo; recebimentos existentes impedem alterações financeiras incompatíveis.
- Use até 40 itens e 24 parcelas por ficha. Um plano que ultrapasse 45.000 caracteres é recusado antes dos efeitos; reduza textos longos ou divida o documento conforme sua origem real. Não invente documentos para contornar esse limite.
- A trava vale para o mesmo projeto Apps Script; não coordena edição manual ou outros projetos. Evite escritas diretas nas tabelas comerciais.

## Homologação desta versão

Na cópia, confira dois itens com resultado parcial, dois empenhos, compras em fornecedores distintos, dois envios parciais com recusa, NF parcial anterior ao envio, duas parcelas e dois boletos da mesma compra. Reabra cada ficha e confira os IDs, valores e histórico. Confira upload PDF/XML, tema, foco/teclado, celular, autorização e permissões.

A entrega foi testada localmente com serviços e DOM simulados. Não foi implantada ou executada na planilha real; a inspeção visual em navegador real ainda está pendente. Consulte [RELATORIO_ETAPA_2.md](RELATORIO_ETAPA_2.md) para as evidências e limites.

## Revisão visual 0.2.1

Escolha “Usar abas” ou “Usar menu lateral”. A preferência fica no navegador; campos e telas usam os mesmos registros nos dois visuais. A revisão orienta o preenchimento por situação e explica os produtos/resultados, remessas e parcelas.

Para quem já instalou 0.2.0, substitua Index.html, Script.html, Fluxo.html e InterfaceFluxo.html; atualize somente APP_VERSAO em Configuracao.gs para 0.2.1, preservando sua configuração. Publique uma nova versão. Não há arquivo/aba/campo novo. Evidências e limites em [RELATORIO_UX_0_2_1.md](RELATORIO_UX_0_2_1.md).
