# Relatório — Central de Ajuda 0.3.1

Pedido de 08/10/2026: ler o sistema de ajuda/guia/FAQ do repositório IPUSP e implementá-lo no Lunaris. Base: 0.3.0, commit 78bc470d5f0b74a79c9d2e885720170d1165fb5f. Referência GRADIP: commit 5d961f4069e74eec16369860c3da74a79195af93.

## Entrega

Central por assunto, com home/atalhos, 13 seções, 36 unidades de orientação e 17 FAQs. Busca local por texto e sinônimos, tolerante a caixa/acentos, todos os termos e contagem acessível. FAQ com botões/ARIA, respostas de busca expandidas e restauração de estado.

Botão global no cabeçalho e ajuda contextual nas fichas operacionais, NF/parcelas, boletos e financeiro. Tema existente e escolha abas/menu lateral preservados.

O diálogo de ajuda é independente da ficha comercial: protege fundo/rolagem, trata ESC/Tab em captura e restaura foco/atributos. Não usa a abertura/fechamento do modal de negócio. Rascunhos e arquivos não são coletados ou descartados pela central.

Conteúdo e comportamento estão separados em três novos HTMLs, todos comentados. O app completo tem 24 arquivos. As 275 funções nomeadas de produção têm comentário adjacente verificado.

## Arquivos e preservação

| Grupo | Situação |
| --- | --- |
| LunarisAjuda.html, LunarisAjudaEstilos.html, LunarisAjudaUI.html | Novos: conteúdo, apresentação e comportamento |
| Index.html, Script.html | Integração e migração da ajuda antiga |
| InterfaceFluxo.html, Fluxo.html | Entradas por área/ficha |
| InterfaceFinanceiro.html, FinanceiroCliente.html | Entradas por parcela/encerramento |
| Configuracao.gs | Somente versão 0.3.0 → 0.3.1 |
| Outros 11 .gs | Idênticos por bytes à base |
| GradipTema.html, GradipTemaControle.html, appsscript.json | Idênticos por bytes |
| Esquema 1 | 18 abas/294 campos preservados |

Os 11 .gs idênticos são Boletos, CatalogoOperacional, Codigo, DocumentosEVinculos, Esquema, Financeiro, FluxoOperacional, Inicializacao, Operacoes, Utilitarios e ValidacaoFluxo.

Nenhum contrato de RPC, cálculo comercial/financeiro, configuração de planilha/pasta, permissão, acionador ou diário foi modificado. A integração cliente acrescenta atributos/botões e retira somente os dois listeners da ajuda antiga.

## Evidências executadas

**117 testes locais aprovados**: 98 regressões da versão anterior, 18 da central e um de direcionamento contextual financeiro.

Os novos testes usam o HTML de produção em LinkeDOM, com adaptadores explícitos de foco/visibilidade. Cobrem IDs/destinos, abertura global/contextual, navegação/limpeza, acentos/ordem dos termos, sinônimo apenas em metadados e texto visível, zero resultados, FAQ/ARIA, expansão na busca e restauração, Tab/ESC, fundo/overflow, proteção da ficha, campos/arquivo e ausência de RPC/armazenamento da ajuda.

A regressão de sobreposição executa também Script.html real em DOM simulado. Fechar a ajuda mantém o controlador comercial e o fechamento posterior atua na ficha correta.

Verificação estática aprovada: sintaxe, includes, IDs, destinos/FAQ, tokens existentes, manifesto, dicionário e links locais. Backend e tema comparados por bytes; única exceção de servidor é a constante da versão.

LinkeDOM 0.18.12 é dependência apenas de desenvolvimento, como Playwright. Nenhuma dependência nova é importada pelo Web App.

## Limites da validação

DOM parseado e eventos simulados não são motor de layout nem teste com pessoas. Não foi aprovada acessibilidade visual/contraste renderizado, teclado real, responsividade ou usabilidade.

O roteiro Chromium foi ampliado para ajuda, preservação de campo/anexo, busca/FAQ, ausência de RPC e temas nas cinco larguras GRADIP. Sua execução parou antes de abrir a página por falta do executável padrão. A instalação falhou com download inválido. Uma alternativa Chromium 138 foi obtida, mas encerrou antes de disponibilizar o navegador para os cenários; não constitui teste visual aprovado. Nenhuma captura validada foi gerada.

Não houve instalação/deployment, escrita na base de trabalho, teste de Google Apps Script/Sheets/Drive real ou acionadores. Homologar numa cópia antes de usar a revisão em produção.

## Continuidade

[Guia de atualização](INSTALACAO_AJUDA_0_3_1.md), [arquitetura/conteúdo/fontes](CENTRAL_DE_AJUDA.md), [manual](MANUAL_OPERACAO.md) e [auditoria](AUDITORIA_CODIGO.md).

Ao mudar uma regra do Lunaris, revisar os assuntos/FAQ relacionados. Não transportar regras acadêmicas/contatos ou particularidades do Painel para a operação comercial. Os IDs semânticos de assuntos permanecem estáveis.
