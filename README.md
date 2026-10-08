# Lunaris Apps Script

Planejamento do controle simplificado de vendas ao governo, da licitação ao recebimento, usando Google Apps Script, Google Sheets e Google Drive.

**Estado em 07/10/2026:** documentação inicial para discussão. O aplicativo completo ainda não foi implementado. Existe um módulo de Gestão de Boletos, recebido como referência, que será integrado e preservado.

A prioridade é operar o fluxo real da empresa com menos infraestrutura que o Licita. Este projeto adapta seu domínio operacional; não transporta automaticamente a arquitetura Next.js, Supabase, Gabi ou o produto completo.

## Comece aqui

Leia [START_HERE.md](START_HERE.md) e [o contexto atual](docs/CONTEXTO_ATUAL.md) para retomar em outra conversa.

| Documento | Conteúdo |
| --- | --- |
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

A proposta inicial tem **18 abas ao todo: duas existentes e 16 novas**. Os nomes e campos estão documentados para revisão; ainda não foram criados na planilha.

O tema e os componentes dos apps GRADIP são referências diretas. A revisão complementar registra seus documentos e o contrato de preferência de tema no navegador. A possibilidade de entrada por marketplace permanece documentada como decisão futura, preservando o foco inicial nas sete etapas.

## Limite desta entrega

Foram escritos apenas documentos neste repositório. Não houve implantação, alteração da planilha, criação de abas, instalação de acionadores ou desenvolvimento da lógica do novo app. A próxima atividade é discutir as propostas e fechar as escolhas de implementação.
