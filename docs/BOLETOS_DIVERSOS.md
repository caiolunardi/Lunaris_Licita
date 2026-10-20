# Boletos de fornecedores e outras contas — versão 0.5.0

## Extensão atual — contas mensais 0.7.0

Outra conta agora aceita arquivo opcional e repetição mensal, com título real por mês. Cadastro avulso e fornecedor continuam distintos; fornecedor exige arquivo. As regras de pagamento por título e separação das margens comerciais são preservadas. O cadastro da recorrência não soma novamente. O primeiro arquivo/observações não se copiam aos meses futuros. [Contrato e instalação](CONTAS_RECORRENTES_0_7_0.md).


**Complemento atual 0.5.2:** comprovante por arquivo em detalhes/pagamento, link em L e documento na mesma pasta do boleto. Pagar sem novo anexo/desfazer conservam o link. [Contrato e instalação](COMPROVANTES_BOLETOS_0_5_2.md).

**Complemento 0.5.1:** observações opcionais no cadastro e editáveis nos detalhes, inclusive após o pagamento; busca também pelas notas. Reaproveita a coluna J sem mudar esquema 3. [Guia/contrato atual](OBSERVACOES_BOLETOS_0_5_1.md). A entrega 0.5.0 abaixo conserva seu escopo e evidências.

Caio autorizou implementar e documentar boletos diversos (energia/Enel, internet, aluguel etc.) na mesma tela de boletos. Base: app 0.4.2, esquema 2, commit 82208ac09252f3c832dcb65f6881ec615861673b.

## Contrato da entrega

- Cadastro com tipo Fornecedor ou Outra conta. Outros beneficiários não viram fornecedores fictícios.
- Categorias Energia, Internet, Aluguel, Água, Telefone, Condomínio, Impostos/taxas, Serviços e Outros; descrição opcional.
- Fornecedor conserva seleção/cadastro por ID e compra opcional. Outra conta exige beneficiário e categoria, sem vínculo com compra/fornecedor.
- Valor, vencimento e anexo PDF/imagem conservam as regras existentes. Pagamento integral efetivo, comprovante opcional e desfazer continuam por ID/revisão, sem ação bancária.
- A pagar/Pagos mostram todos por padrão; filtros de tipo/categoria e busca por beneficiário, descrição e categoria. Totais da tela acompanham os filtros com indicação explícita.
- Visão geral soma todos e discrimina fornecedores/outras contas. Contas gerais não são custo de produto, nem obrigação vinculada a um processo.
- Esquema 3: quatro campos aditivos ao final de Boletos — TipoBoleto, CategoriaDespesa, Beneficiario e DescricaoBoleto. Mantém 19 abas, passa a 324 campos e preserva A:F e os IDs/pagamentos atuais.
- Migração de bases 1/2 em lotes, retomável. Tipo ausente vira FORNECEDOR, sem adivinhar o significado dos títulos antigos. Coluna ocupada/incompatível e pedido pendente bloqueiam atualização antes de efeitos.
- Sem geração recorrente automática, cadastro de assinaturas, integração bancária ou pagamento parcial de boleto nesta entrega.

## Operação e validação concluídas

No cadastro, escolha Outra conta, informe quem recebe e a categoria e preencha valor, vencimento e anexo. A descrição pode identificar a competência, por exemplo energia de outubro. Cada vencimento é um cadastro; não há preenchimento automático de meses seguintes.

166 testes locais, verificação estática e três roteiros Chromium aprovados. Migração, retomada, pagamento/desfazer, filtros/totais e ausência de dupla contagem conferidos. [Relatório e limites](RELATORIO_BOLETOS_0_5_0.md), [manual](MANUAL_OPERACAO.md) e [instalação](INSTALACAO_BOLETOS_0_5_0.md).

Nenhuma migração, escrita ou implantação Google real foi executada nesta revisão. A publicação do código não é implantação ou migração da base de trabalho.
