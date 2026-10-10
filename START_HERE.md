# Entrada para retomar o projeto

**Projeto:** Lunaris Apps Script — controle de licitações e pós-venda.  
**Versão:** app 0.4.2; esquema 2; cálculo 1.
**Situação:** navegação com ícones prontos, brilho e elevação; sete áreas, ajuda e calculadora com histórico implementadas; 136 testes locais aprovados. CotacoesPrecos criada na base real. Esta revisão não foi aplicada ao projeto Google pelo agente.

## Ler primeiro

1. [CONTEXTO_ATUAL.md](docs/CONTEXTO_ATUAL.md): negócio, autorizações e ponto de retomada.
2. [CALCULADORA_DE_PRECOS.md](docs/CALCULADORA_DE_PRECOS.md) e [RELATORIO_CALCULADORA_0_4_0.md](docs/RELATORIO_CALCULADORA_0_4_0.md): contrato publicado antes do código, resultado e testes reais da entrega.
3. [INSTALACAO_CALCULADORA_0_4_0.md](docs/INSTALACAO_CALCULADORA_0_4_0.md): seis arquivos novos, oito atualizados, 30 arquivos completos e migração 1 → 2.
4. [MANUAL_OPERACAO.md](docs/MANUAL_OPERACAO.md): operação das sete áreas.
5. [AUDITORIA_CODIGO.md](docs/AUDITORIA_CODIGO.md): mapa dos fontes comentados, contratos e JSONs.
6. [ESCOPO_ETAPA_3.md](docs/ESCOPO_ETAPA_3.md) e [DECISOES_E_PENDENCIAS.md](docs/DECISOES_E_PENDENCIAS.md): escolhas atuais e extensões.
7. [MODELO_DE_DADOS.md](docs/MODELO_DE_DADOS.md), [INICIALIZACAO_E_MIGRACAO.md](docs/INICIALIZACAO_E_MIGRACAO.md) e [PLANO_DE_IMPLEMENTACAO.md](docs/PLANO_DE_IMPLEMENTACAO.md): base e fases.

Leia primeiro [a revisão visual 0.4.2](docs/REFINO_NAVEGACAO_0_4_2.md): substituir Index.html e ajustar APP_VERSAO, preservando configurações. A [correção 0.4.1](docs/CORRECAO_PRECIFICACAO_0_4_1.md) conserva a causa e a atualização dos dois motores. Relatórios anteriores conservam evidências históricas. Para instalar a entrega completa, use o guia 0.4.0 com os fontes atuais. Para a ajuda, leia [CENTRAL_DE_AJUDA.md](docs/CENTRAL_DE_AJUDA.md); para as regras financeiras, [RELATORIO_ETAPA_3.md](docs/RELATORIO_ETAPA_3.md).

## O que existe

- Esquema 2: 19 abas/320 campos, preparação preservadora em lotes, migração aditiva e IDs estáveis.
- Código completo em [appsscript](appsscript): 14 .gs, 15 .html e manifesto; sem dependências externas de produção.
- Cadastros, licitações/resultados, empenhos, compras, envios, NF externa e parcelas.
- Quantidades parciais, documentos recuperáveis e integração dos boletos, sem duplicar custo.
- Área 7: créditos parciais, retenção confirmada, estorno integral, comprovantes, vencimento e cobrança interna.
- Consolidação, Visão geral, alertas locais e encerramento/reabertura. Demanda empenhada é a base do fechamento; ganho ainda sem empenho é aviso explícito.
- Diário por pedido/hash, versões/revisões, fontes protegidas na retomada e histórico.
- Navegação por abas/menu lateral, escolha local e tema recebido. Central GRADIP com 14 seções/17 FAQs, busca local, guias e problemas. Sobreposição da ajuda conserva a ficha e o arquivo.
- 13 ícones prontos no HTML, elevação/brilho com mouse e foco destacado; respeito a movimento reduzido e rolagem das abas no celular.
- Calculadora com cinco objetivos, custos por unidade/total, compra/venda separadas e centavos conciliados; modal só fecha pelo X.
- Histórico append-only em CotacoesPrecos, busca/paginação, consulta do snapshot e reutilização com origem; recuperação comum de pedidos.
- Todos os fontes de produção/testes comentados; motor cliente gerado da fonte do servidor e correspondência verificada.
- 136 testes locais aprovados e verificação estática com perfil ES2019 dos motores; roteiro Chromium da calculadora aprovado novamente na 0.4.1, com evidências históricas da entrega no relatório 0.4.0.

## Limites conhecidos

- Implantação Google e teste com usuários pendentes. Não presumir instalação/migração pela publicação no GitHub; somente a aba adicional foi criada/conferida na base real.
- Empenho vinculado a licitação/itens ganhos; compra/envio/NF pertencem a um empenho. Marketplace, multiempenho, proposta gerada, emissão fiscal, substituição/devolução, pagamento parcial de boleto e integração bancária são extensões.
- Estorno retifica o registro inteiro no período original; não representa devolução bancária. Retenção prevista não liquida saldo.
- Indicadores não são saldo bancário conciliado ou lucro final. Legado sem valor/data efetivos não é preenchido por inferência.
- PastaDocumentosID configurável; vazia usa a pasta existente de boletos.
- Limites: 40 itens, 24 parcelas, plano até 45.000 caracteres; leituras em memória.
- Pendência bloqueia novas gravações e suspende totais. Sem abandono automático ou limpeza de arquivo órfão.
- Trava vale para o mesmo projeto; manter um único escritor. Sidebar entregue é do Web App.

## Próximo passo

Aplicar o visual 0.4.2 no editor e atualizar a implantação. Para a instalação inicial, preparar/publicar conforme o guia completo e homologar numa cópia do Google, nos dois visuais, incluindo calculadora, histórico e recuperação. Registrar ID do projeto/versão de implantação e resultados. O estado atual da preparação real não foi reconferido nesta rodada.

Caio autorizou a implementação/documentação da calculadora e a criação da aba de cotações; delegou a matemática e exigiu fechamento somente pelo X. Não pedir novamente autorização para concluir/corrigir essa entrega. Atualizar contexto, decisões, plano e changelog a cada rodada; distinguir publicação, testes simulados, criação da aba real e implantação.

