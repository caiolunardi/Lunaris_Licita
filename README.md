# Lunaris Apps Script

Controle simplificado de vendas ao governo, da licitação ao recebimento, usando Google Apps Script, Google Sheets e Google Drive.

**Versão 0.4.2 — navegação com ícones, brilho e elevação**, com calculadora/histórico, base/boletos, fluxo operacional, financeiro e ajuda GRADIP. A aba de cotações foi acrescentada à base real; os fontes devem ser instalados no projeto Google para atualizar o Web App.

A prioridade é operar com menos infraestrutura que o Licita. A solução adapta o domínio operacional, mantendo o visual dos sistemas GRADIP e a escolha individual entre abas/menu lateral.

## Comece aqui

Para atualizar o visual, leia [a revisão 0.4.2](docs/REFINO_NAVEGACAO_0_4_2.md): Index.html e constante de versão. A [correção 0.4.1](docs/CORRECAO_PRECIFICACAO_0_4_1.md) trata do erro no motor. Para a instalação completa, use [o guia da calculadora](docs/INSTALACAO_CALCULADORA_0_4_0.md) com os fontes atuais. Fontes em [appsscript](appsscript), instruções de uso em [MANUAL_OPERACAO.md](docs/MANUAL_OPERACAO.md) e responsabilidades do código comentado em [AUDITORIA_CODIGO.md](docs/AUDITORIA_CODIGO.md).

| Documento | Conteúdo |
| --- | --- |
| [Visual da navegação 0.4.2](docs/REFINO_NAVEGACAO_0_4_2.md) | Ícones prontos, brilho, elevação e atualização do HTML |
| [Correção 0.4.1](docs/CORRECAO_PRECIFICACAO_0_4_1.md) | Erro de sintaxe, dois motores atualizados e conferência no Google |
| [Calculadora de preços](docs/CALCULADORA_DE_PRECOS.md) | Experiência, matemática, precisão e histórico |
| [Relatório da calculadora](docs/RELATORIO_CALCULADORA_0_4_0.md) | Testes executados, criação real da aba e implantação |
| [Central de Ajuda](docs/CENTRAL_DE_AJUDA.md) | Guias, busca, FAQ e entradas contextuais no padrão GRADIP |
| [Relatório da ajuda](docs/RELATORIO_AJUDA_0_3_1.md) | Evidências da revisão 0.3.1 e limites de homologação |
| [Relatório da etapa 3](docs/RELATORIO_ETAPA_3.md) | Entrega, verificações executadas e limites |
| [Escopo da etapa 3](docs/ESCOPO_ETAPA_3.md) | Financeiro, encerramento e comentários para auditoria |
| [Entrada para continuar](START_HERE.md) | Ordem de leitura e próximos passos |
| [Contexto atual](docs/CONTEXTO_ATUAL.md) | Negócio, versões e decisões mais recentes |
| [Requisitos e cobertura](docs/REQUISITOS_E_COBERTURA.md) | Rastreabilidade dos pedidos |
| [Escopo e sete etapas](docs/ESCOPO_E_SETE_ETAPAS.md) | Áreas, relações, estados e exceções |
| [Modelo de dados](docs/MODELO_DE_DADOS.md) | 19 abas/320 campos e relacionamentos |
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

Planilha Boletos, ID 1S4cBLHNpPPLmTJqZ0pBLvTIfBQeIjKwY-5p8i58-Gwk. A conferência de 10/10/2026 encontrou as 18 abas do esquema 1 prontas. Foi criada `CotacoesPrecos`, com 26 cabeçalhos/formatos e sem dados fictícios. A preparação 0.4.0 migra de forma aditiva para o **esquema 2 — 19 abas/320 campos**, preservando as tabelas anteriores. A configuração real de versão permanece em 1 até instalar e preparar o app novo.

São **30 arquivos do Apps Script**: 14 scripts, 15 HTMLs e manifesto. Fontes de produção e testes comentados; JSONs explicados no guia de auditoria. Gravações usam versões/revisões, pedidos recuperáveis e histórico. Ajuda local: 14 seções, guias das sete áreas e da calculadora, problemas e 17 FAQs.

**136 testes locais aprovados e verificação estática**, incluindo a regressão de sintaxe do motor. Evidências e limites estão na correção 0.4.1 e no relatório 0.4.0. A criação da aba real foi conferida por leitura; implantação e homologação da nova versão no Google permanecem pendentes. Não foram instalados acionadores.

A calculadora resolve cinco objetivos, mostra lucro e margem por unidade/total e permanece aberta até o X. Salvar registra premissas e resultados; consultar preserva o snapshot; reutilizar cria outra cotação com vínculo à origem. Percentuais de compra e venda usam suas bases explícitas, com aritmética inteira e conferência do preço efetivamente ofertado.

Saldo comercial, custo, títulos e caixa informado são separados. O app não consulta banco, emite NF, calcula regras fiscais ou envia cobrança. Marketplace, documentos multiempenho e remessa de substituição permanecem extensões.

