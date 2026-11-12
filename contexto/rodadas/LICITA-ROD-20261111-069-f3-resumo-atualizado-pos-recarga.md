# LICITA-ROD-20261111-069 — F3: persistência e consolidação mensal observadas em PROD

- Data da evidência: 2026-11-11 (horário São Paulo).
- Host: `https://licita.lunaris.dev.br`, D1 `lunaris-licita-prod`, empresa `Lunaris DEV`.
- Estado: **PROVA OPERACIONAL F3 BÁSICA APROVADA** (criação, recuperação e consolidação mensal de um título em aberto); **homologação completa pendente**.

## Cadeia de evidências

1. Rodada 065: painel `/financeiro` de novembro/2026 mostrava `R$ 0,00` e zero compromissos.
2. Rodadas 066–067: `/contas-pagar` vazio, formulário `Nova conta` aberto.
3. Rodada 068: captura da lista apresenta mensagem `Compromisso registrado e auditado no D1 autorizado` e título de `R$ 100,00`, vencimento `2026-11-15`, situação `Em aberto`.
4. O responsável foi instruído a pressionar F5 e navegar ao `Fluxo mensal`. Captura subsequente de `/financeiro` comprova **novembro de 2026**, **Total conhecido de compromissos R$ 100,00**, **1 compromisso computado**, linha `Conta lançada` / `ABERTO` / `R$ 100,00`, com `Conferência completa` e nenhuma linha pendente.

**Conclusão:** a operação F3 de criação foi aceita na interface; o compromisso aparece em consulta posterior e contribui com o valor esperado na consolidação mensal, coerente com o recarregamento/navegação solicitados. É evidência operacional da conexão UI→Worker→D1, não conferência SQL independente nem auditoria exaustiva.

## Limites e próximos passos

- Não comprovados: baixa real, desfazimento, cancelamento com impacto no total, recorrência/materialização, permissões negativas, concorrência, múltiplas empresas, isolamento externo real, E5/E6.
- O lançamento com descrição de teste (conforme print anterior) deve ser **classificado como real ou teste** pelo responsável. Se for apenas teste, priorizar cancelamento **pela ficha na UI**, com motivo adequado e trilha de auditoria; **nunca registrar pagamento falso** ou excluir por SQL para limpar a tela. Confirmar após F5 e retorno ao painel (esperado deixar de compor compromissos ativos, segundo regra de negócio, a verificar).
- Se for despesa verdadeira, não cancelar para testar; prosseguir com testes não destrutivos ou com registros sintéticos isolados na HML.
- Não repetir bootstrap, migrations, secrets ou deploy; não modificar dados remotamente pelo assistente. Preservar legado para migração final.
