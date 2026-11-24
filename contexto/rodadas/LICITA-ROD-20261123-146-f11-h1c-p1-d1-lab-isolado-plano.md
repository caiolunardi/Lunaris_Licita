- **ID:** `LICITA-ROD-20261123-146`
- **Sistema:** `licita`
- **Protocolo:** `context/v1`
- **Estado da rodada:** `PLANEJADA`

# R146 — H1C-P1: autorização para provisionamento mínimo e isolado

**Data:** 23/11/2026  
**Situação operacional:** `R145_H1C_P0_11_OF_11_WINDOWS_PASS_P1_NOT_AUTHORIZED`  
**Ramo:** `feat/f11d-reconciliacao-anexos-20261120`, [PR #71](https://github.com/caiolunardi/Lunaris_Licita/pull/71) **draft**.

## Evidência anterior

- R142: restauração de backup HML em **D1 temporário distinto** `lunaris-licita-r142-restore-20261123-2566ac5a`, conferência lógica e 9/9 Windows PASS. Esse D1 já contém dados privados da HML: **não reutilizar**.
- R143: 486 registros **fictícios**/21 abas, 1474 statements/93 NEXT Miniflare local, FKs=0, `CONFERENCIA`, tenant inativo.
- R144: um Worker `lunaris-licita` ativo recebendo 100%; CPU 60000 ms configurado pelo gestor no Dashboard (CLI não expôs CPU).
- R145: `wrangler.jsonc` versionado em 60000 ms, nenhuma publicação; LAB configurado com D1 UUID impossível e Worker 503 sem rota, **11/11 testes offline Windows PASS**.

## Autorização a solicitar: passo P1A (apenas um banco D1 novo vazio)

**O gestor ainda NÃO autorizou P1A.** Requer decisão expressa antes de qualquer criação remota:

> Autorizo criar **um único D1 novo, vazio e descartável**, exclusivo do laboratório H1C, com nome `lunaris-licita-f11-h1c-` seguido de data UTC e sufixo aleatório, **sem importar backup, criar Worker, publicar endpoints, executar migrations, conectar Drive/R2 ou tocar PROD/HML/R142**.

### Guardas para o executor futuro

1. Primeiro rodar testes locais, revalidar `wrangler.jsonc` PROD (D1 id `8f844480-af15-4917-9d48-1a0b40e9f7ec` e `cpu_ms=60000`) e `wrangler.hml.jsonc` com placeholders de segurança.
2. Ler uma única lista D1 da conta atual por `wrangler d1 list --json` e identificar `lunaris-licita-prod`, `lunaris-licita-hml` e o D1 temporário R142; rejeitar qualquer colisão de nomes ou UUID e qualquer D1 H1C previamente criado (nunca criar duplicados).
3. Gravar **journal privado antes da criação**, contendo nome e estágio `CREATE_ATTEMPTED`, na pasta `%LOCALAPPDATA%\LunarisLicita\H1C\`, nunca no Git.
4. Usar somente `wrangler d1 create <nome-novo> --update-config=false` na conta autorizada. Documentação oficial confirma que `d1 create` opera sobre recursos remotos e `--update-config` evita mudanças nos bindings. Referência: https://developers.cloudflare.com/d1/wrangler-commands/ .
5. Pós-criação, **somente leitura no D1 novo**, verificar identidade/UUID não coincidente e `sqlite_master` sem tabelas da aplicação; se status CLI incerto, interromper e reconciliar o journal + lista remota, sem segundo `create`.
6. **Não modificar** `wrangler.f11-h1c.lab.jsonc` (UUID placeholder e Worker 503 continuarão bloqueados), `wrangler.jsonc`, PROD, HML, D1 R142 ou outros recursos. Não executar import, `d1 execute --file`, migrations, deploy, `versions upload`, flags, cron ou limpeza.
7. Log externo deve incluir somente nome do novo D1, confirmação de isolamento/ocupação zero e estados, nunca credenciais/UUIDs de bancos existentes/linhas privadas. Nenhum D1 poderá ser deletado sem autorização separada.

**Importante:** a R146 ainda não possui executor de criação autorizado. Não converter o plano em comando para o gestor até haver aprovação inequívoca.

## Depois do P1A (etapas separadas)

**P1B — Worker sem rota:** somente após validação P1A e autorização específica. Preparar config LAB apontando para o UUID novo, mas sem alterar binding PROD/HML. O Worker de laboratório nasce **sempre retornando HTTP 503**, sem workers.dev, rotas ou previews, com CPU 60000. Um Worker assim não pode ser invocado para aferir CPU; sua criação apenas prova segregação, não desempenho.

**P1C — acesso à ferramenta de teste:** definir **host/domínio de laboratório diferente do produtivo** e configurar proteção Cloudflare Access **antes de habilitar qualquer endpoint**, com principal sintético, verificação JWT de audiência/issuer e negativas 401/403, usuário real apenas com controle aprovado. Sem conta `lunaris.licitacoes@gmail.com`, documentos privados ou tokens no Git.

**P2 — carga remota:** instrumentar o mesmo fluxo F11 BEGIN + 93 NEXT (lotes de 16 INSERT) + FINISH, 486 linhas sintéticas, sete referências documentais fictícias, checkpoint CAS/readback e FK zero. Medir `cpuTimeMs` do Workers Logs por requisição, `wallTimeMs`, outcome, 1102/`exceededCpu`, custos e p50/p95/p99, identificando versão e Worker LAB. CPU 60s versionado **não prova desempenho**. Ensaio de PDFs usando apenas arquivos fabricados sem dados pessoais e Drive/R2 separado em etapa subsequente. Documentação: https://developers.cloudflare.com/workers/platform/limits/ .

**P3 — reconciliação e eventual promoção:** qualquer release do tenant deve permanecer bloqueada até anexos e integridade conferidos. M016–M018 em PROD/HML, flags, import da planilha real, automações de e-mail, deploy produtivo e cutover exigem autorização independente após revisão dos PRs #67–#71.

## Estado de autorização

| Ação | Autorização |
|---|---|
| Documentar R146 e escrever código de testes offline | Permitida nesta rodada |
| Criar **um** D1 vazio H1C exclusivo de laboratório | **AGUARDA autorização expressa** |
| Alterar bindings LAB com UUID novo | Aguardar P1A e aprovação específica |
| Criar/publicar Worker LAB, configurar Access, abrir URL | **Não autorizada** |
| Migrar M016–M018, importar 486 registros reais, transferir 17 PDFs | **Não autorizada** |
| Excluir D1 R142 ou qualquer banco, mudar PROD/HML | **Não autorizada** |
