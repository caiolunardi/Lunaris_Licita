# Entrada para retomar o projeto

**Projeto:** Lunaris Apps Script — controle de licitações e pós-venda.  
**Versão:** app 0.1.0; esquema 1.  
**Situação:** etapa 1 implementada e publicada, com testes locais; ainda não implantada no Google.

## Ler primeiro

1. [CONTEXTO_ATUAL.md](docs/CONTEXTO_ATUAL.md): negócio e ponto de retomada.
2. [RELATORIO_ETAPA_1.md](docs/RELATORIO_ETAPA_1.md): escopo concluído, evidências e limites.
3. [INSTALACAO_ETAPA_1.md](docs/INSTALACAO_ETAPA_1.md): arquivos completos e transição.
4. [DECISOES_E_PENDENCIAS.md](docs/DECISOES_E_PENDENCIAS.md): escolhas da entrega e decisões futuras.
5. [MODELO_DE_DADOS.md](docs/MODELO_DE_DADOS.md) e [INICIALIZACAO_E_MIGRACAO.md](docs/INICIALIZACAO_E_MIGRACAO.md): esquema e preservação.
6. [PLANO_DE_IMPLEMENTACAO.md](docs/PLANO_DE_IMPLEMENTACAO.md): próximas entregas.

## O que já existe

- Sete etapas documentadas e 18 abas/294 campos no esquema 1.
- Código em [appsscript](appsscript), sem bibliotecas externas de produção.
- Preparação em lotes, preservação do legado e IDs estáveis.
- Boletos: cadastro, upload, A pagar/Pagos, busca, pagamento com data/valor efetivos, comprovante opcional por URL e desfazer.
- Diário com pedido único, consulta, retomada, histórico e revisão de conflitos.
- Menu lateral do Web App com as sete etapas; boletos é a tela disponível nesta entrega.
- Tema recebido preservado e preferência individual no navegador.
- 33 testes locais aprovados e verificação estática dos arquivos.

## O que não está concluído

- Homologação em Apps Script/Sheets/Drive reais e inspeção visual em navegador.
- Implantação na base de Caio; não assumir que as 18 abas já existem nela.
- Telas/regras de licitação, empenho, compra, envio, NF e recebimento.
- Vínculo operacional de boleto com compra, alertas, emissão fiscal ou integração bancária.
- Navegação auxiliar na própria planilha; a sidebar entregue é do Web App.
- Definição de pedido direto/marketplace, exceções de documentos e acesso multiusuário.

## Próximo passo

Homologar a etapa 1 em uma cópia usando o roteiro de instalação. Depois avançar para os cadastros, licitações e empenhos da fase 2. Resolver P02/P13 antes de impor origem de licitação/empenho aos registros comerciais. Não transportar escolhas de infraestrutura do Licita para este app.

Caio autorizou a etapa 1 com “então pode mandar bala na etapa 1”. Não é necessário pedir novamente permissão para corrigir ou concluir essa entrega. Uma nova fase e uma implantação real devem ser tratadas conforme o pedido vigente.

Ao concluir cada rodada, atualizar contexto, decisões, plano e changelog. Distinguir código publicado, testes simulados, homologação e implantação real.
