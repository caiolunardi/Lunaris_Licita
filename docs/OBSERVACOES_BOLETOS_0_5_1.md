# Observações por boleto — versão 0.5.1

Pedido de Caio: um campo por boleto para anotações diversas, inclusive código de barras. Revisão de 13/10/2026 sobre main c1cfe17d72dc1dbf48fc906f20385b3262508c0e (0.5.0).

## Uso

No cadastro de Fornecedor ou Outra conta, preencha Observações se desejar. O campo aceita até 4.000 caracteres e várias linhas; descrição continua sendo a identificação curta. Nos detalhes de qualquer boleto aberto ou pago, escolha Editar observações, altere o texto e Salvar observações. Vazio salva a limpeza do campo. A busca de A pagar/Pagos também encontra observações.

Códigos são texto: zeros à esquerda, espaços e quebras são conservados. Não há reconhecimento/validação bancária nem preenchimento automático do código a partir do PDF. Selecione/copie o texto conforme necessário; o app não executa pagamento. Cancelar ou fechar uma edição alterada exige confirmação de descarte; abrir a ajuda conserva o rascunho.

## Dados, auditoria e compatibilidade

Reaproveita Boletos.Observacoes, coluna J. App 0.5.1 / esquema 3 / cálculo 1; continuam 19 abas/324 campos e 30 fontes. Não há nova coluna, aba, manifesto ou migração para base já em esquema 3. Registros existentes são apresentados com suas notas; campo vazio é opcional.

Cadastro inclui notas no plano/hash quando a chave é fornecida; cliente antigo sem observacoes conserva hash anterior. Revisão do boleto inclui as notas para detectar alterações externas antes de pagamento/vínculo/edição. Edição autenticada salvarObservacoesBoleto usa ID, versão/revisão, trava e Operacoes/Historico, com antes/depois e autoria; nunca atualiza nominal, vencimento, anexo, tipo, categoria, compra ou quitação.

OBSERVACOES_BOLETO é o novo tipo despachado por Operacoes.gs. Retomada aceita somente células nos valores anteriores ou planejados e protege os demais dados. Plano de pagamento novo contém snapshot das notas; o antigo sem esse campo ainda retoma e não sobrescreve observações. Texto de planilha escapa fórmulas/apóstrofos e recebe formato texto; HTML é escapado na consulta. Rascunho não vai para localStorage; só o ID de pedido incerto segue a recuperação comum.

## Atualizar o Apps Script

Se já instalou a 0.5.0, substitua o conteúdo completo dos seis arquivos abaixo e publique nova versão na implantação existente:

| Arquivo | Mudança |
| --- | --- |
| [Configuracao.gs](../appsscript/Configuracao.gs) | APP_VERSAO 0.5.1; preserve IDs/pastas; esquema continua 3 |
| [Boletos.gs](../appsscript/Boletos.gs) | Leitura/cadastro/edição, validação, revisão e recuperação das notas |
| [Operacoes.gs](../appsscript/Operacoes.gs) | Despacho da edição de observações |
| [Index.html](../appsscript/Index.html) | Campo multilinha e ficha com rolagem interna |
| [Script.html](../appsscript/Script.html) | Formulário, edição/descarte, busca e pedido recuperável |
| [LunarisAjuda.html](../appsscript/LunarisAjuda.html) | Guia de observações e busca |

Não altere appsscript.json, Esquema.gs ou cabeçalhos. Se vem de versão anterior à 0.5.0, use os 30 fontes atuais e [o guia de preparação 0.5.0](INSTALACAO_BOLETOS_0_5_0.md), incluindo Operacoes.gs da 0.5.1. A migração 1/2 → 3 continua exigindo recuperação prévia das pendências na versão anterior. Faça o ensaio em cópia/pasta de teste e mantenha a configuração de autenticação existente.

Na cópia, confira cadastro dos dois tipos com notas, editar boleto antigo/pago, preservar códigos com zero, limpar o texto, buscar por código, cancelar/ajuda e histórico. Verifique os valores e pagamentos antes/depois. Em Implantar → Gerenciar implantações, edite a implantação existente e selecione Nova versão. Abra /exec e confira App 0.5.1. Publicação no GitHub não atualiza o Web App.

## Verificação executada

181 testes Node aprovados (166 regressões + 12 novos de servidor + 3 novos do cliente), verificação estática e três roteiros Chromium com backend sintético. O teste de outras contas inclui notas no cadastro, zeros/quebras, busca, editar aberto/pago, ajuda/descarte, resposta perdida após salvar e cinco larguras/temas. A calculadora e o fluxo comercial/financeiro foram conferidos por seus roteiros.

Os testes de servidor exercitam limites/entrada/autorização, hash anterior, idempotência, limpeza, pagamento/revisão, preservação financeira, histórico, falha em nota/versão/histórico, intervenção externa, plano anterior e texto literal. DOM verifica rascunho, payload, busca, escaping e confirmação de descarte. Chromium 148.0.7778.0 / Playwright 1.62.1; capturas claro/escuro no celular inspecionadas.

Nenhuma escrita na base real, mudança de permissões ou implantação Google nesta revisão. Homologação na cópia confirma execução/permissões reais; os testes sintéticos não comprovam quotas ou concorrência com edição manual da planilha.
