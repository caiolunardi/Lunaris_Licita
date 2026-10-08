# Lunaris Apps Script

Controle simplificado de vendas ao governo, da licitação ao recebimento, usando Google Apps Script, Google Sheets e Google Drive.

**Versão 0.3.1 — central de ajuda GRADIP e três etapas de implementação entregues:** base/boletos, fluxo operacional e financeiro/acabamento. Código e documentação para atualizar o projeto Google; publicação no GitHub não instala o app nem altera a planilha real.

A prioridade é operar com menos infraestrutura que o Licita. A solução adapta o domínio operacional, mantendo o visual dos sistemas GRADIP e a escolha individual entre abas/menu lateral.

## Comece aqui

Leia [o guia de atualização/instalação atual](docs/INSTALACAO_AJUDA_0_3_1.md). Fontes em [appsscript](appsscript), instruções de uso em [MANUAL_OPERACAO.md](docs/MANUAL_OPERACAO.md) e responsabilidades do código comentado em [AUDITORIA_CODIGO.md](docs/AUDITORIA_CODIGO.md).

| Documento | Conteúdo |
| --- | --- |
| [Central de Ajuda](docs/CENTRAL_DE_AJUDA.md) | Guias, busca, FAQ e entradas contextuais no padrão GRADIP |
| [Relatório da ajuda](docs/RELATORIO_AJUDA_0_3_1.md) | Evidências da revisão 0.3.1 e limites de homologação |
| [Relatório da etapa 3](docs/RELATORIO_ETAPA_3.md) | Entrega, verificações executadas e limites |
| [Escopo da etapa 3](docs/ESCOPO_ETAPA_3.md) | Financeiro, encerramento e comentários para auditoria |
| [Entrada para continuar](START_HERE.md) | Ordem de leitura e próximos passos |
| [Contexto atual](docs/CONTEXTO_ATUAL.md) | Negócio, versões e decisões mais recentes |
| [Requisitos e cobertura](docs/REQUISITOS_E_COBERTURA.md) | Rastreabilidade dos pedidos |
| [Escopo e sete etapas](docs/ESCOPO_E_SETE_ETAPAS.md) | Áreas, relações, estados e exceções |
| [Modelo de dados](docs/MODELO_DE_DADOS.md) | 18 abas, campos e relacionamentos |
| [Inicialização e migração](docs/INICIALIZACAO_E_MIGRACAO.md) | Preparação automática preservadora |
| [Integração dos boletos](docs/INTEGRACAO_BOLETOS.md) | Legado e contrato financeiro |
| [Interface e ajuda](docs/INTERFACE_E_AJUDA.md) | Navegação, guias e FAQ |
| [Plano de implementação](docs/PLANO_DE_IMPLEMENTACAO.md) | Três blocos e fases técnicas |
| [Validação e homologação](docs/VALIDACAO_E_HOMOLOGACAO.md) | Evidência local e conferência no Google |
| [Decisões e pendências](docs/DECISOES_E_PENDENCIAS.md) | Escolhas aplicadas e extensões |
| [Fontes](docs/FONTES_E_RASTREABILIDADE.md) | Referências consultadas |
| [Histórico](CHANGELOG.md) | Evolução documental e do app |

## Fluxo

1. Licitação e resultado por produto.
2. Empenho e demanda confirmada.
3. Compra e fornecedores.
4. Envio, aceite/recusa e ocorrências.
5. Nota fiscal externa, apresentação e parcelas.
6. Boleto do fornecedor e pagamento efetivo.
7. Recebimentos, retenção confirmada e estorno de registro.

São áreas de acompanhamento: boleto pode surgir na compra e NF pode existir antes do despacho. Visão geral reúne prazos, saldos, documentos e encerramento/reabertura; o pagamento dos fornecedores permanece separado.

## Base e entrega

Planilha Boletos, ID 1S4cBLHNpPPLmTJqZ0pBLvTIfBQeIjKwY-5p8i58-Gwk. A leitura inicial encontrou Boletos e Fornecedores. A preparação cria o esquema 1 completo — **18 abas/294 campos** — preservando o legado. A versão 0.3.1 usa essa estrutura, sem nova aba/migração numa base já pronta.

São **24 arquivos do Apps Script**, com três HTMLs novos para a central nesta revisão. Fontes de produção e testes comentados; JSONs explicados no guia de auditoria. Gravações usam versões/revisões, pedidos recuperáveis e histórico. Ajuda local: 13 seções, guias das sete áreas, problemas e 17 FAQs, sem alterar formulários ou depender de leitura da base.

**117 testes locais aprovados e verificação estática.** Homologação visual, com usuários e Google real pendente; o navegador de testes não executou por falta do binário. Não houve implantação, escrita na base real ou instalação de acionadores nesta entrega.

Saldo comercial, custo, títulos e caixa informado são separados. O app não consulta banco, emite NF, calcula regras fiscais ou envia cobrança. Marketplace, documentos multiempenho e remessa de substituição permanecem extensões.
