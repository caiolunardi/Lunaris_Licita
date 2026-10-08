# Entrada para retomar o projeto

**Projeto:** Lunaris Apps Script — controle de licitações e pós-venda.  
**Data-base:** 07/10/2026, America/Sao_Paulo.  
**Situação:** planejamento documentado; implementação ainda não autorizada nesta rodada.

## Ordem de leitura

1. [CONTEXTO_ATUAL.md](docs/CONTEXTO_ATUAL.md): objetivo, referências e ponto de retomada.
2. [DECISOES_E_PENDENCIAS.md](docs/DECISOES_E_PENDENCIAS.md): distinguir requisitos confirmados de propostas.
3. [ESCOPO_E_SETE_ETAPAS.md](docs/ESCOPO_E_SETE_ETAPAS.md): comportamento operacional.
4. [MODELO_DE_DADOS.md](docs/MODELO_DE_DADOS.md) e [INICIALIZACAO_E_MIGRACAO.md](docs/INICIALIZACAO_E_MIGRACAO.md): estrutura e preservação dos dados.
5. [INTEGRACAO_BOLETOS.md](docs/INTEGRACAO_BOLETOS.md): contrato do módulo existente.
6. [PLANO_DE_IMPLEMENTACAO.md](docs/PLANO_DE_IMPLEMENTACAO.md): escolher a próxima entrega depois da discussão.

## O que já está confirmado

- Apps Script + Sheets como solução simplificada.
- Sete etapas do negócio, de licitação ao recebimento.
- Reaproveitar o controle de boletos existente.
- Usar a planilha informada pelo usuário.
- Criar automaticamente a estrutura necessária na primeira execução.
- Documentar neste repositório antes de criar lógica ou código.

## O que não se deve presumir

- Que o modelo de dados proposto já foi aprovado.
- Que a planilha possui outras abas além das duas observadas.
- Que o app completo existe, foi testado ou implantado.
- Que funcionalidades planejadas no Licita já funcionam nele.
- Que o contexto dos apps GRADIP de graduação corresponde a este sistema comercial.

## Próxima ação

Discutir com Caio as escolhas prioritárias em [DECISOES_E_PENDENCIAS.md](docs/DECISOES_E_PENDENCIAS.md), especialmente vínculo dos boletos, condições de recebimento, identidade visual e formato da proposta comercial. Atualizar a documentação com a decisão antes de implementar a fatia correspondente.

Para conferir rapidamente o pedido completo, ler [REQUISITOS_E_COBERTURA.md](docs/REQUISITOS_E_COBERTURA.md). O desenho das 18 abas é proposta, e a preparação automática da estrutura aprovada é requisito confirmado. Tema individual ficará no navegador; pedido direto/marketplace é a pendência P13.

## Regra de continuidade

Ao concluir cada rodada, atualizar o contexto, as decisões, o plano e o histórico. Registrar arquivos alterados, versão, validações realmente executadas, limitações e próximo passo. Não transformar um plano em funcionalidade concluída apenas porque o documento foi escrito.
