# Histórico

## 0.7.0 — Contas mensais recorrentes

- Outra conta aceita arquivo opcional e repetição mensal, primeiro vencimento, dia fixo e último mês opcional.
- Um título por regra/competência, IDs determinísticos, diário/retomada e janela móvel; dias 29–31 usam fim do mês sem deriva.
- Alterar valor a partir do próximo mês e encerrar com último mês inclusivo; pagos preservados, futuros cancelados com motivo/histórico.
- Notas e arquivo originais pertencem só ao primeiro mês. Comprovantes funcionam individualmente mesmo sem boleto original.
- Total inferior, compromissos por vencimento no período e e-mails usam os mesmos títulos, sem somar a regra novamente.
- Esquema 4: Boletos X:Y + ContasRecorrentes/12 campos; 20 tabelas centrais/338 campos, além do diário de e-mail. Preparação 1/2/3 → 4 preservadora.
- [Contrato, fontes, validações e instalação](docs/CONTAS_RECORRENTES_0_7_0.md). Nenhuma implantação Google/escrita real nesta revisão.


## 0.6.1 — Próximos boletos por quantidade

- Substitui próximos cinco dias pelos N futuros mais próximos, sem limite de data, com quantidade 1–50/padrão cinco.
- Vencidos/hoje completos; ordem por vencimento, prazo em dias, recorte explícito e totais apenas dos exibidos.
- Prévia usa número ainda não salvo; base sem abertos recebe texto curto, mantendo todos os horários.
- Compatibilidade do JSON 0.6.0 e cliente anterior, sem nova aba/coluna/permissão/acionador; configuração real conserva todas as chaves e ganha quantidadeProximos=5.
- Fontes comentados; 227 testes e estática. [Guia atual e cinco fontes para atualizar](docs/NOTIFICACOES_BOLETOS_0_6_1.md).

## 0.6.0 — Resumos de boletos por e-mail

- Configuração de dias da semana, quantidade/horários e destinatários; ativar/pausar e prévia sem enviar.
- Uma mensagem individual com vencidos, hoje e D+1..D+5 repetida em todos os horários; dados relidos e pagamentos respeitados.
- Acionador único de cinco minutos, vínculo de identidade/projeto/base e diário por data/horário/destinatário.
- Tratamento de cota, dados pendentes e resultado incerto; supressão de duplicação acidental sem suprimir outro horário.
- Configuração pausada e aba NotificacoesEnvios criadas/conferidas na base real, sem alterar esquema 3 nem boletos/pagamentos.
- Três fontes novos, cinco atualizados, novas permissões MailApp/ScriptApp; fontes comentados e documentação completa.
- 221 testes locais/estática; detalhes e evidências de interface no [guia atual](docs/NOTIFICACOES_BOLETOS_0_6_0.md). Instalação/consentimento/ativação Google pendentes.

## 0.5.3 — Arrastar e soltar comprovante no modal

- Área tracejada com realce nos detalhes e na confirmação do pagamento; botão/teclado continuam disponíveis.
- Drop usa a validação do seletor; um arquivo PDF/imagem até 10 MB, sem upload automático.
- Rejeita múltiplos/tipo/tamanho/vazio; mantém rascunho/ajuda/descarte e proteção contra abrir arquivo fora da área.
- 207 testes, verificação estática e roteiros Chromium de comprovantes/sete áreas; bytes e vínculo/pasta preservados.
- Três fontes atualizados; backend/Index/manifesto/esquema/cálculo preservados. [Atualização e evidências](docs/ARRASTAR_COMPROVANTE_0_5_3.md).

## 0.5.2 — Upload de comprovantes vinculados ao boleto

- PDF/imagem até 10 MB nos detalhes e na confirmação do pagamento; link em ComprovantePagamentoURL (L), campo existente.
- Arquivo na mesma pasta real do boleto, com BoletoID e pedido no nome; original e comprovante separados.
- Anexo isolado para aberto/pago e dois tipos; não quita o título. Pagamento com anexo é um pedido recuperável único.
- Preserva comprovante em quitação sem anexo e desfazer; substituição explícita conserva arquivo anterior e histórico.
- Trava/revisão/hash/diário/reenvio; confere pais/bytes/identidade e relocaliza por ID após upload para proteger reordenação/intervenção.
- 204 testes, verificação estática e quatro roteiros Chromium; ajuda e guia atualizados; sem mudança de esquema/manifesto/autenticação/cálculo.
- App 0.5.2 / esquema 3 / 19 abas/324 campos / 30 fontes. [Instalação e evidências](docs/COMPROVANTES_BOLETOS_0_5_2.md); implantação Google pendente.

## 0.5.1 — Observações por boleto

- Campo opcional multilinha de até 4.000 caracteres no cadastro dos dois tipos; código de barras, linha digitável e lembretes como texto.
- Consulta/edição posterior em A pagar/Pagos, incluindo registros antigos/pagos; busca também pelas notas.
- Zeros/espaços/quebras preservados, texto literal na planilha e HTML escapado; ajuda/rascunho/descarte consciente.
- Edição por ID/versão/revisão, diário/histórico antes/depois e retomada; não modifica valores/documentos/pagamentos.
- Reaproveita Observacoes na coluna J; esquema 3, 19 abas/324 campos, cálculo 1 e 30 fontes mantidos.
- 181 testes locais, verificação estática e três roteiros Chromium aprovados; implantação Google pendente.
- [Contrato, validação e seis arquivos para atualizar](docs/OBSERVACOES_BOLETOS_0_5_1.md).

## 0.5.0 — Boletos de fornecedores e outras contas

- Tipo Fornecedor/Outra conta no mesmo cadastro; beneficiário, nove categorias e descrição opcional.
- A pagar/Pagos unificados por padrão, filtros de tipo/categoria e busca compartilhada; contadores/total mensal acompanham o recorte com aviso e Mostrar todos.
- Visão geral soma todos e separa fornecedores/outras contas; despesas gerais não alteram custos/margens/encerramento de processos.
- Outra conta não cria fornecedor nem admite compra; arquivo obrigatório, pagamento integral efetivo, desfazer e diário/retomada preservados.
- Esquema 3: quatro campos aditivos T:W em Boletos, 19 abas/324 campos. Migração 1/2 → 3 preserva A:S/IDs/pagamentos e bloqueia pedidos pendentes antes dos efeitos.
- Formulário conserva campos/arquivo ao trocar tipo/abrir ajuda; Fechar/Salvar ficam acessíveis com rolagem interna.
- Ajuda atualizada: 14 seções/19 FAQs; código/testes comentados e guia de instalação/manual/relatório atuais.
- 166 testes locais, verificação estática e três roteiros Chromium aprovados; desktop/celular/temas conferidos com serviços sintéticos.
- 30 fontes Apps Script; autenticação/manifesto/IDs/tema/calculadora e cálculo 1 preservados. Nenhuma escrita ou implantação Google nesta revisão.

## 0.4.2 — Ícones e elevação na navegação

- 13 ícones prontos Lucide Static 1.55.0 no menu lateral, abas e opções de apoio, incorporados no HTML com suas licenças.
- Detalhes em azul, seleção marcada, elevação de 3 px, brilho e sombra com mouse; foco por teclado destacado.
- Layout acomodado aos rótulos e à rolagem das abas; movimento reduzido/toque tratados pelo CSS.
- 136 testes existentes, verificação estática e roteiro Chromium aprovados; inspeção visual nos temas e celular.
- Atualização: Index.html e APP_VERSAO; esquema 2, cálculo 1 e 30 arquivos do Apps Script mantidos.

## 0.4.1 — Correção de sintaxe do motor no Apps Script

- Imagem enviada por Caio revelou ParseError na linha 24 de PrecificacaoMotor.gs, com literal `10n`.
- As 28 ocorrências de literais BigInt foram substituídas por chamadas BigInt(valor); motor cliente regenerado.
- Teste de regressão falhou no código anterior e passou no corrigido; Acorn valida sintaxe ES2019 em ambos os motores.
- 136 testes locais aprovados; contrato de cálculo 1 e esquema 2 preservados.
- Roteiro da calculadora em Chromium aprovado novamente, com serviços sintéticos, temas e celular.
- Guia de correção/atualização publicado; execução e nova implantação no Google ainda pendentes.

## 0.4.0 — Calculadora e histórico de cotações

- Contrato documentado/publicado antes da implementação; análise de referência no Licita e na planilha antiga.
- Ícone no cabeçalho, diálogo independente fechado somente pelo X, rascunho/foco preservados e guia na ajuda.
- Cinco objetivos, custos por unidade/total, taxas de compra/venda separadas e resultado unitário/total.
- Motor com inteiros/razões, centavos conciliados e meta conferida pela oferta efetiva; HTML gerado da mesma fonte.
- Salvar recalcula no servidor e usa trava, diário/hash e retomada sem duplicação. Busca/paginação, snapshot histórico e reutilização com origem.
- Esquema 2: 19 abas/320 campos. CotacoesPrecos criada/conferida na base real, preservando as 18 abas anteriores; configuração continua em 1 até preparar o app novo.
- 135 testes locais aprovados, incluindo 18 novos testes e 160 cenários matemáticos; evidências Chromium registradas no relatório.
- 30 arquivos Apps Script, contrato/modelo/manual/contexto/auditoria/atualização documentados. Implantação no Google ainda não executada.

## 0.3.1 — Central de Ajuda GRADIP no Lunaris

- Referência IPUSP relida em commit fixo; mecanismo adaptado à operação comercial.
- Três novos HTMLs: conteúdo, estilos e comportamento da central.
- Home/atalhos, 13 seções, guias das sete áreas, problemas e 17 FAQs.
- Busca local por acentos/sinônimos/texto, resultados contados, FAQ/ARIA e abertura contextual.
- Diálogo independente preserva ficha, rascunho, arquivo, foco e rolagem; sem RPC ou storage da ajuda.
- Fontes comentados, 275 funções nomeadas de produção verificadas; 24 arquivos completos.
- 117 testes locais e conferência estática aprovados. Layout/Google/usuários reais pendentes.
- Backend preservado, exceto constante de versão; temas/manifesto/esquema inalterados.
- Atualização, arquitetura/fontes e relatório documentados; sem implantação ou escrita real.

## 0.3.0 — financeiro, acabamento e comentários de auditoria

Autorizada por Caio em 08/10/2026, com exigência de comentários em todos os códigos.

- Área 7 habilitada: créditos parciais, retenção confirmada, estorno integral e comprovantes.
- Ajuste justificado de vencimento, cobrança interna e saldos por parcela/NF/empenho/processo.
- Visão geral, alertas locais, encerramento/reabertura e fornecedores separados da venda.
- Fechamento pela demanda empenhada; ganho sem empenho é aviso para revisão humana.
- Revisões, fontes protegidas na retomada, diário/histórico e totais suspensos em pendências.
- Guias/FAQ, manual de operação e mapa dos fontes comentados; JSON explicado sem comentários inválidos.
- 21 arquivos do app, três novos; esquema 1 de 18 abas/294 campos preservado.
- 98 testes locais e verificação estática aprovados. Browser não executado (binário ausente; instalação falhou); homologação Google/usuários pendente.
- Código/documentação publicados para atualização; sem implantação, escrita real ou acionadores.

## 0.2.1 — escolha de navegação e clareza das fichas

- Botão para escolher abas/menu lateral e preferência salva no navegador.
- Troca visual sem recarregar tela, perder rascunho ou gravar na planilha; foco de abas por teclado.
- Orientações por área/situação, campos obrigatórios indicados, resultados e entregas explicados, ações específicas.
- Campos de ganho/entrega condicionais que preservam valores existentes; menos identificadores nas opções.
- Esquema/regras comerciais/temas mantidos; atualização sem arquivos novos no Apps Script.
- 60 testes locais aprovados. Teste de usabilidade, inspeção visual e Google reais pendentes.

## 0.2.0 — implementação da etapa 2

Autorizada por Caio após conferir a etapa 1.

- Cadastros de órgãos/fornecedores e fluxo licitação → empenho → compra → envio → NF.
- Itens ganhos, produtos comprometidos, custos informados, remessas/faturamento parciais, aceite/recusa e parcelas.
- Boletos novos/existentes vinculáveis à compra, sem alterar pagamento/nominal nem duplicar custo.
- Fichas, busca/filtros, sidebar habilitada, histórico e anexos PDF/imagem/XML recuperáveis.
- Plano de agregado, versões/revisões e recuperação de falhas; cancelamentos e alterações protegidos.
- Esquema 1 mantido: 18 abas/294 campos; temas originais preservados.
- 50 testes locais aprovados e conferência estática; Google/browser real ainda pendentes. Sem escrita na base real ou implantação.
- Atualização, escopo, relatório e continuidade documentados.

## 0.1.0 — implementação da etapa 1

Autorizada por Caio após a documentação inicial.

- Código completo em appsscript: esquema 1, 18 abas/294 campos, preparação em lotes, ordem e preservação do legado.
- IDs de boletos/fornecedores, versões, diário de operações, histórico e retomada sem duplicação.
- Cadastro/upload, pagamento integral com data/valor efetivos, comprovante opcional e desfazer por ID.
- Sidebar do Web App, diagnóstico, ajuda e tema original preservado.
- Manifesto privado sob credenciais do operador; instalação/transição documentadas.
- 33 testes locais aprovados e conferência estática dos arquivos. Browser/Google reais pendentes; base real não modificada.


## 2026-10-07 — Ordem do processo e navegação lateral

- Registrado o pedido de ordenar as abas conforme o processo licitatório.
- Reorganizados inventário e dicionário: sete etapas, cadastros e suporte técnico.
- Acrescentada a ordenação à preparação automática prevista, sem alterar colunas ou dados legados.
- Documentadas sidebar do Web App e sidebar auxiliar do editor Sheets, com fontes oficiais e pendência de localização.
- Atualizados contexto e decisões para continuidade. Somente documentação; sem código, sidebar implementada ou reordenação da planilha.

## 2026-10-07 — Revisão documental complementar

- Conferidos os 13 documentos já publicados no commit `13c8f38`, preservando o planejamento inicial.
- Acrescentada matriz de cobertura do pedido para facilitar revisão e continuidade.
- Registradas referências diretas do GradIP com commit fixo.
- Esclarecidos data efetiva, valor pago e comprovante na proposta de integração dos boletos.
- Retirada a preferência individual de tema das configurações de Sheets, conforme o contrato GRADIP.
- Explicitada a pendência de origem por pedido direto/marketplace, sem aprovar mudança do modelo.
- Mantido o requisito de criação automática de toda a estrutura aprovada e preservação dos dados existentes.
- Conferidos vínculos internos e consistência documental. Não foram realizados testes do aplicativo.

**Entrega:** somente documentação. Nenhum código, implantação ou alteração operacional na planilha.

## 2026-10-07 — Planejamento inicial

- Registrados objetivo, limites da rodada e ponto de retomada.
- Consultadas fontes operacionais do Licita e pacote existente de Gestão de Boletos.
- Conferidos metadados e cabeçalhos da planilha informada.
- Documentadas as sete etapas, o modelo proposto de 18 abas e a inicialização automática.
- Definidos critérios de preservação dos boletos, interface, ajuda, validação e implantação futura.
- Separados requisitos confirmados, propostas e pendências para discussão.

**Entrega:** somente documentação. Nenhuma alteração operacional na planilha ou no Apps Script.

