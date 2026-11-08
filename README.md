**Worker HML preparado OFFLINE (sem publicação):** [runbook R7 E5 HML](docs/operations/R7_E5_HML_WORKER_OFFLINE.md) · `wrangler.hml.jsonc` com UUID D1 fictício, R2 não provisionado e entrypoint 503. CI executa `--dry-run` com guards. Não usar esse arquivo para deploy: falta autorização e configuração real privada, Access, R2, Drive/backup; Worker de produção na `main` permanece intocado.

# Lunaris Licita

**Checkpoint vigente (07/11/2026, São Paulo):** as **13 migrations foram aplicadas e autovalidadas exclusivamente no D1 de homologação `lunaris-licita-hml`**, com resultado exibido `SUCESSO | 0013 | 49 tabelas | FK OK | quick_check OK`. Não repetir migrations. O Worker público segue como bootstrap e **não foi ligado ao D1 HML**; não houve migração operacional de dados e anexos históricos nem liberação da produção. **Próxima etapa: E5 homologação externa** (diagnóstico Workers Builds, isolamento HML, R2/Access, Drive e backup independente); E6 auditoria depois. PR #19 draft; `READY_PARA_D1_REMOTO=NO` para produção/release. [STATUS](STATUS.md) · [continuidade](contexto/CONTINUIDADE.md).


- [START_HERE](START_HERE.md): mapa do aplicativo e histórico.
- [STATUS](STATUS.md): checkpoint vigente.
- [Instruções de deploy](docs/DEPLOY_CLOUDFLARE.md).
- [Continuidade](contexto/CONTINUIDADE.md).
- [Modelo relacional candidato v1](docs/architecture/MODELO_RELACIONAL_CANDIDATO_V1.md) — desenho ainda sob revisão de negócio.
- [DDL V1 SQLite STRICT, testes locais e limites](docs/architecture/DDL_V1_VALIDACAO_LOCAL.md) — somente na PR #7, **não aplicada no D1 remoto**.
- [Contrato de domínio V1-R](docs/architecture/CONTRATO_NEGOCIO_V1_R.md) e [remediação dos 12 achados](docs/architecture/REMEDIACAO_AUDITORIA_DDL_V1_R.md) — PR #9, sem deploy remoto.
- [R2: fidelidade histórica de parcelas/boletos/recebimentos](docs/architecture/REMEDIACAO_R2_FIDELIDADE_LEGADO_V1R.md) — PR #13, testes locais, sem deploy remoto.
- [R3: integridade NATIVO e guarda de pais](docs/architecture/REMEDIACAO_R3_INTEGRIDADE_NATIVA_V1R.md) — PR #15, somente local.
- [R4: propriedade, proveniência, títulos pagos e DELETE](docs/architecture/REMEDIACAO_R4_PROPRIEDADE_PROVENIENCIA_V1R.md) — PR #16, migrations sequenciais `0001` + `0002`; **209 testes SQLite e D1 local**, sem D1 remoto.
- [R5: consultas de saldos, ciclos e trilha documental](docs/architecture/REMEDIACAO_R5_CONSULTAS_CICLOS_HIGIENE_V1R.md) — PR #17, `0001` + `0002` + `0003` locais; **239 testes SQLite + D1 local**, sem banco remoto.
- [R6: identidade externa, capturas e vínculos documentais tipados](docs/architecture/REMEDIACAO_R6_PORTAS_EXTENSAO_V1R.md) — PR #18, migration aditiva `0004` após `0001`–`0003`; **283 testes SQLite + Wrangler D1 local**, sem D1 remoto.
- [R7 etapa 5/6 — infraestrutura LOCAL preparada, homologação externa BLOQUEADA](docs/architecture/REMEDIACAO_R7_ETAPA5_INFRA_LOCAL.md) — OAuth Drive refresh, preflight D1/R2/Access/backup e Wrangler dry-run concluídos; check Cloudflare Workers Builds com falha e sem logs, HML real/backup/Access pendentes. [Runbook E5](docs/operations/R7_E5_HML_GATES.md). E6 final aguardando gates, sem deploy/merge.

- [R7 etapa 4/6 — arquivamento e restauração com adapters Drive/backup LOCAL IMPLEMENTADA](docs/architecture/REMEDIACAO_R7_ETAPA4_ARQUIVAMENTO_LOCAL.md) — `0013`, stream binário até 8 MiB, gate 24m/30d, reconciliação admin sem delete R2; nenhum Drive/backup real conectado; PR #19 draft, próxima E5/E6.
- [R7 etapa 3/6 — IAM e revogação com escopo por entidade LOCAL CONCLUÍDO](docs/architecture/REMEDIACAO_R7_ETAPA3_IAM_LOCAL.md) — migration `0012`, 123 Workerd, 113 Node, 5 testes SQLite IAM, [CI técnica 42412122405](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/42412122405); PR #19 draft, nenhum deploy/merge/D1 remoto. Próxima etapa E4, E5/E6 pendentes.
- [R7 etapa 2/6 — cobertura funcional local de 58 contratos CONCLUÍDA](docs/architecture/ENCERRAMENTO_R7_ETAPA2_LOCAL_58_CONTRATOS.md) · [matriz e provas nomeadas](docs/architecture/MATRIZ_R7_58_CONTRATOS.md) — **58 WORKERD_LOCAL, 0 APROVADO_E2E**, 115 HTTP Workerd, 113 Node, 342 SQLite e migrations `0001`–`0011` D1 local; PR #19 continua draft, sem merge, deploy ou migração real. R7 global segue nas etapas 3–6.
- [Matriz de 350 campos](docs/architecture/MATRIZ_COBERTURA_LEGADO_V1.md) e [58 contratos de teste](docs/architecture/CONTRATOS_TESTES_RELACIONAIS_V1.md).

O aplicativo antigo Apps Script foi preservado em `historico/apps-script-v0.7.0/`, com os próprios blobs Git originais. Não é compilado, importado ou executado pelo novo Worker.

A aplicação nova está em `web/`, com configuração `wrangler.jsonc` na **raiz do repositório** para que a tela do Cloudflare use `npx wrangler deploy` sem comando adicional.

Testes locais: `npm run check`, três suítes Python SQLite descritas no [guia da DDL V1](docs/architecture/DDL_V1_VALIDACAO_LOCAL.md) e [regressões da PR #9](tests/test_ddl_v1_regressoes_auditoria.py). A CI executa smoke Wrangler usando config fictícia de teste; nunca usar `--remote` nesta etapa. Deploy apenas após revisão, integração e política Cloudflare Access específica. O login Google é configurado no Cloudflare, não neste código. Não versionar credenciais ou dados financeiros.

**Preparação D1 HML (R7 E5):** [procedimento read-only e restauração](docs/operations/R7_E5_D1_HML_PREPARACAO.md) e `node tools/d1-hml-preflight.mjs`. Confere hashes das 13 migrations sem tocar Cloudflare; o banco `lunaris-licita-hml` ainda não foi inspecionado diretamente, nenhuma migration remota foi executada e `READY_PARA_D1_REMOTO=NO`.
