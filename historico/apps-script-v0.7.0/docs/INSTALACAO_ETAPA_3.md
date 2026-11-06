# Instalação e atualização — etapa 3

**Guia histórico da base 0.3.0. A revisão atual 0.3.1 acrescenta três HTMLs de ajuda; use [INSTALACAO_AJUDA_0_3_1.md](INSTALACAO_AJUDA_0_3_1.md) para a lista completa e atualização.**

**App 0.3.0; esquema 1.** Esta versão reúne as três entregas: base/boletos, operação e financeiro/acabamento. A publicação no GitHub não altera o projeto Apps Script nem a planilha real.

## Arquivos no editor Apps Script

Instale os **21 arquivos completos** de appsscript. Ao atualizar a versão 0.2.1, crie os três arquivos marcados como novos e substitua o conteúdo dos anteriores, inclusive os comentários de auditoria. Não deixe cópias com funções duplicadas.

| Arquivo | Tipo no editor | Situação |
| --- | --- | --- |
| Configuracao.gs | Script | Atualizado |
| Esquema.gs | Script | Comentado |
| Utilitarios.gs | Script | Comentado |
| Inicializacao.gs | Script | Comentado |
| Operacoes.gs | Script | Atualizado |
| Boletos.gs | Script | Comentado |
| Codigo.gs | Script | Comentado |
| CatalogoOperacional.gs | Script | Comentado |
| FluxoOperacional.gs | Script | Atualizado |
| ValidacaoFluxo.gs | Script | Comentado |
| DocumentosEVinculos.gs | Script | Atualizado |
| **Financeiro.gs** | **Script** | **Novo** |
| Index.html | HTML | Atualizado |
| Script.html | HTML | Atualizado |
| GradipTema.html | HTML | Comentado |
| GradipTemaControle.html | HTML | Comentado |
| InterfaceFluxo.html | HTML | Comentado |
| Fluxo.html | HTML | Atualizado |
| **InterfaceFinanceiro.html** | **HTML** | **Novo** |
| **FinanceiroCliente.html** | **HTML** | **Novo** |
| appsscript.json | Manifesto do projeto | Preservado |

No botão de criação, escolha Script para .gs e HTML para .html. Use o nome-base correspondente. Para o JSON, abra Configurações do projeto e habilite a exibição do arquivo de manifesto appsscript.json. Ele é uma configuração existente do projeto, não um terceiro tipo de arquivo criado pelo botão.

JSON não aceita comentários; suas propriedades estão explicadas em [AUDITORIA_CODIGO.md](AUDITORIA_CODIGO.md). Não cole package.json, testes, documentação ou arquivos de desenvolvimento no editor Google.

## Atualização preservadora

1. Guarde uma cópia da planilha e da versão atual do projeto/implantação. Faça primeiro o ensaio numa cópia, apontando PLANILHA_ID para ela e conferindo acesso às pastas.
2. No app anterior, confira pedidos pendentes e resolva sua situação antes de trocar a versão. Não apague Operacoes, Historico ou arquivos para forçar uma conclusão.
3. Instale os 21 arquivos. Preserve a configuração de planilha/pastas necessária ao ambiente escolhido. APP_VERSAO passa a 0.3.0; ESQUEMA_VERSAO continua 1.
4. Execute diagnosticarBase. Uma base já pronta no esquema 1 não necessita nova migração nem novas abas. Se nunca foi preparada, use a preparação em lotes e confira seu diagnóstico até concluir. Não limpe/recrie a base.
5. Publique uma nova versão na implantação existente. Salvar no editor não atualiza sozinho a URL publicada. Confira a versão no diagnóstico, a área 7 Recebimentos e o apoio Visão geral.
6. Faça o roteiro abaixo e confira planilha, histórico, diário e documentos na cópia. Depois da homologação, atualize o projeto de trabalho mantendo um único projeto responsável pelas escritas.

O padrão do manifesto permanece privado: MYSELF, execução USER_ACCESSING e os mesmos escopos Sheets/Drive/identidade. A configuração realmente publicada e as permissões precisam ser conferidas no Google.

## Roteiro mínimo de conferência

Use dados sintéticos para uma parcela de R$ 5.000,00.

| Ação | Resultado esperado |
| --- | --- |
| Informar retenção prevista de R$ 200,00 na NF | Saldo continua R$ 5.000,00 |
| Registrar crédito de R$ 2.000,00 | Saldo R$ 3.000,00; situação parcial |
| Registrar R$ 2.800,00 e retenção confirmada de R$ 200,00 | Saldo zero; dinheiro recebido R$ 4.800,00 e retenção R$ 200,00 |
| Estornar integralmente o segundo registro, com motivo | Original preservado; saldo volta a R$ 3.000,00 |
| Registrar o crédito correto como nova intenção | Novo registro; saldo recalculado sem editar o original |
| Anexar comprovante a um crédito válido | Arquivo/histórico vinculados; valores e data não mudam |
| Alterar vencimento com motivo, inclusive deixá-lo vazio | Histórico; sem data aparece Sem previsão |
| Registrar uma cobrança | Anotação interna; nenhuma mensagem enviada |
| Mudar o período da Visão geral | Entradas e pagamentos conhecidos do período, separados de saldos atuais |
| Tentar encerrar com demanda empenhada incompleta | Bloqueio com os motivos verificáveis |
| Encerrar venda com demanda entregue/aceita/faturada e contas liquidadas | Encerramento com motivo; boleto aberto do fornecedor permanece visível |
| Haver quantidade ganha ainda sem empenho | Aviso para revisão humana; não cria demanda artificial |
| Reabrir com motivo antes de nova mudança comercial | Histórico de reabertura, preservando o encerramento anterior |
| Repetir o mesmo pedido ou retomar após falha simulada | Sem duplicar crédito, estorno, histórico ou arquivo |
| Haver pedido pendente ou informação financeira inconsistente | Indicadores suspensos; fatos e pedido original disponíveis para revisão |

Confira também os dois visuais, navegação por teclado, retorno de foco, telas menores, temas, formulários após erro, duas sessões e autorização/upload reais. Abrir ajuda ou alternar abas/menu lateral deve preservar o rascunho.

## Regras que afetam a conferência

Estorno corrige o registro inteiro: usa os valores e a data civil do crédito original. Por isso retifica os indicadores do período original. CriadoEm indica quando a correção foi cadastrada. Não representa devolução bancária. Para corrigir parte de um lançamento, estorne o registro e cadastre os valores corretos.

Boleto histórico pago sem valor efetivo/data conhecidos não vira saída de caixa pelo seu valor nominal. A visão geral informa a falta de dados. Custos de compras, títulos e pagamentos ficam separados; divergência documental não deve ser resolvida inventando um boleto.

Encerramento confere a demanda dos empenhos confirmados. Quantidade ganha que ainda não virou empenho é aviso explícito na revisão do processo e na confirmação. Após encerrar, novos empenhos exigem reabrir. Recusa registrada ou ocorrência resolvida não torna uma quantidade automaticamente aceita: se faltar entrega aceita/faturamento, o encerramento continua bloqueado. Substituições e devoluções exigem evolução posterior do modelo.

## Evidências e limites

Passaram 98 testes locais e a verificação estática. O roteiro automatizado de navegador foi ampliado, mas não chegou a abrir a página: Chromium ausente, e a tentativa de instalar seu executável falhou com download inválido. Não houve aprovação visual, teste com usuários, implantação ou homologação no Google nesta rodada.

Veja [RELATORIO_ETAPA_3.md](RELATORIO_ETAPA_3.md) e [MANUAL_OPERACAO.md](MANUAL_OPERACAO.md). O app registra informação conferida pela pessoa; não consulta/movimenta banco, emite NF, calcula regras fiscais ou envia cobranças.
