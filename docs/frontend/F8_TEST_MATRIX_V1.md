# Matriz de testes F8 — local, nunca homologação externa

Testes: web/integration/f8-miniflare.test.mjs (13 migrations, Miniflare Workerd+D1+R2, JWT RS256), web/ui/src/documents/types.test.ts, web/ui/tests/e2e/f8.spec.ts (Chromium 390/768/1280); workflow .github/workflows/f8-documents.yml, CI UI F0 e regressões F1–F7 e CI geral context/v1. F8 só pode ser encerrada localmente quando **10/10 workflows SUCCESS no MESMO SHA documental final**.

| Risco | Prova |
| --- | --- |
| Arquivo binário e integridade | Upload PDF >8 KiB com R2 get/read-back SHA-256/size e D1 atomizado, nenhuma URL pública |
| MIME/metadata/size | HTML, hash divergente, arquivo >8 MiB, tenant/owner/role inválidos, Origin suspeito e CONSULTA POST negados |
| Tenant/ACL hierárquica | JWT inválido/expirado, empresa diferente, negativa em licitação/versão/documento, sem vazamento em lista/ficha/download |
| Cópia e idempotência | Mesmo intent+corpo replay; divergente, duplicata de papel e CAS stale 409 |
| Versão histórica | Novo PDF 74 KiB cria versão 2, antigo preservado byte a byte; hash/tamanho independentes |
| Downloads | Attachment octet-stream/no-store/nosniff, hash real, objeto R2 adulterado retorna erro sem bytes |
| Retenção F7 | Documento COMPROVANTE_RETENCAO anexado à parcela, atestado ADMIN reconhece versão VERIFICADA |
| Guarda 24 meses | Sem encerramento/backup/Drive/restauração/30 dias, somente motivos, deleteR2Authorized=false; sem adaptadores cópia 503 |
| UX | Responsivo 390/768/1280, 3 passos, seletor autorizado, lista/histórico, modo demo explicitamente sintético e troca de empresa |
| Isolamento remoto | Manifest sem D1/R2/flags de habilitação, workers_dev/preview_urls false, sem delete |
| Registro | rodada 031 + ADR, API, testes, pendências, STATUS, CONTINUIDADE, START_HERE, AGENTS, índice e handoff F8→F9; verificador context/v1 sem falha |

Ainda pendentes: OAuth Drive real, backup independente restaurado real, cron/migração após temporalidade, AV/malware, concorrência volumosa, acessibilidade de campo, teste com usuários iniciantes, E5 E6 e release.

## Resultado do checkpoint funcional

**Checkpoint de F8 no SHA 3c71f747b1cc8c43757005771cfbb56c5132370f:** [F8 R2/Workerd/D1 15/15](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/42517594453); [F0 UI 42/42 Vitest, Chromium 36/36 em 390/768/1280 e performance](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/42517594259); [F1](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/42517594277), [F2](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/42517594286), [F3](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/42517594357), [F4](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/42517594287), [F5](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/42517594208), [F6](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/42517594218), [F7](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/42517594285) e [CI raiz/context/v1](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/42517594290) **10/10 workflows SUCCESS**. Raiz 165/165 testes Node, 130/130 Workerd, zero erros de contexto. Transferência gzip: 71399/122880 JS inicial, 11247/40960 maior chunk sob demanda, 143013/245760 JS total, 9426/32768 CSS. **Revalidar também os 10 CIs no SHA documental final.**
Verificar ainda o HEAD documental final, sem concluir E5/E6 ou pesquisa humana por inferência.


## Matriz complementar para gate produtivo — rodada 098

- **Node:** `web/tests/f8-prod-runtime-gate.test.mjs` testa `f8_r2_read_only` e `f8_r2_write_live`, sem flag, D1 ou R2 faltante, nome do bucket incompatível, origem/HML errados, JWKS pin ou credenciais Drive/backup ilegítimas, e preservação da F3/F7 com binding R2.
- **Miniflare F8:** `web/integration/f8-miniflare.test.mjs` acrescenta `GET /files/capabilities` autenticado local e cenário de produção **simulada**, exclusivamente D1/R2 efêmeros: faltam flags → 503, modo somente leitura → GET autorizado e POST 503 sem D1 write, modo escrita → documento + versão R2 verificados com SHA e histórico de bytes; ACL negative e archive-copy 503.
- **Vitest/React:** `types.test.ts` valida contrato de capabilities e flags contraditórias; `DocumentsPage.test.tsx` garante que a interface só oferece upload após capacidade autenticada, desabilitada por padrão/read-only.
- **Regressões obrigatórias:** `npm --prefix web/ui test`, `npm --prefix web/ui run build`, Node gate F8, `node --test web/integration/f8-miniflare.test.mjs`, F6+F7 Miniflare no mesmo HEAD; Chromium `f8.spec.ts` se disponível.
- **Status destas provas:** **adicionadas à branch, NÃO executadas ainda**. Testes e deploy anteriores da F7 (75/37/4, versão `1d236fe2`) não homologam a F8.
- **Gate operacional posterior:** confirmar bucket R2 privado PROD, staged read-only, JWT/ACL negativos, limites R2, backup/restore externo e monitoramento antes de habilitar escrita; nenhum arquivo fictício em D1 PROD. [Runbook](../operations/F8_PROD_R2_ACTIVATION_V1.md).
