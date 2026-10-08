# Lunaris Apps Script

Controle simplificado de vendas ao governo, da licitação ao recebimento, usando Google Apps Script, Google Sheets e Google Drive.

**Versão 0.2.1 — etapa 2 implementada:** licitação, empenho, compra, envio e NF, com cadastros, parcelas e integração dos boletos. Código/documentação publicados para atualização. A etapa 3 cobrirá recebimentos e visão geral. A planilha e o projeto Google reais não foram alterados nesta entrega.

A prioridade é operar o fluxo real da empresa com menos infraestrutura que o Licita. Este projeto adapta seu domínio operacional; não transporta automaticamente a arquitetura Next.js, Supabase, Gabi ou o produto completo.

A revisão 0.2.1 adiciona escolha entre abas/menu lateral, preferência individual e orientações mais claras. Veja [a revisão de navegação e UX](docs/RELATORIO_UX_0_2_1.md).

## Comece aqui

Para instalar ou atualizar, leia [INSTALACAO_ETAPA_2.md](docs/INSTALACAO_ETAPA_2.md). Código completo em [appsscript](appsscript) e evidências/limites em [RELATORIO_ETAPA_2.md](docs/RELATORIO_ETAPA_2.md). Para continuar o desenvolvimento, leia [START_HERE.md](START_HERE.md) e [o contexto atual](docs/CONTEXTO_ATUAL.md).

| Documento | Conteúdo |
| --- | --- |
| [Escopo da etapa 2](docs/ESCOPO_ETAPA_2.md) | Escolhas do fluxo operacional e critérios de aceite |
| [Requisitos e cobertura](docs/REQUISITOS_E_COBERTURA.md) | Onde está documentado cada pedido e o que será discutido antes de implementar |
| [Escopo e sete etapas](docs/ESCOPO_E_SETE_ETAPAS.md) | Funcionalidades, relações, estados e exceções do fluxo |
| [Modelo de dados](docs/MODELO_DE_DADOS.md) | Abas, campos, tipos e relacionamentos propostos |
| [Inicialização e migração](docs/INICIALIZACAO_E_MIGRACAO.md) | Preparação automática da planilha existente no primeiro uso |
| [Integração dos boletos](docs/INTEGRACAO_BOLETOS.md) | Compatibilidade com o app recebido e seus dados |
| [Interface e ajuda](docs/INTERFACE_E_AJUDA.md) | Organização das telas, estilo, guias e FAQ |
| [Plano de implementação](docs/PLANO_DE_IMPLEMENTACAO.md) | Entregas graduais após discussão |
| [Validação e homologação](docs/VALIDACAO_E_HOMOLOGACAO.md) | Critérios verificáveis antes do uso |
| [Decisões e pendências](docs/DECISOES_E_PENDENCIAS.md) | Requisitos confirmados e escolhas ainda propostas |
| [Fontes e rastreabilidade](docs/FONTES_E_RASTREABILIDADE.md) | Referências efetivamente consultadas |
| [Histórico](CHANGELOG.md) | Evolução do planejamento e, futuramente, do app |

## Fluxo solicitado

1. Licitação.
2. Empenho.
3. Compra.
4. Envio.
5. Nota fiscal.
6. Boleto do fornecedor.
7. Acompanhamento do recebimento na conta.

Essas são sete áreas de acompanhamento. Boletos podem surgir na compra, e a nota pode existir antes do envio: a interface não deve impor uma sequência cronológica artificial.

## Base de dados existente

Planilha **Boletos**, ID `1S4cBLHNpPPLmTJqZ0pBLvTIfBQeIjKwY-5p8i58-Gwk`.

A leitura realizada encontrou as abas **Boletos** e **Fornecedores**. O requisito confirmado é que o futuro script, no primeiro uso, crie automaticamente todas as abas e campos necessários às sete etapas, preservando os dados atuais.

O esquema 1 prepara **18 abas ao todo: duas existentes e 16 novas**, com 294 campos. A preparação foi verificada em serviços simulados e preserva as colunas históricas. Ainda não foi executada na planilha real.

O tema e os componentes dos apps GRADIP são referências diretas. A revisão complementar registra seus documentos e o contrato de preferência de tema no navegador. A possibilidade de entrada por marketplace permanece documentada como decisão futura, preservando o foco inicial nas sete etapas.

## Limite desta entrega

A versão atual prepara a base e habilita as áreas operacionais e boletos, com escolha entre abas e menu lateral. Confere quantidades parciais, documentos/parcelas e alterações de fichas. Mantém diário recuperável, histórico e o tema recebido. Passaram 60 testes locais e as verificações estáticas. A conferência visual em navegador e a homologação no Google estão pendentes. Não houve implantação, escrita na base real ou instalação de acionadores.
