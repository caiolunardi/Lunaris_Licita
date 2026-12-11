# R164D.4 — Auditoria incremental e preparação da homologação real

Objeto auditado: 39468728a3dc9b2bb5962d187f5630c0e4630b0d, CI 48796226027 7/7 PASS, 1.206 execuções automatizadas e jornada Chromium. R164D.3 certificada em ambiente sintético: 65 tabelas antigas preservadas, rollback e FK PASS. R164D.2: APIs reais verificadas em dois casos. R162 adiada pelo gestor.

## Achados e remediações candidatas
| ID | Achado | Severidade de engenharia | Tratamento |
|---|---|---|---|
| D4-01 | Status agregava aliases antes de ACL: registro oculto podia alterar status de registro visível | Alta | Filtrar ACL antes de agregar leituras. Escrita continua falhando fechada diante de ambiguidade de todo tenant. Teste com dois aliases e ACL negativa. |
| D4-02 | Reserva INCERTA antecedia qualquer preparação, bloqueando falhas seguramente anteriores a sessão resumable | Alta | Estado PREPARACAO e CAS durável para INCERTA antes da primeira chamada de upload; CAS concorrente para CANCELADA_SEM_ENVIO só em PREPARACAO, histórico imutável e índices parciais excluem canceladas. Reconciliar PREPARACAO requer mesmo ator e sessão atual. Falha anterior ao fence pode liberar apenas a intenção documental; pastas externas podem existir. INCERTA nunca pode ser cancelada por ausência em listagem. |
| D4-03 | Resposta perdida na criação da pasta bloqueava novas tentativas mesmo com prova positiva | Alta | Reencontrar pasta única, completa, não excluída e com propriedades, pai e conta coerentes. Nunca emitir segundo POST para uma pasta RESERVADA. Se ausente, mantém bloqueio de pasta. |
| D4-04 | Referência comercial poderia mudar entre assertLive e commit | Alta | Persistir aliases de entrada e canônico; trigger final exige vínculo único e mesmo dono na transação. Não relaxa ACL nem versão. |
| D4-05 | Worker abria página de anexos após /me sem confirmar empresa da resposta | Média | Aplicar identity(await me(s),s.companyId) antes de abrir. |
| D4-06 | ANEXO_PNCP não tinha rótulo amigável na ficha/central | Baixa | Tipo de leitura e rótulo. Não liberar papel para anexação manual; não altera regra F4/F8 de escrita. |

Essas correções são da mesma equipe autora, não constituem auditoria independente. CI e eventual remediação pendentes. A análise não certifica ausência de vulnerabilidades.

## Pendências bloqueantes
1. O status injetado no DOM público pode ser lido por scripts do portal. Não expor IDs internos, token ou conta. Antes de produção deliberar se status empresarial permanece visível em DOM ou é movido para página/popup de extensão. Shadow DOM não é isolamento de segurança.
2. Padronização completa de aliases antigos (padding variável) e reconciliação R162. Não criar licitação pela extensão.
3. Recuperação por prova positiva não libera pasta RESERVADA ausente; não assumir inexistência com listagem vazia. Falha depois do fence, mas antes da efetiva transferência de bytes, continua INCERTA. Histórico de versão cujo hash reaparece, status antes de seleção, formatos adicionais e recuperação administrativa requerem contratos específicos.
4. Validar timeout ponta a ponta (cliente 15 s vs. chamadas PNCP/Drive); não repetir upload após timeout; medir latência e avaliar execução assíncrona durável se necessário. Homologar bytes PDF e formatos oficiais (D.2 conferiu metadados, não download).
5. Verificar exibição real dos anexos, acesso F8 atual/histórico e ACL com backend integrado; rótulos UI não certificam fluxo real. Auditoria independente de guards, concorrência, allowlist/cors, revogação e armazenamento de tokens.
6. Validar backup/ledger físico e migração em cópia representativa; plano M022 permanece não numerado.
7. Sem habilitação HML/PROD: handler ainda exige origem https://licita.local.test e flag test_local_only; extensão 0.5.4 aponta apenas laboratório. Nenhum bypass Access, segredo, alteração Cloudflare ou Drive. A operação em HML precisa de arquitetura de gate, allowlist de callback, autorização de ambiente isolado e ensaio próprio.

## Protocolo de homologação real (não executado)
Pré-condições: autorização específica do gestor para HML descartável; domínio Access separado e allowlist de operador de teste; D1 distinto sem dados reais; OAuth/conta Drive de teste e raiz exclusiva, sem pasta da empresa; callback extension ID fixo e conferido; backup e inventário antes, versionamento do Worker; sem alteração em PROD. Definir topologia Access para endpoints bearer, sem abrir wildcard/bypass global. A implantação HML precisa ser candidata própria e revisada, não alterar o hostname do pacote de laboratório manualmente.

Aceite: (H1) Chrome perfil limpo e launchWebAuthFlow interativo; consentimento mostra conta/empresa/escopos; cancelamento, state e PKCE, replay, troca de empresa e expiração. (H2) duas identidades públicas verificadas D.2, DOM oficial de lista/detalhe/landing, status sem exposição de dados internos. (H3) dois PDFs selecionados e um ignorado, pasta isolada, readback e hash, vínculo F8, abertura e versões. (H4) rede interrompida antes/depois do fence: cancelamento seguro ou recuperação positiva, nenhum upload duplicado; ACL negada, sessão revogada, tenant diferente, conexão trocada, sem escrita fora da raiz. (H5) inventário D1 antes/depois, registros anteriores inalterados, logs redigidos sem credenciais, tokens, URLs resumable ou IDs privados. Revogar credencial de teste e suspender ambiente ao terminar; não apagar automaticamente arquivos. Relatório por caso PASS/FAIL/BLOQUEADO e evidência SHA/commit/run, autorização e rollback. Não considerar CI sintético prova de HML real.

Parecer: CANDIDATA_REMediacao_CI_PENDENTE; HML_REAL_NAO_EXECUTADO; auditoria independente pendente. Não publicar.
