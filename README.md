# Lunaris Apps Script

Controle simplificado de vendas ao governo, da licitação ao recebimento, com Google Apps Script, Google Sheets e Google Drive.

**Versão 0.5.0 — boletos de fornecedores e outras contas na mesma tela.** Energia/Enel, internet, aluguel e despesas gerais têm beneficiário, categoria e descrição opcional, sem criar fornecedores. Sete áreas, financeiro, ajuda GRADIP, calculadora/histórico e escolha entre abas/menu lateral continuam disponíveis.

## Comece aqui

Para atualizar o app, use [INSTALACAO_BOLETOS_0_5_0.md](docs/INSTALACAO_BOLETOS_0_5_0.md). Os fontes completos e comentados estão em [appsscript](appsscript). A primeira abertura autorizada prepara o esquema 3, acrescentando quatro colunas à aba Boletos, sem criar nova aba nesta atualização.

| Documento | Conteúdo |
| --- | --- |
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

Planilha ID 1S4cBLHNpPPLmTJqZ0pBLvTIfBQeIjKwY-5p8i58-Gwk. **App 0.5.0 / esquema 3 / cálculo 1: 19 abas, 324 campos e 30 arquivos Apps Script** (14 scripts, 15 HTMLs e manifesto). A migração acrescenta TipoBoleto, CategoriaDespesa, Beneficiario e DescricaoBoleto ao final de Boletos, preservando A:S, IDs e pagamentos. Tipo antigo ausente vira FORNECEDOR, sem adivinhar categorias.

**166 testes locais, verificação estática e três roteiros Chromium aprovados**, com serviços/dados sintéticos. Inspeção em desktop/celular e temas claro/escuro; fluxos comercial, financeiro e calculadora conferidos. Guia de ajuda com 14 seções e 19 FAQs. Fontes e testes comentados; JSONs explicados no guia de auditoria.

Esta revisão não escreveu na planilha real nem atualizou o projeto/implantação Google. A criação de CotacoesPrecos em 10/10/2026 é evidência histórica; o estado atual da base precisa ser conferido na instalação. Publicar no GitHub não atualiza o Web App.

Saldo comercial, custo dos produtos, títulos e caixa informado são separados. O app não consulta banco, emite NF, gera contas recorrentes ou envia cobrança. Marketplace, documentos multiempenho, pagamento parcial de boleto e remessa de substituição permanecem extensões.
