# Plano de execução do núcleo V1 — Cloudflare, extensível ao Órbita

**Corte:** 2026-11-06 · **Estado:** `PLANEJADO`. Sequência proposta, **sem execução de banco remoto ou deploy nesta rodada**. Fonte: [matriz de convergência](../architecture/CONVERGENCIA_ORBITA_NUCLEO_V1.md).

## O que significa “núcleo concluído”

O novo aplicativo deve conseguir **reproduzir de ponta a ponta o uso atual do Apps Script**, sem perda de dados, com autorização segura, documentos íntegros, transações que não aceitam inconsistências e interface utilizável. "Núcleo" não inclui automaticamente o Radar, Gabi ou Vigia, mas deve expor contratos de extensão para eles. A migração **integral de Sheets e anexos do Drive é a última etapa** antes de trocar a plataforma operacional; sua preparação não deve esperar até o último dia.

## Etapas e gates sequenciais

| Fase | Entrega verificável | Critério de saída | Situação |
| --- | --- | --- | --- |
| **N0 — Fechamento de modelagem** | Reauditar [PR #9](https://github.com/caiolunardi/Lunaris_Licita/pull/9), manter comprovante de revisão por outro revisor, resolver achados com testes negativos e positivos; verificar compatibilidade aditiva Órbita | DDL sem bloqueantes + 101 testes SQL locais e novos testes exigidos, sem `--remote`, decisão humana expressa sobre G2 | **BLOQUEADA por revisão independente** |
| **N1 — Fundação do Worker** | Módulo de autorização JWT Cloudflare Access, sessão/empresa/papel, camada de serviços, erros estruturados, `D1` via binding *apenas local*, idempotência, auditoria e logs sanitizados | Testes HTTP + ausência de bypass de empresa/role, falhas fechadas, nenhuma credencial no repo, nenhuma rota publicável prematuramente | PENDENTE |
| **N2 — Domínio operacional e financeiro** | Órgãos, fornecedores, licitações/itens, empenhos/compras/envios/NFs, títulos avulsos/recorrentes, baixas/desfazimentos, contas a receber/créditos/estornos e precificação fiel ao legado | Executar os **58 contratos funcionais** e testes de concorrência/limites reais; cálculo em centavos, vínculos sem órfãos, NF antes de entrega permitida | PENDENTE |
| **N3 — Documentos e tarefas técnicas** | Upload R2 com hash, versões, dono tipado, download autorizado, reintento e reconciliação; outbox/notificações e política de retenção programável (sem expurgo automático prematuro) | Simular falhas entre D1/R2 e retries; nenhum estado ARQUIVADO sem bytes comprovados; ensaios de 24 meses +30 dias e de bloqueio legal em calendário; backup/restore | PENDENTE |
| **N4 — Interface e homologação interna** | Telas de mesmo escopo do Apps Script, formulários e feedback, acessibilidade, filtros, relatórios/alertas, cenários de uso em dados sintéticos | Testes E2E, roles, bloqueio de edição concorrente, contrato de dados e apoio operacional; homologação humana | PENDENTE |
| **N5 — Infra HML e liberação** | Planejar separação Worker HML/PROD, D1 de HML com snapshot e rollback, R2 com buckets segregados, migrations versionadas | **Aplicação remota somente após autorização explícita** e gates N0/N1; não apontar Worker PROD para banco HML; verificar observabilidade, custo e restauração | PENDENTE |
| **N6 — Migração integral final e corte** | Inventariar origem real, backup, mapeamento, importação idempotente de registros + **todos os anexos** para R2, validação de vínculos/saldos/bytes, deltas, virada monitorada e rollback | Reconciliação **100%** ou exceção explícita com aceite humano, nenhuma perda silenciosa, legado mantido disponível até sucesso de cutover | PENDENTE |

**Ordem operacional:** N0 precede deploy D1; N1/N2/N3 podem ser desenvolvidas e testadas em bases descartáveis em paralelo **apenas após freeze dos contratos necessários**, mas N5 remoto exige os gates; N6 ocorre depois de o núcleo estar funcional e homologado. Implementar/ensaiar extratores do legado antecipadamente com dados **sintéticos**, não importar produção antes da fase final.

## Decisões de escopo que evitam retrabalho

- PNCP não precisa de tabela completa agora. Quando for implementado, usar `empresa + provedor + numero_controle_pncp` como identidade externa única e auditável. `licitacoes.id` continua interna.
- Precificação Órbita V2 tem **potencial de reaproveitamento durante N2**, mas somente se a suíte de paridade contra Apps Script e nossos snapshots detectar conformidade; se houver divergência, preservar ambos por versão e registrar decisão.
- Agenda do Órbita e suas tarefas recorrentes são distintas das filas técnicas da DDL. Designar nova migration posterior. Não alterar a regra financeira de conta recorrente para simular tarefa.
- Gabi e Radar podem entrar **após N4** ou em extensões isoladas que não bloqueiem N6. Gabi inicialmente somente leitura; nenhuma ação automática em compra, pagamento, documento ou NF.
- O Órbita foi implementado no Next.js/Supabase. Adaptar **domínio e testes** ao Worker/D1; não copiar migrations PostgreSQL, auth Supabase, Server Actions, variáveis privadas, chaves ou regras de negócio não homologadas.
- Evitar segunda fonte de dados: o novo Licita terá **uma base D1**, com R2 como armazenamento de arquivos e Drive como arquivo histórico, não um Supabase Órbita paralelo.

## Primeiro incremento técnico após o gate atual

1. Congelar o commit exato da PR #9 e obter **segunda reauditoria adversarial**. O parecer anterior da própria IA e a CI de 101 testes não substituem revisor independente.
2. Verificar se houve qualquer incompatibilidade **real** de identidade externa/snapshots/licitação manual com o esquema atual. Resolver apenas achados bloqueantes antes de aplicar a DDL pela primeira vez.
3. Elaborar serviço de autorização + transação em D1 local e primeiros testes de contrato de títulos avulsos/recorrentes; **não ativar API financeira na produção só porque a migration local aplicou**.
4. Depois seguir por conjuntos fechados de casos de uso e integrar a interface.

## Segurança operacional

- Sem escrever em `lunaris-licita-hml` nesta rodada.
- Nenhuma alteração da versão publicada, nenhum upload/exclusão R2/Drive, nenhuma leitura de planilhas operacionais reais.
- O legado Google Apps Script segue como sistema em uso.
- Não declarar `READY=YES` nem efetuar merge da PR #9 por causa de aprovação em CI.
