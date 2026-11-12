# LICITA-ROD-20261111-075 — F3 formulário de regra recorrente apresentado em PROD

- Data da evidência: 2026-11-11 (São Paulo).
- Ambiente: `https://licita.lunaris.dev.br/recorrencias`, empresa `Lunaris DEV`, D1 produção.
- Estado: **INSPEÇÃO VISUAL APROVADA; NENHUMA REGRA GRAVADA**.

## Evidência

Screenshot enviado pelo responsável após selecionar `Nova recorrência`: painel `Lançamento controlado — Nova regra recorrente` aberto com `Beneficiário *`, `Categoria *`, `Valor mensal R$ *`, `Dia do vencimento` (15), `Primeiro vencimento *` (15/11/2026), `Descrição` opcional, `Salvar com auditoria` e `Cancelar`. Nenhum erro visível, nenhum formulário preenchido nem confirmação de envio.

Código conferido: `web/ui/src/finance/FinancePage.tsx` implementa os campos, dia 1–31 com ajuste do primeiro vencimento, formulário de criação de recorrência; no modo servidor a submissão chama API em vez de gravar dados apenas na interface. **Não** presumir persistência ou geração de competências a partir de disponibilidade do botão.

## Limites

F3 teve ciclo básico de título avulso comprovado nas rodadas 065–073 (criação, consulta, resumo, cancelamento e reconciliação). Em recorrências, apenas lista vazia e abertura do formulário foram observadas. Não comprovar criação da regra, impacto em previsões, materialização mensal, prevenção de títulos duplicados, revisões de valor/encerramento, baixas e estornos ou ACL negativa.

## Próxima sequência recomendada

Não cadastrar uma recorrência fictícia no D1 PROD. Dar por **concluída a inspeção visual F3**, manter testes remotos de regra recorrente/baixas em aberto para HML com dados sintéticos e avançar na prova de leitura da tela **F4 — Licitações** (`/licitacoes`) para continuar a ativação funcional dos módulos do produto. Somente gravar licitação real em produção quando houver dados legítimos. Nenhum bootstrap, migration, deploy ou mudança de bindings nesta rodada. Auditoria abrangente R7 E5/E6 e migração legado continuam pendentes.
