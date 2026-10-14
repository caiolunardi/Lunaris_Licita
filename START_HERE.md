# Entrada para retomar o projeto

**Projeto:** Lunaris Apps Script — licitações, pós-venda e contas.  
**Versão:** app 0.5.3; esquema 3; cálculo 1.  
**Situação:** comprovantes por arquivo, junto ao boleto na mesma pasta e vinculados por ID; fornecedores e outras contas na mesma tela, com categoria/beneficiário/descrição/observações, filtros e discriminação financeira. Sete áreas, calculadora/histórico, ajuda e visual anterior preservados. 207 testes locais aprovados; roteiros de comprovantes/sete áreas aprovados nesta revisão. Implantação Google desta revisão pendente.

## Ler primeiro

1. [CONTEXTO_ATUAL.md](docs/CONTEXTO_ATUAL.md): pedido, autorizações e ponto de retomada.
2. [Arrastar/soltar 0.5.3](docs/ARRASTAR_COMPROVANTE_0_5_3.md): três arquivos atualizados e validação do modal. [Comprovantes 0.5.2](docs/COMPROVANTES_BOLETOS_0_5_2.md): entrega atual, seis arquivos, pasta/link e testes. [Observações 0.5.1](docs/OBSERVACOES_BOLETOS_0_5_1.md): atualização atual, seis arquivos e edição das notas. [BOLETOS_DIVERSOS.md](docs/BOLETOS_DIVERSOS.md) e [RELATORIO_BOLETOS_0_5_0.md](docs/RELATORIO_BOLETOS_0_5_0.md): contrato, entrega, testes e limites.
3. [INSTALACAO_BOLETOS_0_5_0.md](docs/INSTALACAO_BOLETOS_0_5_0.md): 12 fontes atualizados desde 0.4.2, preparação 1/2 → 3 e implantação.
4. [MANUAL_OPERACAO.md](docs/MANUAL_OPERACAO.md): cadastro de outras contas e operação das sete áreas.
5. [MODELO_DE_DADOS.md](docs/MODELO_DE_DADOS.md) e [INICIALIZACAO_E_MIGRACAO.md](docs/INICIALIZACAO_E_MIGRACAO.md): 19 abas/324 campos e preservação.
6. [AUDITORIA_CODIGO.md](docs/AUDITORIA_CODIGO.md), [DECISOES_E_PENDENCIAS.md](docs/DECISOES_E_PENDENCIAS.md) e [PLANO_DE_IMPLEMENTACAO.md](docs/PLANO_DE_IMPLEMENTACAO.md): código comentado, escolhas e extensões.
7. [CALCULADORA_DE_PRECOS.md](docs/CALCULADORA_DE_PRECOS.md), [CENTRAL_DE_AJUDA.md](docs/CENTRAL_DE_AJUDA.md) e relatórios anteriores: contratos preservados e evidências históricas.

## O que existe

- 14 .gs, 15 .html e manifesto em [appsscript](appsscript); sem dependência externa de produção.
- Preparação preservadora em lotes, IDs estáveis, controle de revisão e diário/hash/retomada.
- Cadastros, licitações/resultados, empenhos, compras, envios, NF externa e parcelas.
- Fornecedor ou Outra conta no boleto; nove categorias, anexo obrigatório e descrição opcional. A pagar/Pagos compartilhados com filtros/busca e total filtrado explícito.
- Observações multilinha opcionais (J), com zeros/quebras preservados, busca e edição por ID/revisão/histórico em boletos abertos/pagos.
- Comprovante escolhido por botão/teclado ou arrastar/soltar na área tracejada; um PDF/imagem até 10 MB, mesma validação e rascunho.
- Upload de comprovante em aberto/pago, junto ao arquivo original e por BoletoID; envio isolado ou na quitação. Substituição/histórico e recuperação; desfazer conserva o documento.
- Pagamento efetivo integral, comprovante opcional e desfazer por ID/revisão. Conta geral não admite fornecedor/compra.
- Recebimentos parciais, retenção confirmada, estorno integral, vencimento, cobrança interna e encerramento/reabertura.
- Visão geral com todos os títulos/pagamentos conhecidos e valores separados por tipo; conta geral não entra no custo/margem/fechamento das vendas.
- Abas/menu lateral e Claro/Escuro/Sistema por preferência local; 13 ícones, brilho, elevação e movimento reduzido.
- Central GRADIP: 14 seções/19 FAQs, busca local, guias e problemas; ajuda conserva ficha/arquivo.
- Calculadora com cinco objetivos e histórico append-only; motor matemático 1, fonte cliente gerada, modal fechado somente pelo X.
- Fontes/testes comentados; 207 testes e estática aprovados, com comprovantes/sete áreas em Chromium nesta revisão. Calculadora e contas/observações aprovadas na 0.5.2.

## Próximo passo e limites

Aplicar os três fontes da revisão 0.5.3 sobre 0.5.2; sem nova migração. Para instalação anterior, instalar o conjunto atual numa cópia, preparar esquema 3 e homologar no Google conforme o guia. Resolver pedidos pendentes usando a versão anterior antes da migração. Aplicar à operação e atualizar a implantação existente, preservando autenticação/IDs/pastas. Registrar versão da implantação e resultados. O estado real da planilha não foi reconferido nesta rodada.

Não há recorrência automática ou reclassificação/edição dos dados comerciais de conta; a edição de observações está entregue. Permanecem extensões: pagamento parcial de boleto, integração bancária, emissão fiscal, multiempenho ou remessa de troca. Legado sem tipo permanece fornecedor; sem inferência de valor/data de pagamento. Cópia da planilha não copia documentos do Drive.

Caio autorizou upload/vínculo/pasta de comprovante e acrescentar observações por boleto e implementar/documentar boletos diversos na tela existente. Não solicitar novamente aprovação para concluir esta entrega. A publicação no GitHub e os testes sintéticos não comprovam implantação Google. Atualizar contexto, decisões, plano e changelog em cada rodada.
