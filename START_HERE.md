# Comece aqui — Lunaris Licita

| ID/alias | Função | Local | Situação |
| --- | --- | --- | --- |
| `licita`, Lunaris Licita | Novo aplicativo Cloudflare | `web/`; [STATUS](STATUS.md); [CONTINUIDADE](contexto/CONTINUIDADE.md) | BOOTSTRAP_PUBLICADO (somente página informativa) |
| `licita-legado`, Lunaris Apps Script | Snapshot histórico para migração futura | `historico/apps-script-v0.7.0/` | HISTORICO |

O Apps Script/Sheets/Drive real não foi migrado nem alterado. A [migração integral de dados e anexos](docs/migration/PLANO_MIGRACAO_INTEGRAL_LEGADO_V0_1.md) é **obrigatória como fase final após o novo aplicativo estar pronto e homologado**; esta decisão não autoriza importação agora. Para retomar: [AGENTS](AGENTS.md) → STATUS → CONTINUIDADE → Git/PR/CI/Cloudflare. Os testes históricos não provam execução do Worker.
