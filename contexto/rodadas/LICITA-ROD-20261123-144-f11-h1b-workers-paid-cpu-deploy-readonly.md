# LICITA-ROD-20261123-144 — H1B: inventário somente leitura do Worker/CPU publicados

- **Data:** 23/11/2026
- **Estado:** `READ_ONLY_CANDIDATE_PREPARED_NOT_EXECUTED_ON_WINDOWS`
- **Branch:** `feat/f11d-reconciliacao-anexos-20261120`, PR #71 draft
- **Origem:** R143 H1A aprovada: 486 registros fictícios, 1474 instruções, 93 NEXT, checkpoint 1474, 7 anexos fictícios pendentes, `CONFERENCIA`/empresa inativa, FK=0.
- **Escopo:** somente inspeção da implantação atual `lunaris-licita` e metadados de limite CPU por versão. PROD/HML, D1 temporário R142, Workers, Access, Drive, R2 e arquivos de configuração permanecem intactos.

## Por que H1B não é o teste de desempenho remoto

Os p50/p95/p99 de H1A são latência **wall-time em D1/Miniflare local**, não `cpuTimeMs` de um Worker publicado. O total ~106 s refere-se à suíte inteira, e não à CPU de uma requisição; não serve para concluir sobre o limite de CPU Cloudflare.

A Cloudflare documenta Workers Paid com **30 segundos de CPU por requisição por padrão**, configurável até 300 s (alvo do gestor: 60 s). No `wrangler.jsonc` versionado do projeto não há `limits.cpu_ms`; assim o valor efetivo da versão em produção **ainda é desconhecido**, mesmo com o plano Paid informado. Uma configuração pode divergir entre repositório, versão publicada e dashboard. Fonte oficial: https://developers.cloudflare.com/workers/platform/limits/ .

## Implementação H1B estritamente read-only

- `tools/f11-h1b-readonly-parser.mjs` recebe JSON via stdin e expõe **somente** versão(ões) ativa(s), porcentagens de tráfego e limite de CPU exposto em campos reconhecidos. Não imprime JSON bruto do Worker, bindings, secrets, e-mail, UUID de conta ou valores de vars.
- `tools/f11-h1b-readonly-parser.test.mjs`: 8 casos sintéticos incluindo 1 e 2 versões ativas, somatória 100%, JSON inesperado/IDs errados, CPU 60 s, 30 s, CPU ausente, conflitos e garantia de não exibir sentinela de segredo.
- `tools/f11-h1b-cpu-deploy-readonly.ps1`: preflight local PROD/HML (placeholder), roda os 8 testes **antes de acessar rede**, usa `wrangler deployments status --name lunaris-licita --json` e, somente para UUIDs de versão estritamente validados, `wrangler versions view <VERSION-ID> --name lunaris-licita --json`. Não usa `deploy`, `versions upload`, `D1 execute`, `migrate`, `PUT/PATCH/POST`, nem escreve dados.
- Se o JSON de versão **não expuser** o CPU, relata `F11_H1B_CPU_LIMIT_NOT_CONFIRMED`, sem inferir 30 s/60 s. Verificar então manualmente **Cloudflare Dashboard → Workers & Pages → lunaris-licita → Settings → CPU time limit**, observando a implantação ativa. Mesmo 60 s declarado na versão **não homologa** `cpuTimeMs` ou a carga remota.
- Se houver rollout gradual, verificar **todas** as versões servindo tráfego; um único limite de 60 s não basta se outro Worker recebe parte das requisições.
- Nenhum dado de segredo, token ou JSON completo deve ser colado no chat; encaminhar apenas as linhas `F11_H1B_*`.

**Comando único previsto para Windows** após `git pull --ff-only`:

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\tools\f11-h1b-cpu-deploy-readonly.ps1
```

**Ainda não executado pelo operador.** Não declarar H1B PASS nem 60 s CPU confirmados antes da resposta real. Se a CLI não expuser limite ou houver erro de permissão/formato, preservar estado e usar dashboard somente em leitura. Não acionar alterações no dashboard neste gate.

## Próximos gates

- **H1C — NÃO AUTORIZADO:** projetar Worker de laboratório real isolado, tenant e D1 com dados exclusivamente fictícios, limite 60 s configurado e observabilidade de `cpuTimeMs`, `exceededCpu`, tentativas e taxa de erros; 93 NEXT com checkpoint e reconciliação sintética. Separar aprovação de criação/deploy/custo.
- **H2 — NÃO AUTORIZADO:** JWT Access real + Drive apenas com conta de teste, PDF real de teste, nenhuma conta histórica.
- **H3 — NÃO AUTORIZADO:** revisão #67–#71, backup PROD, migrations M016–M018 e cutover sujeito a nova aprovação. Preservar R141/R142/HML/PROD e não repetir import.
