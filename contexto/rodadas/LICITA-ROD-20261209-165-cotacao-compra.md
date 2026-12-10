# R161D — Cotação vinculada à licitação e compras

- **ID:** `LICITA-ROD-20261209-165`
- **Sistema:** `licita`
- **Protocolo:** `context/v1`
- **Estado da rodada:** `EM_EXECUCAO`
- **Detalhe operacional do estado:** `R161D_IMPLEMENTED_CI_PENDING`
- **Branch:** `feat/r161d-cotacao-compra-20261209`
- **Baseline:** `dcdba8df999484e53b10d35b11eb9064d01dd9e8`
- **SHA de código:** `c6bf957cb745c72ee1d5ed926fb03b09c910b6d4`
- **Autoridade:** gestor ratificou fluxo e autorizou implementação; publicação não autorizada.

## Contrato de negócio
Licitação → cotação (opcionalmente vinculada ao item, ou vínculo posterior) → resultado/negociação → empenho confirmado → compra. Várias cotações por item; comparação F4; nova cotação pré-preenchida sem inventar custo de fornecedor. F9 Gerar compra e F5 Importar cotação usam o mesmo formulário e POST comercial; o usuário confirma antes da gravação. A compra respeita o saldo do empenho e permite compras parciais sucessivas. A cotação não é uma compra nem título financeiro. Venda da compra vem do empenho; custo da aquisição e impostos são recalculados pelo motor; perda exige confirmação. A negociação no resultado pode ser revista antes do empenho confirmado, sem sobrescrever o valor formalizado.

## Decisões conservadoras
- Uma cotação/item por compra importada neste incremento; compra manual multi-item permanece.
- Importação de cotação ativa NATIVO/VALIDADO v3; versões antigas precisam de revisão compatível quando permitida. Cotações legadas protegidas.
- Vínculo novo é imutável nesta versão; conferir item antes de salvar. Não permitir retarget silencioso. Cotações já usadas não podem ser excluídas.
- A origem contém a revisão e o cálculo da compra; editar a cotação posteriormente não muda a compra registrada. Custo extra de compra parcial é informado explicitamente para evitar repetir o frete integral.
- Fornecedor pré-selecionado somente se houver correspondência normalizada inequívoca com cadastro ativo; não criar fornecedor automaticamente.
- Outros custos da compra importada concentram tributo sobre aquisição e despesas adicionais; lucro exibido é estimativa, não resultado financeiro realizado.
- M022 adiciona duas tabelas e substitui exclusivamente o trigger de revisão M021 para incluir cotações F4 elegíveis. Guardas de integridade e herança ACL; vinculação documental/derivação nova em cotação mapeada exige contrato próprio.
- Botões Visualizar, Editar, Excluir, Histórico e ação comercial à direita; diálogo mostra empenhos elegíveis e compras existentes.

## Evidência e gates
- `a27c97e`: M022 e serviços F4/F5/F9.
- `ef8123c`: navegação integrada e contexto comercial.
- `3f78caf`: formulário único e proveniência.
- `1bfc45e`: compatibilidade M022, ACL e regressões.
- `33519b6`: testes completos sintéticos, testes UI dos dois caminhos, matriz Linux/Windows e ensaio de restauração M022.
- `c6bf957`: seletor de teste corrigido; custo inicial vazio, replay concorrente.
- Primeiro CI `48462319145`: 135/136 testes UI em ambos os sistemas; seletor ambíguo identificado. Backend em execução na última consulta. Nova execução automática na branch.
- Não declarar homologação aprovada sem resultados. Produção R161C, M021, Worker `5be9bebe`. Não aplicar M022 nem publicar. Preparar script próprio de publicação/restore (script R161C exige M021 e não serve para M022). Revisão e smoke humano pendentes.

## Próxima ação
Conferir CI de código, corrigir eventuais falhas, revisão técnica e autorização específica para publicação protegida após backup e ensaio de restauração. Depois, homologação autenticada dos dois caminhos antes de avançar à R162.
