# Relatório — etapa 2, fluxo operacional

**App 0.2.0 / esquema 1.** Autorização: Caio, “gostei, ficou bom.. pode implementar a etapa 2 (fluxo operacional)”. Esta entrega cobre o bloco operacional da conversa, correspondente às fases técnicas 2–4: licitação, empenho, compra, envio, NF e integração comercial dos boletos.

## Resultado

| Área | Implementado |
| --- | --- |
| Cadastros | Órgãos e fornecedores, contatos, endereço padrão, edição e ativo |
| Licitação | Processo, decisão, proposta/resultados por item, quantidade ganha, preços, especificações e documentos; margem estimada só com custos completos informados |
| Empenho | Itens ganhos, documentos, endereço, prazo confirmado, alteração justificada, vários empenhos e conferência de quantidades |
| Compra | Fornecedor, custo, frete, condições, itens, comparação com produto comprometido, documentos e vários pedidos |
| Envio | Planejamento, despacho, remessas parciais, rastreio, destino, entrega, aceite, recusa e ocorrência |
| NF de venda | Registro da emissão externa, PDF/XML, itens parciais, apresentação, parcelas e contas a receber; admite NF antes do envio |
| Boletos | Compra opcional no cadastro; vínculo/remoção em boleto existente; mesmo fornecedor; vários boletos por compra; nominal/pagamento preservados |
| Interface | Sidebar habilitada, listas/busca/filtro, fichas com itens e parcelas, documentos, contexto e histórico; temas originais preservados |
| Persistência | Plano único antes dos efeitos, IDs/versionamento, retomada de agregados, upload por nome/hash, conflitos e histórico |

Os documentos principais não são excluídos. Itens sem referências podem ser removidos, preservados no histórico. Parcelas substituídas são canceladas e mantidas. Cancelamentos não eliminam entregas/pagamentos/créditos; dependências incompatíveis são recusadas. Em pendência, novas gravações são bloqueadas e a consolidação do empenho é suspensa.

## Compatibilidade e fontes

Partida: etapa 1 publicada no commit `2e9e26f5e4754fdbb7fc99b8385e324286400228`, com o planejamento já lido. Modelo operacional mantido no esquema 1, sem novas abas ou campos. `Esquema.gs`, preparação e manifesto mantidos; GradipTema/GradipTemaControle permanecem iguais ao pacote recebido, conferidos por bytes. A integração de um boleto existente escreve somente a extensão G:S; preserva A:F, inclusive fórmulas históricas.

A [delimitação anterior ao código](ESCOPO_ETAPA_2.md) registra as escolhas aplicadas. Documentação do Licita orienta o negócio; o app não herda sua infraestrutura. Foram conferidas as referências oficiais Sheet/deleteRow, Utilities/parseDate e comunicação do HTML Service. Não houve nova cópia de dados comerciais ou leitura/escrita na planilha/pasta reais.

## Evidências executadas

`npm test`: **50 testes locais aprovados**, sem falhas: 33 regressões da etapa 1, 11 cenários novos de backend e 6 de cliente operacional em DOM simulado. Node 24.19.0.

| Grupo | Casos exercitados |
| --- | --- |
| Operação completa | Dois itens, ganho/perdido, dois empenhos, dois fornecedores, NF parcial antes do envio, duas parcelas, duas remessas, aceite/recusa e dois boletos da mesma compra |
| Quantidades | Empenho limitado ao ganho, compra limitada ao empenho, envio limitado à compra, faturamento limitado ao empenho; recusa não libera saldo de despacho |
| Consistência | Item ganho e referências corretas, fornecedor do boleto igual ao da compra, total documental/parcelas, preços/especificações comprometidos e alteração de prazo justificada |
| Edição | Versão/revisão antigas recusadas; intervenção externa preservada; itens referenciados não removidos; remoção de item livre; parcelas com recebimentos protegidas |
| Recuperação | Falhas após cabeçalho, item, parcela, arquivo ou histórico; mesmo pedido não duplica entidades, contas, arquivo ou evento; conteúdo diferente com mesmo ID rejeitado |
| Documentos | PDF recuperado após falha; hash diferente recusado; XML ainda não enviado exige reenvio original; não apaga arquivo após falha |
| Boletos | Vínculo/desvínculo preserva A:F e situação financeira; dois boletos não alteram novamente o custo da compra; regressões de pagamento/cadastro mantidas |
| Cliente simulado | Navegação nas cinco áreas e cadastros, seleção filtrada por origem, snapshot/saldo, comparação da especificação, envio de ID/versão/revisão, bloqueio por pendência, links seguros, horário no fuso da base e preparo do upload |

`npm run check`: sintaxe dos arquivos GS/JS, includes, IDs HTML estáticos, manifesto, links e correspondência do esquema com as 18 tabelas/294 campos conferidos. O simulador distingue texto escapado de fórmula para validar escrita literal.

`npm run test:browser` foi tentado. O Chromium/headless shell não existe no ambiente; a execução encerrou antes de abrir a página. O roteiro foi atualizado para navegação/cadastros/licitacão/empenho, além dos boletos, mas **não há aprovação visual ou de navegador real**. Não há capturas aprovadas.

## Limites e próximos passos

A homologação no Apps Script, Google Sheets e Drive reais permanece pendente: OAuth, sessão, permissões, fuso, quotas, tempo sobre a base comercial, implantação privada, comportamento visual, celular e foco real precisam da cópia de testes. A planilha real não foi alterada nem o projeto real atualizado por esta entrega.

A aplicação lê tabelas em memória e prioriza uma operação pequena. Os limites são 40 itens/24 parcelas e planos de até 45.000 caracteres; grandes volumes exigirão medição e leitura incremental. Sheets/Drive não oferecem transação conjunta; o diário mantém efeitos recuperáveis e expõe conflitos, sem forçar dados alterados manualmente.

Não foram implementados: remessa específica de troca/devolução, NF multiempenho, entrada direta/marketplace, geração de proposta ou emissão fiscal, crédito/estorno/encerramento financeiro, conciliação bancária, alertas externos ou configuração multiusuário. A pasta de documentos é configurável pela linha PastaDocumentosID, com fallback para a pasta existente; não há seletor administrativo de pastas na tela.

A etapa 3 deve entregar recebimentos parciais, retenções confirmadas, estornos, saldos, visão geral e acabamento. Instalação/roteiro da versão atual: [INSTALACAO_ETAPA_2.md](INSTALACAO_ETAPA_2.md).
