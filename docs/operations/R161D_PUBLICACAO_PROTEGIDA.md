# R161D — Publicação protegida M022

Estado: CI FINAL PASS, PUBLICAÇÃO PROTEGIDA AUTORIZADA em 10/12/2026. Executar somente no SHA efetivamente integrado e comunicado ao gestor, com todos os gates e pausa de operações.

## Alvo e restrições
- Worker `lunaris-licita`, versão anterior esperada `5be9bebe-a756-4503-acc8-c110dc60cc3c`.
- D1 `lunaris-licita-prod`, ledger exato M001–M021 antes e M001–M022 depois; M022 única migration nova.
- Manter todos os dados anteriores, inclusive revisões de cotação. Duas tabelas novas vazias inicialmente; única alteração de objeto anterior permitida é a substituição conhecida do trigger `trg_cotacao_revisoes_insert`.
- R161C permanece em produção até autorização e execução local. Não publicar com código fora do SHA aprovado ou usar `r161c-release.mjs` para M022.
- Backup e cópia fora do Git, na máquina do gestor. Não enviar dump, credenciais ou inventário detalhado ao chat/GitHub. Não executar sem pausa de operações, incluindo rotinas que alterem o banco; mudança concorrente interrompe o processo.

## Execução futura — após autorização e merge
No PowerShell 5.1, no repositório local main, sincronizar com origin/main e conferir SHA exato da release autorizado. Instalar dependências de raiz (Miniflare fixo `4.20260730.0`, utilizado no CI) e UI via lockfile multiplataforma; rodar `npm --prefix web/ui run check` e exigir sucesso, proveniência do build e árvore limpa. Usar confirmação explícita:

```powershell
# Substituir pelo SHA efetivamente integrado e autorizado; usar bloco PowerShell comunicado ao gestor.
$sha = "<SHA_COMPLETO_AUTORIZADO>"
node tools/deploy/r161d-release.mjs --commit $sha --confirmar ("PUBLICAR R161D " + $sha.Substring(0,7))
```

O script faz dry-run G1–G11/G5b/G5c, verifica Worker anterior e ledger, registra bookmark, exporta e duplica backup, confere SHA e inventários antes/depois, restaura em SQLite descartável e aplica M022 localmente. Confere trigger M021 conhecido, integridade e FKs, preservação de todas as tabelas anteriores. Depois de repetir preflight de ledger e inventário, aplica migrations exclusivamente no D1 esperado. Compara schema completo e fingerprints com o ensaio local (exceto conteúdo do ledger, comparado separadamente), publica via guard G1–G12 e verifica novamente o inventário. O resultado terminal esperado é `R161D_PUBLICADA`. CI valida sinteticamente o verificador real com revisão não vazia e rejeição de SHA/inventário/schema divergentes. Não há prova real até execução pelo gestor.

## Falha / recuperação
Não repetir automaticamente, nem aplicar rollback automático. `R161D_INTERROMPIDA` informa fase e código sanitizado. Se fase M022_APLICACAO_INICIADA ou posterior, ler o ledger e estado físico antes de qualquer ação. Se deploy iniciou, verificar versão ativa. Caso `DEPLOY_VERIFICADO` seja registrado e inventário posterior divergir, o Worker pode já estar publicado; manter pausa e investigar. O bookmark e dump permitem recuperação planejada, não autorizam restauração remota automática. Worker R161C não interpreta os novos vínculos: após qualquer escrita R161D, não reverter apenas Worker sem análise de compatibilidade e preservação dos dados novos.

## Smoke autenticado após publicação
Em cotação/licitacao de teste isoladas ou operação real autorizada pela operadora: vincular cotação avulsa e salvar nova cotação vinculada, conferir comparação e histórico; verificar ausência de compra antes de empenho; conferir preço final do resultado/empenho; conferir preenchimento pelos dois caminhos sem duplicar compra, registrar somente operação pretendida, conferir saldo, revisão, custos e lucro estimado. Confirmar que o fluxo manual continua disponível e que não houve geração automática de títulos. Teste não realizado nesta rodada. Verificar com operadora antes de declarar homologação produtiva.

## Evidências e decisão
- CI anterior: 48462960799 (380 unitários, 448 integrações, UI 136/136 por SO).
- Novo CI: 48465876126, SHA de código c136446ef19c05324f23c9c0aae45715c6a605a7; resultado PASS (3/3 jobs; UI 138/138 por SO, 4/4 Chromium F9, 380 unitários e 448 integrações; ambos ensaios M022 PASS).
- Revisão própria, não independente. Suite Chromium F9 incluída no reteste; regressões gerais Chromium antigas fora deste workflow.
- Não houve leitura ou alteração direta de Cloudflare nesta revisão.

**10/12/2026 — R161D CI FINAL PASS, PUBLICAÇÃO PROTEGIDA AUTORIZADA PELO GESTOR:** execução `48465876126`, código `c136446ef19c05324f23c9c0aae45715c6a605a7`, 3/3 jobs; 380/380 unitários, 31 suítes e 448/448 integrações, 138/138 UI em Linux e Windows, 4/4 Chromium F9. TypeScript/build/budgets PASS. Ensaio M022 e verificador real em modo sintético `R161D_BACKUP_RESTORE_PASS` (63→65 tabelas, revisões preservadas, rejeição de evidência divergente). Sem alteração funcional posterior ao SHA testado; commits posteriores apenas documentação. Gestor autorizou prosseguir se CI integralmente aprovado, condição satisfeita. Integração por fast-forward autorizada e publicação condicionada a todos os gates locais, backup real restaurável, M022 e verificação do Worker. Produção ainda R161C/M021 até confirmação do log. Auditoria independente e Chromium geral permanecem pendentes; não repetir execução se houver falha após início remoto.

