# Entrada para retomar o projeto

**Projeto:** Lunaris Apps Script — controle de licitações e pós-venda.  
**Versão:** app 0.2.1; esquema 1.  
**Situação:** etapas 1 e 2 implementadas, com testes locais; implantação/homologação no Google não realizadas por esta entrega.

## Ler primeiro

1. [CONTEXTO_ATUAL.md](docs/CONTEXTO_ATUAL.md): negócio e ponto de retomada.
2. [RELATORIO_UX_0_2_1.md](docs/RELATORIO_UX_0_2_1.md): preferência visual, clareza e atualização da revisão.
3. [RELATORIO_ETAPA_2.md](docs/RELATORIO_ETAPA_2.md): entrega, evidências e limites.
4. [INSTALACAO_ETAPA_2.md](docs/INSTALACAO_ETAPA_2.md): arquivos completos e atualização.
5. [ESCOPO_ETAPA_2.md](docs/ESCOPO_ETAPA_2.md) e [DECISOES_E_PENDENCIAS.md](docs/DECISOES_E_PENDENCIAS.md): escolhas aplicadas e exceções futuras.
6. [MODELO_DE_DADOS.md](docs/MODELO_DE_DADOS.md) e [INICIALIZACAO_E_MIGRACAO.md](docs/INICIALIZACAO_E_MIGRACAO.md): esquema e preservação.
7. [PLANO_DE_IMPLEMENTACAO.md](docs/PLANO_DE_IMPLEMENTACAO.md): mapeamento de blocos e trabalho restante.

## O que já existe

- Sete áreas documentadas; esquema 1 com 18 abas/294 campos, preparação preservadora em lotes e IDs estáveis.
- Código completo em [appsscript](appsscript), sem dependências externas de produção.
- Órgãos/fornecedores; licitações e resultados por item; empenhos; compras; envios; NF externa, apresentação, parcelas e contas a receber.
- Quantidades parciais e limites de saldo, produto/endereço no documento, prazos informados e alterações justificadas.
- Boletos: cadastro/upload, A pagar/Pagos, busca, pagamento efetivo e desfazer, compra opcional e vínculo de boleto existente.
- Gravações por pedido único, versões/revisões, consulta/retomada, histórico, anexos PDF/imagem/XML recuperáveis e conflitos preservados.
- Navegação do Web App por abas/menu lateral, escolha local, fichas orientadas, contexto/histórico e tema original.
- A revisão técnica não equivale a teste de usabilidade com usuários leigos; conferência real pendente.
- 60 testes locais aprovados e verificação estática; browser real indisponível nesta rodada.

## Limites conhecidos

- Homologação visual/teclado/celular e Apps Script/Sheets/Drive reais pendentes. Não assumir que a base já foi migrada ou o projeto instalado apenas porque o código existe no GitHub.
- Recebimentos, estornos, retenção confirmada, painel e encerramento ficam na etapa 3.
- Remessa de troca/devolução, NF multiempenho, origem direta/marketplace, proposta gerada, emissão fiscal, conciliação bancária e alertas externos não implementados.
- Empenho tem licitação e itens ganhos; compra/envio/NF pertencem a um empenho. Essas são escolhas aplicadas ao escopo autorizado, sem resposta explícita do usuário a cada pendência histórica.
- PastaDocumentosID é configurável na aba Configuracoes; vazia usa a pasta existente de boletos.
- Limites: 40 itens, 24 parcelas, plano JSON até 45.000 caracteres. Leitura em memória; medir volumes maiores antes de ampliar.
- Uma pendência bloqueia novas gravações; não há abandono automático de pedido ou exclusão de arquivo órfão.
- Sidebar entregue é do Web App; não instala navegação no editor Sheets.

## Próximo passo

Instalar/homologar a versão 0.2.1 numa cópia e registrar resultados reais. Preparar a etapa 3 (financeiro/acabamento) quando autorizada, preservando o esquema e os contratos de gravação. Resolver regras de recebimentos/encerramento e distinguir saldo comercial de saldo bancário.

Caio autorizou a etapa 2 com “pode implementar a etapa 2 (fluxo operacional)”. Não pedir novamente autorização para corrigir ou concluir essa entrega. Ao concluir cada rodada, atualizar contexto, decisões, plano e changelog. Distinguir código publicado, testes simulados, homologação e implantação real.
