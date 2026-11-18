> **Rodada 118 — evidência de homologação:** no SHA `930904c` o gestor comprovou F11 19/19, D1 4/4 (470 registros), M015 3/3, F1 4/4, Vitest 110/110, TypeScript/Vite/budget PASS. Canônico global Context: 257 erros; `tools/f11-context-delta-check.mjs` compara o novo PR #67 com base Git imutável para impedir regressões, sem desativar o verificador global nem ocultar débito histórico. Executar o gate diferencial e depois o gate completo no commit novo. **Sem merge, deploy, aplicação M016 PROD ou importação real.** [Rodada 118](../../contexto/rodadas/LICITA-ROD-20261118-118-f11-resultados-e-contexto-diferencial.md).

> **Correção pós-teste Windows, rodada 117 (18/11):** gate anterior entregou 18/18 unitários e 3/4 Miniflare PASS, com trigger R4 no segundo tenant. O importador passou de `f11-legacy-v1` para `f11-legacy-v2-tenant-ids`: PKs D1 determinísticas isoladas por empresa/aba/origem, todas as FKs da projeção remapeadas, `titulo_baixas` e `migracao_referencias.id_destino` atualizadas. Os 350 campos e IDs da planilha continuam no ledger original. Executar novamente `node tools/f11-homologacao-check.mjs`. Sem resultados pós-correção em Node/Miniflare até novo teste no Windows.

> **PR #67 — gate vigente em 18/11/2026:** `node tools/f11-homologacao-check.mjs` no Windows com checkout da branch (Node/Python/Miniflare/Vitest). M016 é staging, M015 é a migration financeira produtiva. Revisão corrigiu NOT NULL/colisões de avisos/tenant M015, mas os testes reais Node/D1 não foram executados nesta sessão. O importador não deve ser habilitado, integrado ou publicado até resultado `F11_LOCAL_ALL_GATES_PASS`. O Workers Free limita CPU por requisição; homologação local de 470 registros não substitui teste em Workerd com orçamento real.

> **18/11/2026:** código F11 transposto para a base M015 financeira atual; staging legado passa a M016 e NAO deve ser aplicada sem testes, backup e autorizacao. O plano original de 17/11 continua historico, snapshot desatualizado.

# F11 — Importador de planilhas Google para Cloudflare D1

**Status:** Implementação candidata na PR #51 draft, não homologada e não publicada. Uso privado, login Google por Cloudflare Access, Gabi congelada. Fonte Google Sheets permanece intacta.

## Fluxo funcional

1. O gestor seleciona uma **empresa PROD sem dados operacionais** e associa o e-mail da operadora via Access Google e vínculo interno do F11 (sem senha/convite). Não adivinhar `empresa_id` da conta Google.
2. Atualiza o snapshot privado das **21 abas/350 campos**, preservando conteúdo/IDs e fórmulas como valores de origem; não enviar JSON ao GitHub. A planilha de 17/11 mudou de 466 para 470 registros, então um ZIP antigo não deve ser usado sem recaptura.
3. Admin acessa **Configurações → Migração**, escolhe `snapshot/rows.json` do pacote privado e clica **Conferir sem gravar dados**. A API `preview` verifica cabeçalhos, valores, chaves/FK, contagens, monetários, documentos e emite fingerprint SHA-256 do snapshot. Sem gravação.
4. Em janela de ativação após backup e testes: aplicar `migrations/0016_f11_legado_staging.sql` à D1 PROD certa (não é migration de convites e não implica executar 0001–0014). O código original não habilita automaticamente essas flags.
5. Configurar no Worker PROD correto **somente após homologação**:
   - `LICITA_PROD_F11_IMPORT_PREVIEW_ENABLED=legacy_preview_v1`
   - `LICITA_PROD_F11_IMPORT_APPLY_ENABLED=legacy_import_once`
   - `LICITA_PROD_F11_IMPORT_APPROVED_FINGERPRINT=<SHA-256 REAL CONFIRMADO NA PRÉVIA>`
   - Além de `APP_ORIGIN`, autenticação Access, F1/F7 PROD, e `LICITA_SINGLE_OPERATOR_COMPANY_ID` e `LICITA_SINGLE_OPERATOR_EMAIL=lunaris.licitacoes@gmail.com`.
6. O botão de importar exige a frase literal `IMPORTAR N REGISTROS`. A API confere JWT, emissor/audience, email exato, empresa ativa/ADMIN, flags, hash, duplicidades e que o destino esteja vazio. Se houver notificações automáticas ativas ou cron configurado, recusa.
7. Aplicar a sequência preparada via `db.batch()`, uma transação D1; rollback se qualquer statement falhar. Depois consultar contagens, soma dos centavos e arquivos pendentes; se não conseguir confirmar o pós-commit, não afirmar falha total nem tentar novamente.
8. Manter planilha antiga até conferência de dados e verificação dos bytes dos anexos; então fazer delta final e cutover com acompanhamento.

## Conteúdo preservado

- `legado_linhas`: linha integral original e SHA, vinculados a `lotes_migracao` e empresa. Preserva 350 campos por nome nas 21 abas.
- Tabelas nativas: órgãos, fornecedores, licitações, itens, empenhos, compras, envios, notas fiscais, contas receber, recebimentos, preços, recorrências, títulos, baixas, operações e auditoria.
- Boletos: valor nominal, vencimento, tipo, status legado. **10 quitações** com valores+datas viram `titulo_baixas` com `conferencia='PENDENTE'`. Uma quitação sem valor permanece como título aguardando revisão; nunca inferir pagamento.
- `NotificacoesEnvios` da fonte se tornam **300 registros históricos LEGADO/PENDENTE** vinculados à preferência desativada ou já existente inativa; eles **não disparam e-mail**.
- `Configuracoes` antigas ficam integralmente no arquivo de linha original, mas NÃO alteram preferência atual (para não ligar e-mails sem consentimento).
- Referências de anexos (17 hoje) preservadas em `legado_anexos_pendentes`, não consideradas migradas. F8 Google Drive ainda exige OAuth/migration 0014 e prova de SHA de bytes antes de completar a cópia.
- Importação de mais de 750 linhas é bloqueada na versão atômica inicial; criar executor paginado se crescer.

## Evidências atuais

Prévia direta da planilha viva (17/11): 470 registros, 21 abas, 350 campos, 39 boletos, 10 pagamentos completos, 1 pagamento ambíguo, 17 anexos e 300 notificações históricas, 0 bloqueios de estrutura. Plano gera ~1437 inserts, com valores agregados: nominal 5.443.628 centavos e pagos completos 1.938.782 centavos. São leituras privadas; não publicar linhas/PII. Provas sintéticas 21 abas/65 statements e schema estático passaram na revisão; **a suíte Node/Vitest/Miniflare e o build UI ainda não rodaram** após esse código.

A migração real ainda **não foi executada**, não há contas novas em D1 PROD nem mudança remota. A PR #51 está em draft sobre F8 PR #50. Testes, empresa alvo, Access, backup, aplicação 0015 e revisão antes do cutover são indispensáveis.

## Atenções operacionais

Cloudflare D1 `db.batch` agrupa statements numa transação; isso não dispensa teste de recursos e limites no Worker Free ou Paid. Referências: https://developers.cloudflare.com/d1/worker-api/d1-database/ e https://developers.cloudflare.com/d1/platform/limits/ .

Quando houver dados existentes na empresa de destino, o importador **nega mistura** em vez de apagar ou sobrescrever. Migrar para uma empresa nova vazia, ou desenvolver uma política específica de conciliação/merge. Nenhuma operação automatizada apaga planilhas ou expõe dados reais no GitHub.
