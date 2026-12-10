# R161D — Cotação vinculada à licitação e compras

- **ID:** `LICITA-ROD-20261209-165`
- **Sistema:** `licita`
- **Protocolo:** `context/v1`
- **Estado da rodada:** `RELATORIO_RECEBIDO`
- **Detalhe operacional do estado:** `R161D_CI_FINAL_PASS_RELEASE_AUTHORIZED`
- **Branch:** `feat/r161d-cotacao-compra-20261209`
- **Baseline:** `dcdba8df999484e53b10d35b11eb9064d01dd9e8`
- **SHA de código:** `c6bf957cb745c72ee1d5ed926fb03b09c910b6d4`
- **Autoridade:** gestor ratificou fluxo e autorizou implementação; em 10/12 autorizou publicação protegida condicionada ao CI integral, condição satisfeita.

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
- CI aprovado conforme evidência abaixo; não equivale a autorização de publicação. Produção R161C, M021, Worker `5be9bebe`. Não aplicar M022 nem publicar. Preparar script próprio de publicação/restore (script R161C exige M021 e não serve para M022). Revisão e smoke humano pendentes.

## Próxima ação
Revisão técnica, preparar procedimento próprio M022 e obter autorização específica para publicação protegida após backup e ensaio de restauração. Depois, homologação autenticada dos dois caminhos antes de avançar à R162.

## Resultado confirmado em 10/12/2026

**10/12/2026 — R161D CI APROVADO:** execução GitHub Actions `48462960799` (SHA `707ceb5d1d1710cf12381834936071f4ff823aae`), 3/3 jobs PASS. Regressões gerais Node 380/380; integrações 31/31 suítes, 448/448 testes (incluem motor 11/11 e F9 21/21); UI 136/136 em cada sistema Linux e Windows, TypeScript/build/budgets PASS. Ensaio sintético M022 PASS: restauração M021, 63→65 tabelas, inventários anteriores idênticos, duas novas tabelas vazias, integrity_check OK, foreign_key_check sem violações; único objeto anterior modificado: trigger `trg_cotacao_revisoes_insert`. F9 remoto/e-mail desabilitados por padrão. Execução anterior `48462813666` também PASS; seletor ambíguo corrigido em `c6bf957`. Sem falha restante no CI executado. Não inclui Playwright/Chromium, revisão independente, Context global ou restauração de backup real; 31 falhas E2E históricas seguem pendentes, não reavaliadas nesta rodada. Produção preservada R161C/M021. Próximo gate: revisão e preparação de publicação protegida própria para M022, backup real/restauração e autorização específica. Não repetir deploy R161C.


## Revisão final e preparação da publicação — 10/12/2026

**10/12/2026 — R161D revisão final e preparação protegida:** CI anterior `48462960799` PASS; revisão própria identificou seleção compartilhada do formulário/modal e corrida entre vínculo e revisão. Corrigidos em `034a10c` (seleções independentes, guarda atômica de destino, fornecedor ativo no INSERT, histórico original com vínculo efetivo). `2aa3c72` prepara `tools/deploy/r161d-release.mjs` e `r161d-verify-backup.py` para M022, com backup real, hash, restauração, prova de preservação M021 e comparação integral do schema esperado. `c136446` acrescenta testes UI de cancelar/confirmar vínculo, histórico e Chromium F9. CI de revisão `48465876126` SHA `c136446ef19c05324f23c9c0aae45715c6a605a7` ainda em execução na consulta; não presumir PASS. Publicação não autorizada, main/Worker/D1 produtivos intactos. [Procedimento protegido](docs/operations/R161D_PUBLICACAO_PROTEGIDA.md). Não usar script M021 na M022. Auditoria independente e Chromium geral não realizados.


A revisão técnica é própria, não independente. A M022 original não foi modificada. Os novos testes devem passar antes de qualquer merge. Não efetuar rollback do Worker para R161C após uso das novas associações: ele desconhece o vínculo comercial e o modelo de origem; qualquer incidente exige pausa e análise do estado real. Ver [runbook](../../docs/operations/R161D_PUBLICACAO_PROTEGIDA.md).

## Autorização de publicação e CI final

**10/12/2026 — R161D CI FINAL PASS, PUBLICAÇÃO PROTEGIDA AUTORIZADA PELO GESTOR:** execução `48465876126`, código `c136446ef19c05324f23c9c0aae45715c6a605a7`, 3/3 jobs; 380/380 unitários, 31 suítes e 448/448 integrações, 138/138 UI em Linux e Windows, 4/4 Chromium F9. TypeScript/build/budgets PASS. Ensaio M022 e verificador real em modo sintético `R161D_BACKUP_RESTORE_PASS` (63→65 tabelas, revisões preservadas, rejeição de evidência divergente). Sem alteração funcional posterior ao SHA testado; commits posteriores apenas documentação. Gestor autorizou prosseguir se CI integralmente aprovado, condição satisfeita. Integração por fast-forward autorizada e publicação condicionada a todos os gates locais, backup real restaurável, M022 e verificação do Worker. Produção ainda R161C/M021 até confirmação do log. Auditoria independente e Chromium geral permanecem pendentes; não repetir execução se houver falha após início remoto.

