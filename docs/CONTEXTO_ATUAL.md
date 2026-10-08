# Contexto atual

## Objetivo e motivação

Caio quer controlar a operação familiar de vendas ao governo, hoje resumida em sete etapas: licitação, empenho, compra, envio, nota fiscal, boleto do fornecedor e recebimento na conta.

O projeto Licita contém uma modelagem ampla, mas demanda mais recursos. A possibilidade de mudança do ambiente comercial para um marketplace torna desejável uma solução menor em Apps Script, usando Sheets como banco e Drive para os documentos.

Este repositório foi criado para manter a continuidade entre conversas. Seu conteúdo deve explicar o que será feito, o que já existe e o que ainda precisa de decisão.

## Pedido que originou esta documentação

Registrar todo o plano em `caiolunardi/Lunaris_APPSCRIPT` **antes de criar lógica ou código**. O futuro script deverá preparar automaticamente, na primeira execução, todas as abas e campos necessários na planilha já existente.

Esse foi o escopo da rodada documental. Depois, Caio autorizou a implementação da etapa 1: “então pode mandar bala na etapa 1”.

## O que foi efetivamente observado

| Objeto | Resultado |
| --- | --- |
| Repositório de destino | Vazio na leitura inicial; acesso de escrita disponível |
| Licita | Documentação operacional, contrato do licitante, modelo de dados, financeiro e identidade visual consultados |
| ZIP de boletos | Seis arquivos; backend, interface, comportamento, tema e instruções examinados |
| Planilha | Título Boletos, localidade pt_BR, fuso America/Sao_Paulo |
| Aba Boletos | Cabeçalhos A:F: Fornecedor, Valor, Vencimento, Pago, Arquivo, Pago em |
| Aba Fornecedores | Cabeçalho A: FORNECEDORES |
| Dados comerciais das linhas | Não copiados para esta documentação |

A leitura de cabeçalhos não equivale a uma auditoria de todos os registros. Duplicidades, linhas sem ID, datas inválidas e vínculos ausentes deverão ser verificados na preparação da implementação.

## Configuração existente

- Planilha: `1S4cBLHNpPPLmTJqZ0pBLvTIfBQeIjKwY-5p8i58-Gwk`.
- Pasta de boletos indicada no código recebido: `1ZLkl8g9P-tIO4lAgJeRshUnw8_kkR72D`.
- Fuso esperado: America/Sao_Paulo.
- O app recebido grava boletos e fornecedores; não cobre as outras seis áreas.
- A pasta foi identificada pelo código, sem teste de acesso ou listagem de seu conteúdo nesta rodada.
- O ZIP não comprova qual versão está implantada no Apps Script. ID do projeto, URL do web app e configuração real de acesso ainda não foram verificados.

## Revisão documental complementar — 07/10/2026

Nesta revisão, o repositório já continha os 13 documentos iniciais no commit `13c8f38b54029883e1318e21f9f4dc96e6b135bb`. Todos foram recuperados para conferência de cobertura e consistência. A tabela de observações acima descreve a leitura inicial registrada naquele planejamento; a planilha e o ZIP não foram novamente inspecionados nesta revisão.

Foram consultadas diretamente as diretrizes de interface, componentes, tema e ajuda de `caiolunardi/Sistemas_IPUSP_GoogleScript`, no commit `5d961f4069e74eec16369860c3da74a79195af93`.

A revisão acrescenta a matriz de cobertura do pedido e as fontes GRADIP, esclarece o registro proposto da data real/valor/comprovante de pagamento e corrige a preferência individual de tema para permanecer no navegador. A adaptação para pedido direto/marketplace foi explicitada como pendência, sem alterar a quantidade proposta de 18 abas ou confirmar uma arquitetura nova. Somente documentos foram alterados.

## Proposta de arquitetura

Um único app web Apps Script, dividido internamente por módulo, usando a mesma planilha. O usuário trabalha nas telas; a quantidade de abas técnicas não deve aparecer como complexidade na operação cotidiana.

A proposta mantém cadastros simples, documentos no Drive, identificadores estáveis e registros vinculados. Suporta vários empenhos, compras, envios e recebimentos quando necessários, com um percurso padrão curto para o caso de um único registro por etapa.

## Estado dos artefatos — app 0.1.0 / esquema 1

| Artefato | Situação |
| --- | --- |
| ZIP recebido | Recuperado nesta entrega; SHA-256 conferido; tema copiado sem alterações |
| Fluxo das sete etapas | Documentado; telas comerciais e recebimentos ainda futuros |
| Estrutura de 18 abas/294 campos | Implementada no esquema; não aplicada à base real |
| Inicialização automática | Implementada em lotes, com conflitos e preservação conferidos |
| Backend/interface de boletos | Adaptados a IDs e pedidos recuperáveis |
| Menu lateral | Web App, recolhível; demais telas aparecem como em breve |
| Testes | 33 testes locais aprovados; sintaxe/arquivos/dicionário conferidos |
| Navegador e Google reais | Homologação pendente; navegador de testes não pôde ser instalado |
| Implantação | Não realizada; ID do projeto real e URL vigente ainda desconhecidos |

Código em [appsscript](../appsscript), [instalação](INSTALACAO_ETAPA_1.md) e [relatório](RELATORIO_ETAPA_1.md). Serviços simulados usam dados sintéticos. Não houve nova leitura da base comercial nem escrita na planilha/pasta reais.

## Pedido posterior — ordem e sidebar

Em 07/10/2026, depois da explicação das 18 abas, Caio pediu sua organização na ordem do processo licitatório e perguntou se poderia haver sidebar devido ao espaço da faixa horizontal. A ordem foi registrada como R09. O inventário e o dicionário agora acompanham o processo, com cadastros e suporte ao final como proposta de organização.

Foram documentadas duas possibilidades de sidebar: menu do Web App e navegação auxiliar no editor Google Sheets. Na etapa 1, a implementação adotou o menu do Web App para o shell, seguindo a direção recomendada. Navegação no editor Sheets continua como extensão possível. Nenhuma aba da planilha real foi reordenada.

## Ponto de retomada

O próximo passo é homologar a etapa 1 em uma cópia no Google, depois avançar para licitações e empenhos. As pendências de relações e de entrada por pedido direto/marketplace devem ser decididas antes de validar os vínculos comerciais. A instalação real exige escolher o projeto e retirar as escritas pela versão antiga.

As decisões mais recentes deste repositório prevalecem sobre sugestões antigas. Referências do Licita orientam o negócio, mas suas escolhas de infraestrutura não são automaticamente decisões do Apps Script.
