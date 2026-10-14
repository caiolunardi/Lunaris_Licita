# Lunaris Apps Script

Controle simplificado de vendas ao governo, da licitação ao recebimento, com Google Apps Script, Google Sheets e Google Drive.

**Versão 0.5.3 — comprovante por botão ou arrastar e soltar no modal.** Energia/Enel, internet, aluguel e despesas gerais têm beneficiário e categoria, com descrição e observações opcionais, sem criar fornecedores. Sete áreas, financeiro, ajuda GRADIP, calculadora/histórico e escolha entre abas/menu lateral continuam disponíveis.

## Comece aqui

Para atualizar uma instalação 0.5.2, use [o guia de arrastar/soltar 0.5.3](docs/ARRASTAR_COMPROVANTE_0_5_3.md), com três fontes atualizados. Para versão anterior, use o conjunto atual e [o guia de comprovantes](docs/COMPROVANTES_BOLETOS_0_5_2.md). Para instalação inicial ou anterior, use todo o conjunto atual e [o guia de preparação](docs/INSTALACAO_BOLETOS_0_5_0.md). Os fontes completos e comentados estão em [appsscript](appsscript). Em base anterior ao esquema 3, a primeira abertura autorizada prepara as quatro colunas de classificação da entrega 0.5.0. Observações reaproveitam J e não acrescentam coluna ou aba.

| Documento | Conteúdo |
| --- | --- |
| [Arrastar/soltar 0.5.3](docs/ARRASTAR_COMPROVANTE_0_5_3.md) | Anexo no modal, validação, rascunho e atualização |
| [Comprovantes 0.5.2](docs/COMPROVANTES_BOLETOS_0_5_2.md) | Upload, vínculo/pasta do boleto, recuperação e instalação |
| [Observações 0.5.1](docs/OBSERVACOES_BOLETOS_0_5_1.md) | Anotações/códigos, edição posterior, testes e atualização |
| [Boletos e outras contas](docs/BOLETOS_DIVERSOS.md) | Cadastro, categorias, filtros e regras financeiras |
| [Instalação 0.5.0](docs/INSTALACAO_BOLETOS_0_5_0.md) | Arquivos, migração, teste em cópia e implantação Google |
| [Relatório 0.5.0](docs/RELATORIO_BOLETOS_0_5_0.md) | Evidências, regressões e limites |
| [Manual de operação](docs/MANUAL_OPERACAO.md) | Uso das sete áreas, outras contas e calculadora |
| [Entrada para continuar](START_HERE.md) | Ordem de leitura e próximos passos |
| [Contexto atual](docs/CONTEXTO_ATUAL.md) | Negócio, versões, autorizações e decisões |
| [Modelo de dados](docs/MODELO_DE_DADOS.md) | 19 abas/324 campos e relacionamentos |
| [Inicialização e migração](docs/INICIALIZACAO_E_MIGRACAO.md) | Preparação automática preservadora |
| [Integração dos boletos](docs/INTEGRACAO_BOLETOS.md) | Legado e contrato financeiro |
| [Calculadora de preços](docs/CALCULADORA_DE_PRECOS.md) | Matemática, precisão, cinco objetivos e histórico |
| [Central de Ajuda](docs/CENTRAL_DE_AJUDA.md) | Guias, busca, FAQ e entradas contextuais GRADIP |
| [Interface e ajuda](docs/INTERFACE_E_AJUDA.md) | Navegação, temas, formulário e apresentação |
| [Auditoria do código](docs/AUDITORIA_CODIGO.md) | Responsabilidades dos fontes e verificação |
| [Requisitos e cobertura](docs/REQUISITOS_E_COBERTURA.md) | Rastreabilidade dos pedidos |
| [Escopo e sete etapas](docs/ESCOPO_E_SETE_ETAPAS.md) | Plano operacional original |
| [Plano de implementação](docs/PLANO_DE_IMPLEMENTACAO.md) | Entregas e fases técnicas |
| [Validação e homologação](docs/VALIDACAO_E_HOMOLOGACAO.md) | Testes locais e ensaio no Google |
| [Decisões e pendências](docs/DECISOES_E_PENDENCIAS.md) | Escolhas aplicadas e extensões |
| [Fontes](docs/FONTES_E_RASTREABILIDADE.md) | Referências consultadas |
| [Histórico](CHANGELOG.md) | Evolução documental e do app |

## Fluxo

1. Licitação e resultado por produto.
2. Empenho e demanda confirmada.
3. Compra e fornecedores.
4. Envio, aceite/recusa e ocorrências.
5. Nota fiscal externa, apresentação e parcelas.
6. Boletos de fornecedores, outras contas e pagamento efetivo.
7. Recebimentos, retenção confirmada e estorno de registro.

Boleto pode surgir na compra e NF pode existir antes do despacho. Visão geral reúne prazos, saldos, documentos e encerramento/reabertura. Contas gerais são acompanhadas sem exigir uma licitação ou alterar o custo dos produtos.

## Base e entrega

Planilha ID 1S4cBLHNpPPLmTJqZ0pBLvTIfBQeIjKwY-5p8i58-Gwk. **App 0.5.3 / esquema 3 / cálculo 1: 19 abas, 324 campos e 30 arquivos Apps Script** (14 scripts, 15 HTMLs e manifesto). A migração acrescenta TipoBoleto, CategoriaDespesa, Beneficiario e DescricaoBoleto ao final de Boletos, preservando A:S, IDs e pagamentos. Tipo antigo ausente vira FORNECEDOR, sem adivinhar categorias. Comprovantes usam a coluna L existente: upload PDF/imagem, junto ao arquivo do boleto na mesma pasta, com identificação por BoletoID; consulta e substituição preservadora. Observações reaproveitam a coluna J: texto de até 4.000 caracteres, editável nos detalhes inclusive após o pagamento; a busca também encontra essas notas.

**207 testes locais e verificação estática aprovados**; os roteiros Chromium de comprovantes e sete áreas passaram nesta revisão, com calculadora e contas/observações aprovadas na 0.5.2, com serviços/dados sintéticos. Inspeção em desktop/celular e temas claro/escuro; fluxos comercial, financeiro e calculadora conferidos. Guia de ajuda com 14 seções, 40 cards de orientação e 19 FAQs. Fontes e testes comentados; JSONs explicados no guia de auditoria.

Esta revisão não escreveu na planilha real nem atualizou o projeto/implantação Google. A criação de CotacoesPrecos em 10/10/2026 é evidência histórica; o estado atual da base precisa ser conferido na instalação. Publicar no GitHub não atualiza o Web App.

Saldo comercial, custo dos produtos, títulos e caixa informado são separados. O app não consulta banco, emite NF, gera contas recorrentes ou envia cobrança. Marketplace, documentos multiempenho, pagamento parcial de boleto e remessa de substituição permanecem extensões.
