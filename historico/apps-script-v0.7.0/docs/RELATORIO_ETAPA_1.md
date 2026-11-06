# Relatório — etapa 1

> Registro histórico da versão 0.1.0. A pasta appsscript contém agora 0.2.0; para instalar/atualizar use [INSTALACAO_ETAPA_2.md](INSTALACAO_ETAPA_2.md) e consulte o [relatório atual](RELATORIO_ETAPA_2.md).

**App:** 0.1.0. **Esquema:** 1. **Referência de autorização:** mensagem de Caio “então pode mandar bala na etapa 1”, em 07/10/2026, America/Sao_Paulo.

## Resultado entregue

Código completo para preparar as 18 abas e os 294 campos, na ordem do processo, e operar o módulo de boletos sobre IDs estáveis. Inclui cadastro, arquivo, pagamento integral com data/valor efetivos, comprovante opcional por URL, desfazer, histórico, pedidos recuperáveis, menu lateral do Web App, diagnóstico e ajuda.

Os demais módulos têm o esquema preparado. Não há telas ou validações de licitação, empenho, compra, envio, NF e recebimento, nem vínculo operacional de boleto com compra nesta etapa. Os campos correspondentes permanecem vazios até as próximas entregas. Não há automação bancária, emissão de NF ou acionador de e-mail.

## Fontes e compatibilidade

- Documentação do projeto lida no commit `f01882f62c67f55011cf004fdaf4b1d0bcdbcf7d`.
- ZIP original recuperado e confirmado por SHA-256: `097b1bb475609b377795e5d5a2851c43dcc698e22af69098b05822aa1ba0f669`.
- `GradipTema.html` e `GradipTemaControle.html` são cópias exatas do pacote recebido.
- `Index.html` e `Script.html` foram adaptados a partir do pacote; o backend foi dividido em sete arquivos `.gs` para separar esquema, preparação, operações e boletos.
- Não houve nova inspeção ou escrita na planilha real ou na pasta original. Os serviços locais usam apenas dados sintéticos.

## Verificações executadas

`npm test`: **33 testes aprovados**, sem falhas. Node 24.19.0.

| Grupo | Evidências verificadas |
| --- | --- |
| Base e preservação | 18 abas/294 campos; ordem; abas desconhecidas; preservação de A:F/A; lacunas; repetição; lotes com 425 boletos; interrupção na criação e nos IDs |
| Conflitos | Aba incompatível; coluna ocupada/fórmula; título incorreto; IDs duplicados; versão mais nova; mudança simultânea do legado |
| Identidade | Boletos iguais com IDs diferentes; nomes equivalentes preservados; pagamento depois de ordenar linhas; ficha antiga recusada |
| Cadastro/Drive simulado | Um pedido gera um boleto, fornecedor e arquivo; reenvio não duplica; mesmo ID com outros dados é conflito; arquivo original exigido |
| Falhas recuperáveis | Falha após arquivo, linha, histórico e célula de pagamento; consulta do resultado perdido; alterações externas preservadas; arquivo duplicado/alterado exige revisão |
| Pagamento | Data anterior real; nominal e desembolso separados; comprovante; desfazer mantém histórico; versão incrementada uma vez |
| Tipos e acesso | Datas civis em São Paulo/UTC/Tóquio; centavos; texto literal começando com fórmula/apóstrofo; URL HTTPS; identidade, pasta e trava indisponíveis |
| Código cliente em DOM simulado | Total mensal; filtro de cancelados; ID nos cards; HTML escapado; fornecedor por ID; resposta perdida consultada; sucesso preservado quando recarga falha; pendência bloqueia nova intenção |

`npm run check`: sintaxe de GS/JS, includes, IDs HTML, manifesto privado, links locais e correspondência exata do dicionário com o esquema conferidos.

A comparação dos arquivos de tema com o pacote original foi executada por bytes. Os testes não publicam dados comerciais nem os binários do usuário no repositório.

## Verificações não concluídas

O roteiro `npm run test:browser` foi escrito para cadastro, pagamento, busca, recuperação, teclado e tela menor em Chromium. A tentativa não chegou a executar o roteiro: o ambiente não tinha o navegador e o download de instalação retornou arquivo inválido. Portanto **não há aprovação visual, de foco real, de mobile ou de temas em navegador** nesta rodada.

Também não foi executado código no Apps Script real, nem conferidas autorização OAuth, implantação privada, quotas, permissões da pasta, disponibilidade de e-mail da sessão, concorrência real de sessões ou performance sobre a base de trabalho. Serviços simulados não comprovam esses pontos. A homologação de cada um continua necessária numa cópia, conforme [instalação](INSTALACAO_ETAPA_1.md).

## Limites da recuperação

- Não existe transação entre Drive e Sheets. O diário mantém o plano e confere efeitos já aplicados.
- A preparação usa Configuracoes e os IDs preenchidos como checkpoints; não cria uma linha de Operacoes por lote.
- As gravações de negócio usam Operacoes e Historico. Dados que mudaram fora do plano não são sobrescritos por retomada.
- O estado CONCLUIDA indica também histórico concluído. Uma resposta perdida pode ser consultada sem repetir a escrita.
- Arquivo com nome alterado, duplicado ou conteúdo diferente pode exigir revisão manual. Não existe rotina de abandono/cancelamento de pedido nesta versão.
- A identificação do operador exige execução sob suas próprias credenciais. O padrão é privado, sem cadastro de perfis.
- A preparação verifica posições do esquema 1. Colunas não devem ser reordenadas manualmente; linhas podem ser ordenadas integralmente, mantendo todas as colunas juntas.

## Próxima entrega

Homologar a etapa 1 no Google e então avançar para licitações, itens e empenhos, com os cadastros necessários. Antes de validar seus vínculos obrigatórios, decidir o tratamento de empenho sem licitação e de pedido direto/marketplace (P02/P13). A versão atual não cria licitação fictícia para essas entradas.
