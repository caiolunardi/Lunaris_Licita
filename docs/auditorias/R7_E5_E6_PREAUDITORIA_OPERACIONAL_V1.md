# Pré-auditoria R7 E5/E6 e ativação operacional — 08/11/2026

**Escopo:** revisão estática e inventário de leitura da origem Google Sheets/Drive, sem alteração em produção, HML, banco, anexos, Git main nem fonte antiga.

**Base de código auditada:** `main@406c679d7fd61512172eb79a5ce6556e79a15508`, integração F0–F10. O operador comprovou upload dos 38 assets e atualização do Worker `lunaris-licita` pelo Wrangler; a captura posterior mostra as telas em `licita.lunaris.dev.br`. Isso comprova **renderização visual**; não prova login Access obrigatório para terceiros, nem API financeira.

**Veredito formal:** `VISUAL=OPERANTE`; `R7_E5_FUNCIONAL=ABERTA`; `R7_E6_INDEPENDENTE=NAO_INICIADA`; `MIGRACAO_REAL=NAO_EXECUTADA`; `ATIVACAO_FINANCEIRA_PRODUCAO=REPROVADA_NESTE_CORTE`. A prova de CI local e os canários HML prévios são válidos apenas nos escopos descritos.

## Achados ordenados por bloqueio

| ID | Severidade | Evidência verificada | Remediação necessária |
| --- | --- | --- | --- |
| AT-01 | BLOQUEANTE | `wrangler.jsonc` expõe exclusivamente `ASSETS`; sem `DB`/R2/flags/Access secretos. **Todas** as APIs F1–F10 têm guarda `test_local_only` com hostname localhost. Mesmo provisionando D1 em prod, o backend ainda retornaria 503. | Projetar **runtime de homologação próprio**, por ambiente, com feature flags seguras, JWT Access assinado/revogado, autorização de empresa, D1/R2 isolados, sem aceitar `test_local_only` ou permitir o hostname de produção antes de todos os gates. Revisar cada BFF na F1–F10. |
| AT-02 | BLOQUEANTE | A R7 E5 documenta **58 contratos locais** com Workerd e canários reais D1/R2 isolados que foram revertidos. Não há prova remota E2E dos 58 com JWT/ACL/tenant/idempotência/concor­rência; HML mantém `hml_not_ready` após rollback. | Canário de sessão/IAM no HML sob Access, depois operações financeiras sintéticas e documentos D1+R2 com matriz de 58 contratos, negativos, concorrência, reversão e logs sem dados pessoais. |
| AT-03 | BLOQUEANTE | `web/src/r7/migration-dry-run.mjs` aceita **apenas** `snapshotId` com prefixo `synthetic-`, 40 registros/40 anexos por lote e 350 chaves; grava ledger `PENDENTE`, não entidades nem bytes. **Não existe importador real, paginado e reconciliável**. | Desenvolver pipeline read-only de extração, snapshot versionado/consistente, mapeamento por cabeçalhos, importação idempotente por dependências em HML, reconciliação de 100% das linhas/anexos/valores e retomada por checkpoint. |
| AT-04 | BLOQUEANTE | A origem Google Sheets tem 21 abas/350 campos e 355 linhas preenchidas (ver inventário); 27 boletos, dos quais 14 **não** têm nome na coluna A mas possuem ID na G. Fornecedores usam cabeçalho `FORNECEDORES` em A e `FornecedorID` em B (isso é **contrato legado esperado**, não erro). | Leitura por cabeçalhos e ID estável; nunca por primeira coluna, números de linha, ou `Object.keys` que excluam registros. Incluir 27/27 boletos e 3/3 fornecedores no relatório de reconciliação. |
| AT-05 | BLOQUEANTE | Há 16 URLs distintas de PDF na origem, todas resolvíveis por metadata Google Drive, **sem prova de download/bytes/SHA-256**. Além disso, a varredura só abrange os links nas 21 abas, não eventuais versões/órfãos em outras pastas. | Inventário de anexos e versões completo, permissões/bytes/hash/tamanho, associação pai correta, cópia privada para R2 HML, re-download, confronto de SHA e backup/restauração independente, sem apagar Drive. |
| AT-06 | BLOQUEANTE | Adaptadores Google Drive/backup e refresh OAuth existem mas testes funcionais externos reais não foram encerrados; `runtime-e5.mjs` define `externalEvidenceVerified:false` e `readyForRemoteD1:false` mesmo com env estrutural completo. | Configurar consentimento OAuth Drive próprio em conta/folder isolados e backup fora dos domínios de falha Google/Cloudflare; provar restauração, idempotência, falha parcial, retenção, segregação e autenticação. |
| AT-07 | BLOQUEANTE | R7 E6 revisão adversarial independente não concluída; falta exame de IAM, Access full-host, injeção em Gabi, abuso de upload, moeda, integridade e reconciliação, rollback, segredos, logs, rate limiting e concorrência reais. | Auditoria separada/independente contra HEAD candidato pós-E5 com prova e parecer formal, bloquear corte enquanto houver achado alto/crítico aberto. |
| AT-08 | ALTO | 228 linhas no histórico `NotificacoesEnvios`, 34 em `Operacoes`, 34 em `Historico`. Migração não pode **redisparar e-mails**, reexecutar operações antigas, ou confundir diário de envio com intenção pendente. | Importar como histórico imutável/sem side-effects, validar estados RESERVADO/INCERTO/ENVIADO, provas de ausência de envio, trilha de proveniência e preservação de horários `America/Sao_Paulo`. |
| AT-09 | ALTO | `Configuracoes` contém 19 linhas; o destino tem allowlist restrita para opções F9 e segredos de ambiente separados. | Classificar cada chave; migrar preferências seguras quando compatíveis, **nunca** importar segredo, token, identificador de arquivo ou variável operacional diretamente para configuração pública. |
| AT-10 | ALTO | Estado visual comprovado apenas por sessão do responsável; não existe nesta pré-auditoria sessão **negada** verificada no domínio/proteção de assets e APIs. | Revalidar Cloudflare Access full-host com pessoa permitida/negada, sessão expirada, preview/workers.dev desabilitados, URLs alternativas e revogação SSO. |
| AT-11 | FUNCIONAL ADIÁVEL | Gabi Gemini, SMTP/cron, arquivamento R2→Drive automático e notificações mensais sem intervenção não estão homologados. | Não confundir ausência desses recursos com impedimento de avaliar telas. Priorizar o núcleo: identidade, dados, financeiro, anexos e migração íntegra; somente então ativar automações com aceite separado. |

## Provas já preservadas que NÃO precisam ser refeitas

- 13 migrations no D1 HML: 49 tabelas, FK/quick OK, dados comerciais vazios no canário read-only; rollback da rota para 503 `hml_not_ready` comprovado em rodadas anteriores.
- Canário R2 HML: put/get/hash/delete exclusivamente de objeto sintético, limpeza e retorno a 503; isso não valida o gerenciador completo de documentos.
- Canário D1 transacional HML: FK cross-tenant, chave duplicada, rollback atômico usando dados sintéticos, retornado a 503.
- Stack F0–F10 com CI GitHub e deploy visual compilado pelo operador; isso NÃO é prova E5 financeira nem migração.

## Sequência enxuta para liberar uso real

1. **Gate A — IAM/HML:** proteger Worker de homologação, configurar **somente D1/R2 HML**, Access e bindings sem segredo no Git; desenvolver promoção de F1/F2 em HML e passar testes de usuário/empresa, revogação e 403 cross-tenant. Provar via HTTP real.
2. **Gate B — núcleo financeiro:** promover F3/F4/F5/F6/F7 e contratos R7 com dados exclusivamente sintéticos, transação/journal, FKs, valores em centavos, milésimos, parcial/estorno/recorrência, replay, múltiplos tenants e reversão. Completar matriz E5 58/58 remotos.
3. **Gate C — anexos/resiliência:** F8 documentos R2 HML, uploads/versionamento/ACL/download/hash, Drive OAuth e backup independente com restore. Não exercer `R2.delete` sobre acervo real.
4. **Gate D — exportação e ensaio da origem:** snapshot read-only das 21 abas com 350 cabeçalhos, 355 linhas no corte observado e 16 links PDF rastreados; mapear por nome e ID, reconciliar quantidades, pagamentos, documentos, lotes e recorrências, ensaiar em HML sem efeito em origem.
5. **Gate E — auditoria E6:** revisão adversarial independente sobre candidato de runtime + migração e evidências. Corrigir defeitos, repetir regressões.
6. **Gate F — corte assistido:** backup imutável de Sheets/Drive, registrar delta ou congelar gravação legada, importar lote por lote em D1/R2 **produtivos somente depois do aceite**, verificar totalidade, saldos/links e recuperar amostra; registrar checkpoint e plano de rollback. O legado continua preservado.

**Caminho crítico:** AT-01 + AT-02 + AT-03 + AT-05 + AT-06 + AT-07. A planilha parece pequena, então o custo maior não é volume; é autorização, fidelidade e não executar pagamentos/notificações duas vezes.

## Proibições até os gates

Nenhuma migration --remote, deploy funcional, binding de produção, `GEMINI_API_KEY`, SMTP/cron, importação/copiar bytes reais, alteração no Drive/Sheets, exclu­são de arquivo nem corte do GAS foram realizados nesta rodada. Não colocar IDs, valores, URLs assinadas, nomes de pessoas, dados bancários ou segredos da planilha na PR. Os 355 registros são fotografia observada, **não snapshot congelado**; contagens devem ser refeitas no cutover.

Fontes internas: `docs/operations/R7_E5_HOMOLOGACAO_FUNCIONAL_GATES.md`, `web/ui/worker/f1-identity.mjs`…`f10-gabi.mjs`, `web/src/r7/migration-dry-run.mjs`, `docs/architecture/MATRIZ_COBERTURA_LEGADO_V1.md`, `docs/migration/PLANO_MIGRACAO_INTEGRAL_LEGADO_V0_1.md`.
