# Lunaris Apps Script

Controle simplificado de vendas ao governo, da licitação ao recebimento, com Google Apps Script, Google Sheets e Google Drive.

**Versão 0.7.0 — contas mensais recorrentes, mesmo sem boleto.** Internet, aluguel e outras despesas podem repetir todo mês. Cada competência entra uma vez nos compromissos, nos pagamentos e nos lembretes existentes. Valor futuro e término podem ser gerenciados na mesma tela. Sete áreas, calculadora, temas, observações e comprovantes preservados.

## Comece aqui

Siga [Contas recorrentes 0.7.0](docs/CONTAS_RECORRENTES_0_7_0.md): três fontes novos, doze atualizados, preparação automática para esquema 4 e nova versão da implantação. O manifesto/acionador de notificações permanecem os mesmos. A publicação no GitHub não atualiza o projeto Google nem migra a planilha real.

| Documento | Conteúdo |
| --- | --- |
| [Contas mensais 0.7.0](docs/CONTAS_RECORRENTES_0_7_0.md) | Cadastro sem boleto, repetição, gestão, totais, migração e evidências |
| [Próximos boletos 0.6.1](docs/NOTIFICACOES_BOLETOS_0_6_1.md) | Quantidade configurável, futuras sem limite de data, prévia e atualização de cinco fontes |
| [Notificações 0.6.0](docs/NOTIFICACOES_BOLETOS_0_6_0.md) | Configuração, resumo com três grupos, agendamento, diário, testes e instalação |
| [Arrastar/soltar 0.5.3](docs/ARRASTAR_COMPROVANTE_0_5_3.md) | Anexo no modal, validação, rascunho e atualização |
| [Comprovantes 0.5.2](docs/COMPROVANTES_BOLETOS_0_5_2.md) | Upload, vínculo/pasta do boleto, recuperação e instalação |
| [Observações 0.5.1](docs/OBSERVACOES_BOLETOS_0_5_1.md) | Anotações/códigos, edição posterior, testes e atualização |
| [Boletos e outras contas](docs/BOLETOS_DIVERSOS.md) | Cadastro, categorias, filtros e regras financeiras |
| [Instalação 0.5.0](docs/INSTALACAO_BOLETOS_0_5_0.md) | Arquivos, migração, teste em cópia e implantação Google |
| [Relatório 0.5.0](docs/RELATORIO_BOLETOS_0_5_0.md) | Evidências, regressões e limites |
| [Manual de operação](docs/MANUAL_OPERACAO.md) | Uso das sete áreas, outras contas e calculadora |
| [Entrada para continuar](START_HERE.md) | Ordem de leitura e próximos passos |
| [Contexto atual](docs/CONTEXTO_ATUAL.md) | Negócio, versões, autorizações e decisões |
| [Modelo de dados](docs/MODELO_DE_DADOS.md) | 20 tabelas/338 campos centrais e relacionamentos |
| [Inicialização e migração](docs/INICIALIZACAO_E_MIGRACAO.md) | Preparação automática preservadora |
| [Integração dos boletos](docs/INTEGRACAO_BOLETOS.md) | Legado e contrato financeiro |
| [Calculadora de preços](docs/CALCULADORA_DE_PRECOS.md) | Matemática, precisão, cinco objetivos e histórico |
| [Central de Ajuda](docs/CENTRAL_DE_AJUDA.md) | Guias, busca, FAQ e entradas contextuais GRADIP |
| [Interface e ajuda](docs/INTERFACE_E_AJUDA.md) | Navegação, temas, formulário e apresentação |
| [Auditoria do código](docs/AUDITORIA_CODIGO.md) | Responsabilidades dos fontes e verificação |
| [Requisitos e cobertura](docs/REQUISITOS_E_COBERTURA.md) | Rastreabilidade dos pedidos |
| [Escopo e sete etapas](docs/ESCOPO_E_SETE_ETAPAS.md) | Plano operacional original |
| [Plano de implementação](docs/PLANO_DE_IMPLEMENTACAO.md) | Entregas e fases técnicas |
| [Validação e homologação](docs/VALIDACAO_E_HOMOLOGACAO.md) | Testes locais e ensaio no Google |
| [Decisões e pendências](docs/DECISOES_E_PENDENCIAS.md) | Escolhas aplicadas e extensões |
| [Fontes](docs/FONTES_E_RASTREABILIDADE.md) | Referências consultadas |
| [Histórico](CHANGELOG.md) | Evolução documental e do app |

## Fluxo

1. Licitação e resultado por produto.
2. Empenho e demanda confirmada.
3. Compra e fornecedores.
4. Envio, aceite/recusa e ocorrências.
5. Nota fiscal externa, apresentação e parcelas.
6. Boletos de fornecedores, outras contas e pagamento efetivo.
7. Recebimentos, retenção confirmada e estorno de registro.

Boleto pode surgir na compra e NF pode existir antes do despacho. Visão geral reúne prazos, saldos, documentos e encerramento/reabertura. Contas gerais são acompanhadas sem exigir uma licitação ou alterar o custo dos produtos.

## Base e entrega

Planilha ID 1S4cBLHNpPPLmTJqZ0pBLvTIfBQeIjKwY-5p8i58-Gwk. **App 0.7.0 / esquema 4 / cálculo 1: 20 tabelas centrais/338 campos + diário auxiliar/12 campos; 21 abas e 36 arquivos Apps Script** (16 GS, 19 HTML e manifesto). A migração 3 → 4 conserva A:W, acrescenta X:Y e ContasRecorrentes. Versões 1/2 também podem preparar, após concluir pedidos antigos.

Contas avulsas/recorrentes DIVERSO podem ficar sem arquivo; fornecedor continua exigindo boleto. Comprovante individual usa a coluna L/pasta existente e identifica o título pelo ID; sem original, usa a pasta de boletos configurada. Observações são individuais na coluna J, com até 4.000 caracteres; no cadastro recorrente, texto/arquivo pertencem somente ao primeiro mês.

**251 testes e verificação estática aprovados**, incluindo 24 cenários novos de recorrências; Chromium das sete áreas, contas diversas, recorrências, notificações e comprovantes aprovado. [Evidências e fontes para instalar](docs/CONTAS_RECORRENTES_0_7_0.md). Código/testes comentados; serviços sintéticos não substituem homologação Google.

Nenhuma alteração real da planilha/Drive, envio adicional ou instalação Apps Script nesta revisão. A migração ocorrerá com o código novo instalado. Horários/dias/destinatários existentes são preservados. A publicação no GitHub não atualiza a implantação Google automaticamente.

Saldo comercial, custo dos produtos, compromissos por vencimento e desembolso efetivo são separados. O app não consulta banco, emite NF ou executa pagamento. Marketplace, documentos multiempenho, pagamento parcial de boleto, outras periodicidades e remessa de substituição permanecem extensões.
