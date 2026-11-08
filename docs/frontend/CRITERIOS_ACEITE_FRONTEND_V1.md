# Gates de qualidade, implementação e handoff — F0–F10

**Status:** proposta documental, não aceite E2E. [Plano-mestre](PLANO_FRONTEND_F0_F10_V1.md), [36 vistas/68 componentes](MATRIZ_TELAS_COMPONENTES_API_V1.md).

## Estados padronizados por funcionalidade

| Estado | Critério objetivo |
| --- | --- |
| `PLANEJADA` | Escopo, contratos e dependências registrados |
| `VISUAL_COM_FIXTURES` | Interface navegável e responsiva, **sem** gravação real; rotulada como protótipo |
| `API_LOCAL_VERIFICADA` | Consultas/comandos com JWT+tenant+ACL testados em Workerd/D1/R2 local; nenhum deploy remoto |
| `HML_REMOTA_VERIFICADA` | Prova positiva/negativa em HML explícita, com dados sintéticos, logs, cleanup e rollback |
| `ACEITA_NO_ESCOPO` | Todos os critérios da etapa + CI SHA final + revisão independente quando necessária + aceite humano; não equivale a produção |
| `PRODUCAO_LIBERADA` | Gates E5/E6, backup e recuperação, segurança, migração/cutover conforme fase final |

Nunca promover `VISUAL_COM_FIXTURES` diretamente a `ACEITA_NO_ESCOPO`, nem inferir prontidão remota de 165 testes Node/130 Workerd locais. Não rotular E5/E6 como completos por encerrar canário transacional D1 HML.

## Definition of Done da fatia vertical

- **Contrato:** área/vista ID, DTO de entrada/saída, erros, enumerações, paginação, visibilidade e versionamento; matriz SQL empresa, papel e ACL.
- **UI:** claro/escuro/sistema, teclado, foco, labels, contraste, aria, responsividade, estado vazio, erro, atraso, loading, sem permissão, conflito e rascunho preservado.
- **API:** GETs autorizados e POST/PATCH por regras de domínio, nunca SQL arbitrário; sessão Access revalidada em servidor; CSRF/Origin nos comandos; limites e saneamento de logs.
- **Persistência:** D1 com FKs/STRICT e CAS/journal; R2 protegido para anexos; nenhuma mutação só no navegador; valores em centavos/quantidades milésimos e sem inferência de informação ausente.
- **Resiliência:** retry da mesma intenção sem duplicar; resposta perdida → consulta por intent, não novo lançamento; erro do R2/Drive sem marcá-lo validado; proteção contra race/cross-tenant.
- **Provas:** unit, API Workerd/SQLite, integração real D1 local, Playwright (ou equivalente) E2E, regressão e acessibilidade; CI verde no commit final, evidências auditáveis por ID/PR/SHA.
- **Documentação:** atualizar plano, inventário, contratos, pendências, rodada/contexto, mudanças/impacto e handoff. Sem merge/deploy implícito.
- **Prontidão remota:** HML somente quando gate dedicado permitir e com fixtures sintéticas, acesso restrito, cleanup comprovado, rollback testado e consentimento operacional. Produção bloqueada até aceite externo/independente.

## Gates especiais

| Fluxo | Cenário bloqueante obrigatório |
| --- | --- |
| Identidade | Sessão expirada, revogada, usuário sem empresa/papel, outra empresa e bypass de hostname |
| Licitações → NF | Ganho parcial, 2 empenhos, 2 compras, remessa parcial, rejeição e NF antes da entrega sem duplicar quantidades |
| Financeiro | Boleto de fornecedor sem compra, conta DIVERSO sem PDF, 29–31 em fevereiro, mesmo título/competência único, valor efetivo diferente do nominal, dois cliques, queda de rede e estorno auditado |
| Dashboard | Total separado: boleto não é custo; retenção prevista ≠ crédito; saldo real ≠ saldo bancário estimado; dados LEGADO incompletos ficam visíveis |
| Documentos | ACL por empresa/dono/versão, bytes/SHA, falha R2, documento legado sem link, restauro Drive/backup comprovado e 24 meses + sobreposição de 30 dias |
| Notificações | Outbox `INCERTO` não reenvia automaticamente; 3 janelas por configuração, destinatários separados, e-mail vazio proibido |
| Gabi | Document injection, tentativa exfiltrar ID ou documento, tool fora allowlist, escrita sem confirmação, cotas de custo e falha segura |

## Dependências/ordem

F0 antes de todos (design system, build, testes); F1 antes de qualquer API operacional; F2 antes de F4/F5 (órgãos/fornecedores); F3 pode correr após F1/F2 e é prioridade de uso diário; F4→F5→F6→F7 seguem a cadeia; F8 depende da API de documentos e das provas Drive/backup; F9 aproveita cadastro/financeiro; G0 visível em F0, G1/F10 depende da camada de leitura e IAM, G2 é futura. Se F8 externo bloquear, o restante pode avançar **sem** declarar F8 concluída ou ocultar pendência.

## Riscos explicitamente não resolvidos

- PRs R1–R7 empilhadas e PR #19 draft; nenhuma fusão presumida em `main`.
- 38 rotas R7 em `test_local_only`; faltam consultas e APIs CRUD.
- D1/R2 remotos homologados apenas em provas sintéticas, sem validação funcional remota de fluxo financeiro real.
- Cloudflare Access por hostname versus autenticação de **cada** endpoint; verificar público/preview/rota alternativa e sessão.
- OAuth Drive próprio, backup fora de Cloudflare/Google com restore, notificação e migração integral ainda pendentes.
- Licenças/dependências e equivalência matemática de qualquer código reusado do Órbita ainda sem prova na stack nova.
- Quantidade 36/68 e prazo 22 semanas são estimativas de inventário, não contratos fechados.
