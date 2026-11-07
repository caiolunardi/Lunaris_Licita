# Comece aqui — Lunaris Licita

| ID/alias | Função | Local | Situação |
| --- | --- | --- | --- |
| `licita`, Lunaris Licita | Novo aplicativo Cloudflare | `web/`; [STATUS](STATUS.md); [CONTINUIDADE](contexto/CONTINUIDADE.md) | BOOTSTRAP_PUBLICADO (somente página informativa) |
| `licita-legado`, Lunaris Apps Script | Snapshot histórico para migração futura | `historico/apps-script-v0.7.0/` | HISTORICO |

**Direção vigente:** concluir o núcleo do Apps Script, usando o [Órbita como fonte seletiva de funcionalidades](docs/architecture/CONVERGENCIA_ORBITA_NUCLEO_V1.md), sem criar um segundo produto ou introduzir suas 88 tabelas no D1. [Plano do núcleo e gates](docs/roadmap/EXECUCAO_NUCLEO_V1.md). Reauditoria da DDL PR #9 segue bloqueante, sem D1 remoto. 

Para arquitetura consulte a [DDL V1 física e sua validação local](docs/architecture/DDL_V1_VALIDACAO_LOCAL.md) na PR #7, o [modelo relacional candidato v1](docs/architecture/MODELO_RELACIONAL_CANDIDATO_V1.md), a [matriz de 350 campos do contrato](docs/architecture/MATRIZ_COBERTURA_LEGADO_V1.md) e os [testes exigidos antes da DDL](docs/architecture/CONTRATOS_TESTES_RELACIONAIS_V1.md). Na PR #9 foi documentada a [remediação dos 12 achados](docs/architecture/REMEDIACAO_AUDITORIA_DDL_V1_R.md) e o [contrato dos boletos avulsos/recorrentes](docs/architecture/CONTRATO_NEGOCIO_V1_R.md). A DDL remediada só passou em SQLite e Wrangler local: não está autorizada para D1 remoto. O Apps Script/Sheets/Drive real não foi migrado nem alterado. A [migração integral de dados e anexos](docs/migration/PLANO_MIGRACAO_INTEGRAL_LEGADO_V0_1.md) é **obrigatória como fase final após o novo aplicativo estar pronto e homologado**; esta decisão não autoriza importação agora. Para retomar: [AGENTS](AGENTS.md) → STATUS → CONTINUIDADE → Git/PR/CI/Cloudflare. Os testes históricos não provam execução do Worker.
