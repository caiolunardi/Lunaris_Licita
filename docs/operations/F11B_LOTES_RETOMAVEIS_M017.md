# F11B — importação em lotes retomáveis (M017, candidata)

**Estado 18/11/2026:** implementada em branch separada, NÃO executada em D1 real, NÃO aprovada para produção. Não alterar o PR #67 já homologado. M017 é adicional à M016: não substitui M015 financeira.

## Motivação
No PowerShell do operador, a F11 original passou com 470 registros e 1.414 SQL, mas o teste Miniflare levou aproximadamente 64,5 segundos (tempo total do teste, não de um único `db.batch`). A Cloudflare limita a duração total de uma chamada D1.batch a 30s e Workerd Free tem orçamento CPU de 10ms. Fonte oficial: https://developers.cloudflare.com/d1/platform/limits/ e https://developers.cloudflare.com/workers/platform/limits/.

## Contrato e estados
- **M017 aditiva:** `f11_migracao_jobs` com único job por empresa, fingerprint, cursor, total, resumo e estado, e `f11_migracao_passos` com unicidade; trigger SQL aborta passo cujo cursor não seja o esperado.
- **BEGIN:** somente ADMIN autenticada por JWT Google/Cloudflare Access + e-mail configurado, empresa **nova/vazia**, flags e fingerprint aprovados; operação D1.batch bloqueia `empresas.ativo=0` e grava job na mesma transação.
- **NEXT:** cada requisição autenticada reconstrói e reconfirma plano/fingerprint no servidor, seleciona **16 instruções SQL no máximo** preservando a ordem e executa `f11_migracao_passos` + INSERTs do domínio + atualização do cursor **num único D1.batch**. Duplicação/corrida falha e não repete INSERTs. Se perder a resposta, consultar `progress` e continuar com o mesmo arquivo.
- **FINISH:** somente depois de `cursor=total_statements`, conferência de quantidades, financeiro e anexos com `verifyImport`. Mantém `empresa.ativo=0` em `CONFERENCIA`.
- **RELEASE:** ação administrativa separada exige flag `LICITA_PROD_F11_RELEASE_ENABLED=f11_release_once`, aprovação expressa, ausência de anexos não verificados e pagamentos ambíguos e reconciliação final. Só então reativa a empresa e marca `APROVADO` na mesma transação.
- **Defesa permanente:** a maioria dos endpoints F1–F9 exige `empresas.ativo=1`. M017 tem trigger impedindo reativação durante `EM_ANDAMENTO`/`CONFERENCIA`; o bloqueio persiste mesmo se a flag F11B for desativada. Durante a migração, o login F1 devolve contexto de recuperação com somente `canApprove` para a conta configurada, mas `canRead/canWrite=false` para impedir acesso operacional.
- **Não enviar avisos:** cópia de notificações antigas preserva estado histórico sem efetuar envios; cron produtivo deve estar desligado antes de BEGIN.
- **Dados originais:** 21 abas/350 colunas, IDs legados, SHA e referências de anexo permanecem preservados. Registros convertidos recebem IDs globais independentes por empresa.

## Rotas, todas opt-in

`/api/v1/companies/:id/legacy-import-batch/preview` POST com `{book}`.
`.../begin` POST com `{book,fingerprint,confirm}`.
`.../next` POST com `{book,fingerprint,expectedCursor}`.
`.../finish` POST com `{book,fingerprint}`.
`.../progress` GET, retorna posição persistida.
`.../release` POST com `{fingerprint,confirm}`, bloqueado por flag própria e pendências.

`LICITA_PROD_F11_BATCHED_ENABLED=f11_batches_v1` é obrigatório e fica ABSENT no Git. A rota atomica anterior `legacy-import/apply` é desabilitada quando os lotes estão habilitados.

## Limitações e exigências antes de homologar
- **CPU:** cada NEXT recalcula o plano completo no Worker com a mesma fonte, para nunca aceitar SQL vindo do cliente. Isso é mais seguro, mas o custo CPU pode exceder Workers Free (10ms), mesmo com 16 SQL por lote. Antes de produção, medir num Worker local com configuração Free equivalente; se ultrapassar, replanejar pré-processamento seguro/persistido (sem confiar em INSERTs de navegador) ou considerar Workers Paid.
- **Fidelidade end-to-end:** a prova Miniflare do módulo M017 deve cobrir lock, checkpoints, concorrência, retorno e transação; falta teste integrado com JWT real assinado e Worker de borda simulado, e falta instrumentação de latência.
- **Retomada:** o navegador mantém arquivo local em memória; se recarregar, a operadora deve reescolher o mesmo snapshot. A origem Sheets pode mudar, mas o fingerprint anterior fica fixo. Nunca misturar duas versões.
- **Anexos:** URLs históricas não são cópias; 17 referências conhecidas exigem um fluxo separado de transferência/checagem de bytes/hash antes do RELEASE. Até lá, a empresa fica bloqueada, não é um corte concluído.
- **Rollback:** sem lote completo, não tentar reimportar pela rota antiga nem apagar registros manualmente; necessário plano de recuperação/backup D1 e processo explícito de desistência.
- **Testes:** `node tools/f11-batches-check.mjs` executa prova M017 local + regressões F11/M015/F1/UX e contexto. Nenhuma alteração remota automática.

**Próximo:** executar testes Windows/Miniflare e homologar CPU Free, depois fazer snapshot vivo, backup/restore, conta/empresa da operadora, migração em janela controlada e reconciliação de anexos, com aprovação humana separada.

## Evidência 18/11 — gates e liberação de anexos (Rodada 122)

SHA F11B `5536929` recebeu `F11_BATCHES_LOCAL_SCOPED_GATES_PASS` no Windows com D1 M017, Node F11, M015, F1, 110 testes UI, TS e build. **Isto não significa que os anexos reais foram copiados ou que a CPU Free foi homologada.** Auditoria detectou contrato inconsistente: `verifyImport` verificava apenas arquivos `PENDENTE`, mas RELEASE exige que estejam `VERIFICADO`. A correção em PR separado exige a contagem total das referências preservadas e, para liberar, documento_versao com SHA/tamanho e localização R2/Drive `VERIFICADO` com hash e tamanho coincidentes. Teste D1 utiliza localização fictícia — não prova transferência de bytes. Antes de produção, executar gate no novo HEAD e prova real de armazenamento/consistência, sem desativar planilhas originais.
