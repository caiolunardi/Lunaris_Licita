# F11C — pré-corte real sem gravações (20/11/2026)

**Status:** preparado em laboratório, sem deploy, SQL D1 remoto de escrita, migração de registros, alteração de flags ou e-mails. Empilhado após PRs #67/#68/#69; não mesclar/promover sem validação operacional.

## O que já foi confirmado
- A operadora Gabriela acessou a página de identidade e acesso do PROD via Google Cloudflare Access; a pasta F8 "Lunaris Licita" consta autorizada e selecionada na interface.
- Fonte Google Sheets "Boletos": 21 abas, 350 cabeçalhos exatos, 486 linhas atuais. O ZIP **privado** foi fornecido diretamente ao gestor fora do GitHub, contendo `snapshot/rows.json`, `snapshot/manifest.json` e `fonte/Boletos.xlsx`.
- Pré-auditoria sem rede: 0 IDs duplicados/ausentes e 0 referências explícitas de FK quebradas; 39 boletos (10 pagamentos completos, 1 incompleto), 17 anexos com URLs mas **sem cópia/bytes atestados**, 316 avisos históricos. Não enviar esses avisos.
- SHA256 dos bytes do `rows.json`: `0d35cb2f96daa1a8232e681fbbe628285991357a4c3b72abc74da8d06273fbbb` — **não é o fingerprint aceito no Worker**, que só o PREVIEW emite.

## Passo 1 — Auditoria de snapshot 100% local

Extraia o ZIP privado **fora do repositório Git** (por exemplo `%LOCALAPPDATA%\Lunaris\Licita\F11-20261120`). Na branch F11C:

```powershell
node tools/f11-live-snapshot-check.mjs "$env:LOCALAPPDATA\Lunaris\Licita\F11-20261120\snapshot\rows.json"
```

O comando chama exatamente `inspectLegacyWorkbook`, `buildLegacyImportPlan` e `checkBatchPlan` da branch, com empresa fictícia apenas para computação determinística, e retorna números agregados/códigos de erro e aviso. Não imprime dados pessoais, não acessa D1 e não grava nada. Aprovação requer `F11_PRIVATE_SNAPSHOT_PREVIEW_LOCAL_PASS`; status `F11_RELEASE_PENDING` não deve ser ignorado.

## Passo 2 — Diagnóstico D1 PROD apenas SELECT

Na mesma branch, PowerShell 5.1 com Wrangler já autenticado:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File tools/f11-prod-readonly-check.ps1
```

Este script usa somente duas consultas SELECT no banco nomeado explicitamente `lunaris-licita-prod`:
1. Presença das tabelas de staging M016 (`legado_linhas`, `legado_anexos_pendentes`) e job M017 (`f11_migracao_jobs`, `f11_migracao_passos`).
2. Empresa(s) ligadas à identidade `lunaris.licitacoes@gmail.com` com `empresa_id`, estado e 23 contagens por tabela operacional. A ausência das tabelas M016/M017 é uma pendência, **não um convite a aplicar SQL sem backup**. O script não referencia tabelas M016 inexistentes na segunda consulta.

Nunca incluir token Cloudflare, segredo OAuth ou arquivo JSON real em issue/PR.

## Bloqueios de segurança para BEGIN/RELEASE real

1. **Destino:** `BEGIN` só admite empresa vazia; a empresa da captura pode estar ocupada por cadastros de testes. Escolher, se preciso, uma nova empresa isolada pela identidade Google, sem apagar ou misturar dados existentes. A pasta F8 é configuração por empresa e precisará de sua própria vinculação.
2. **CPU:** Worker Free tem 10ms CPU por requisição; o código NEXT atual recalcula o plano de 486 linhas para cada um dos ~90 checkpoints. Homologar em Workerd com limite real; otimizar processamento ou autorizar Workers Paid temporário quando necessário.
3. **Financeiro:** 1 boleto legado `Pago=SIM` não tem todos os dados para baixa. O `RELEASE` atual bloqueia sempre que o resumo gravado do job `paymentsReview>0`, independentemente de qualquer edição posterior. Implementar decisão de reconciliação auditada e ajustar a validação de RELEASE sem fabricar quitação.
4. **Anexos:** 17 referências legadas não comprovam bytes. Implementar transferência/checagem R2 ou Drive, versão documental com SHA/tamanho, localização `VERIFICADO` e ator de atestação R5, além de interface administrativa segura. O painel F11B atual não oferece o botão RELEASE.
5. **Operação:** backup D1 remoto e teste de restauração, rotas JWT Cloudflare Access real, migrations M016/M017 controladas e flags temporárias. Não habilitar emails, não remover a fonte Google Sheets.

**Política:** enquanto qualquer bloqueio persistir, não executar BEGIN PROD nem importar uma base que ficará indefinidamente INATIVA. Nenhum script desta rodada altera produção.

Fontes: `docs/operations/F11B_LOTES_RETOMAVEIS_M017.md` e `contexto/rodadas/LICITA-ROD-20261120-127-f11c-precutover.md`.
