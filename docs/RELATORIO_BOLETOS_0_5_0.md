# Entrega e validação — boletos e outras contas 0.5.0

Pedido: cadastrar energia/Enel, internet, aluguel e outros boletos sem exigir fornecedor, exibindo ambos na tela existente. Revisão de 13/10/2026 baseada em main 82208ac09252f3c832dcb65f6881ec615861673b (app 0.4.2). Código comentado e documentação atualizada.

## Comportamento entregue

Fornecedor ou Outra conta no mesmo cadastro. Outra conta exige beneficiário, categoria, valor, vencimento e PDF/imagem de até 10 MB; descrição opcional para ambos. Não cria fornecedor ou vínculo comercial. Nove categorias, incluindo Outros, permitem começar sem novas tabelas.

A pagar/Pagos mostram ambos por padrão. Filtros de tipo/categoria e busca compartilhada por todos os termos, com acentos normalizados, atualizam lista, contagem, agrupamentos e total mensal. Mostrar todos limpa o recorte; vazio por filtro não anuncia que todas as contas foram pagas. O cadastro conserva campos e arquivo ao trocar tipo/abrir a ajuda, enviando somente os campos do tipo escolhido. Cabeçalho e Salvar permanecem acessíveis com rolagem interna do formulário.

Visão geral inclui todos os títulos e pagamentos conhecidos, separando fornecedores/outras contas. Categoria e descrição aparecem nos cartões/detalhes; alerta identifica o beneficiário. Despesas gerais não entram nos custos, margens ou critérios de encerramento dos processos. Pagamento integral efetivo, comprovante opcional, desfazer, revisão de concorrência, diário/hash/upload/retomada e histórico conservam os contratos do app.

## Base e compatibilidade

App 0.5.0 / esquema 3 / cálculo 1. Mantém 19 abas e 30 arquivos Apps Script; passa de 320 a 324 campos. TipoBoleto, CategoriaDespesa, Beneficiario e DescricaoBoleto são acrescentados em T:W de Boletos; A:S conservadas. Migração 1/2 → 3 em lotes; legado sem tipo vira FORNECEDOR. Sem inferência de categoria ou pagamentos antigos.

Pedidos pendentes em esquema anterior bloqueiam a migração antes de criar cabeçalhos. Conteúdo ocupado, classificação incompatível e esquema futuro são recusados. Um pedido legado sem as novas chaves conserva seu hash; planos antigos sem tipo são de fornecedor. Código antigo não deve continuar escrevendo depois da migração.

| Contrato anterior | Resultado desta revisão |
| --- | --- |
| IDs da planilha e pasta/fuso | Preservados |
| Utilitarios.gs / autenticação | Conteúdo preservado |
| appsscript.json / escopos | Conteúdo preservado |
| Operacoes.gs / diário e recuperação comuns | Conteúdo preservado; planos de boleto carregam classificação |
| PrecificacaoMotor.gs e HTML gerado / cálculo 1 | Conteúdo preservado |
| Demais arquivos da calculadora | Conteúdo preservado; regressão completa em Chromium aprovada |
| Tema, escolha abas/menu e 13 ícones | Preservados; rótulo da área 6 atualizado |
| Fornecedores / compra vinculada | Fluxo existente preservado; outra conta proibida no vínculo |
| Legado pago sem valor/data conhecidos | Preservado, sem presumir desembolso nominal |

## Verificação executada

A linha de base passou nos 136 testes antes das mudanças. O conjunto final passou em 166 testes Node: os 136 anteriores e 30 novos, além da verificação estática.

| Execução | Evidência |
| --- | --- |
| npm test | 166 aprovados, zero falhas |
| npm run check | Sintaxe/comentários/includes/IDs/links/dicionário, 19 tabelas/324 campos e correspondência dos motores ES2019 |
| tests/boletos-diversos.test.cjs | 20 casos: migração física/preservação/retomada, conflito, categorias, ausência de fornecedores artificiais, idempotência/hash/upload, pagamento/desfazer/revisão, vínculos e consolidação |
| tests/boletos-diversos-cliente.test.cjs | 10 casos DOM: cadastro/rascunho/anexo, payload por tipo, filtros/busca/totais, duplicidade, escaping e categorias preservadas no reload |
| npm run test:expenses | Chromium: cadastro Energia/Internet/Aluguel, filtros/busca, pagamento 305 efetivo versus 300 nominal, desfazer, discriminação financeira e cinco larguras/temas |
| npm run test:browser | Chromium: percurso das sete áreas, crédito parcial, retenção, estorno, encerramento, arquivos/ajuda/navegação |
| npm run test:calculator | Chromium: cálculo, salvar/consultar/reutilizar histórico, resposta perdida e modal X |

Navegador real Chromium 148.0.7778.0, fornecido por @sparticuz/chromium 148.0.0 e lançado por Playwright 1.62.1; apenas ferramentas de teste, fora da produção. Executável indicado por LUNARIS_CHROMIUM_EXECUTABLE. Backend Google simulado com dados sintéticos, sem base/pasta operacionais.

Inspeção visual em desktop e celular, claro/escuro; roteiro cobre larguras 360, 390, 480, 768 e 1280 px, ausência de overflow horizontal e Fechar/Salvar dentro da janela mesmo após rolagem. Capturas locais revisadas; nenhum erro JavaScript no roteiro novo. A busca antiga testada apenas em Pagos agora é compartilhada; a regressão do fluxo limpa a busca antes de conferir o conjunto completo.

## Limites e instalação

Não foram alteradas a planilha real, as pastas, permissões, acionadores ou a implantação Google nesta entrega. Testes sintéticos e Chromium não comprovam autorizações, quotas, concorrência com edições manuais ou execução no Google. A atualização/migração real e o teste com usuários seguem [o guia 0.5.0](INSTALACAO_BOLETOS_0_5_0.md).

Não inclui recorrência automática, assinatura, pagamento parcial de boleto, categorização retroativa/edição de conta, integração bancária ou rateio de despesas gerais entre vendas. Registre um vencimento por cadastro; não duplique registros antigos apenas para mudar o tipo. Erros de preenchimento que exigem edição devem ser revisados pela administração da base, com histórico e conferência das pendências.
