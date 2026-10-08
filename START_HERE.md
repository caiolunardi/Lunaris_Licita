# Entrada para retomar o projeto

**Projeto:** Lunaris Apps Script — controle de licitações e pós-venda.  
**Versão:** app 0.3.1; esquema 1.  
**Situação:** três blocos de código entregues; 117 testes locais aprovados. Homologação e implantação Google pendentes nesta entrega.

## Ler primeiro

1. [CONTEXTO_ATUAL.md](docs/CONTEXTO_ATUAL.md): negócio, autorizações e ponto de retomada.
2. [RELATORIO_AJUDA_0_3_1.md](docs/RELATORIO_AJUDA_0_3_1.md) e [CENTRAL_DE_AJUDA.md](docs/CENTRAL_DE_AJUDA.md): revisão atual, referência GRADIP e arquitetura.
3. [INSTALACAO_AJUDA_0_3_1.md](docs/INSTALACAO_AJUDA_0_3_1.md): três HTMLs novos, sete atualizados e 24 arquivos no projeto completo.
4. [MANUAL_OPERACAO.md](docs/MANUAL_OPERACAO.md): operação das sete áreas.
5. [AUDITORIA_CODIGO.md](docs/AUDITORIA_CODIGO.md): mapa dos fontes comentados, contratos e JSONs.
6. [ESCOPO_ETAPA_3.md](docs/ESCOPO_ETAPA_3.md) e [DECISOES_E_PENDENCIAS.md](docs/DECISOES_E_PENDENCIAS.md): escolhas atuais e extensões.
7. [MODELO_DE_DADOS.md](docs/MODELO_DE_DADOS.md), [INICIALIZACAO_E_MIGRACAO.md](docs/INICIALIZACAO_E_MIGRACAO.md) e [PLANO_DE_IMPLEMENTACAO.md](docs/PLANO_DE_IMPLEMENTACAO.md): base e fases.

Relatórios das etapas 1, 2 e revisão 0.2.1 conservam evidências históricas. Para instalar, use o guia 0.3.1. Para as regras financeiras, leia também [RELATORIO_ETAPA_3.md](docs/RELATORIO_ETAPA_3.md).

## O que existe

- Esquema 1: 18 abas/294 campos, preparação preservadora em lotes e IDs estáveis.
- Código completo em [appsscript](appsscript): 12 .gs, 11 .html e manifesto; sem dependências externas de produção.
- Cadastros, licitações/resultados, empenhos, compras, envios, NF externa e parcelas.
- Quantidades parciais, documentos recuperáveis e integração dos boletos, sem duplicar custo.
- Área 7: créditos parciais, retenção confirmada, estorno integral, comprovantes, vencimento e cobrança interna.
- Consolidação, Visão geral, alertas locais e encerramento/reabertura. Demanda empenhada é a base do fechamento; ganho ainda sem empenho é aviso explícito.
- Diário por pedido/hash, versões/revisões, fontes protegidas na retomada e histórico.
- Navegação por abas/menu lateral, escolha local e tema recebido. Central GRADIP com 13 seções/17 FAQs, busca local, guias e problemas. Sobreposição da ajuda conserva a ficha e o arquivo.
- Todos os fontes de produção/testes comentados; 275 funções nomeadas de produção verificadas.
- 117 testes locais aprovados e verificação estática.

## Limites conhecidos

- Google real, layout/teclado/celular e teste com usuários pendentes. Não presumir instalação/migração pela publicação no GitHub.
- Navegador de teste não executou; tentativa de download do binário inválida. DOM simulado não comprova layout.
- Empenho vinculado a licitação/itens ganhos; compra/envio/NF pertencem a um empenho. Marketplace, multiempenho, proposta gerada, emissão fiscal, substituição/devolução, pagamento parcial de boleto e integração bancária são extensões.
- Estorno retifica o registro inteiro no período original; não representa devolução bancária. Retenção prevista não liquida saldo.
- Indicadores não são saldo bancário conciliado ou lucro final. Legado sem valor/data efetivos não é preenchido por inferência.
- PastaDocumentosID configurável; vazia usa a pasta existente de boletos.
- Limites: 40 itens, 24 parcelas, plano até 45.000 caracteres; leituras em memória.
- Pendência bloqueia novas gravações e suspende totais. Sem abandono automático ou limpeza de arquivo órfão.
- Trava vale para o mesmo projeto; manter um único escritor. Sidebar entregue é do Web App.

## Próximo passo

Homologar 0.3.1 numa cópia do Google, nos dois visuais, com percurso completo e comparação dos registros/histórico/diário. Registrar configuração e resultados reais antes da transição de produção.

Caio autorizou a etapa 3, exigiu comentários e pediu implementar o padrão de ajuda/guia/FAQ do GRADIP. Não pedir novamente autorização para concluir/corrigir essa entrega. Atualizar contexto, decisões, plano e changelog a cada rodada; distinguir publicação, testes simulados, homologação e implantação.
