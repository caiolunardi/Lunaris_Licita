# Licita — contexto operacional

- **Sistema:** `licita`
- **Protocolo:** `context/v1`
- **Estado da adoção:** `PILOTO`
- **Corte:** 2026-11-06, America/Sao_Paulo

## Por que este sistema guarda contexto
Os ciclos de licitações, financeiro, anexos e desenvolvimento ultrapassam uma conversa. O repositório do próprio aplicativo conserva estado e provas para retomada independente.

## Marco Zero
Código legado fixado na main `bb494f88d55224b294c3eeacef1848be5a2f5664`. Não reconstruir decisões anteriores não documentadas nem presumir a implantação Google atual.

## Como foi concebida
O responsável solicitou arquivamento do Apps Script, preparação do Worker, login Google externo e adoção de contexto aplicado ao Licita, sem executar deploy de produção.

## Onde ficam as fontes de verdade
| Assunto | Fonte | Conferência |
| --- | --- | --- |
| Código | Git/PR | Hash/diff |
| Estado atual | [STATUS](../STATUS.md) | Git e Cloudflare |
| Eventos | [RODADAS](RODADAS.md) | Registro/prova |
| Pendências | [Pendências](PENDENCIAS.md) | Revisão |
| Deploy | [Guia](../docs/DEPLOY_CLOUDFLARE.md) | Config e ambiente |
| Legado | `historico/apps-script-v0.7.0/` | Blobs do Git original |

## Como é alimentada
Registrar prova e evento material, alterações realmente afetadas, índice e STATUS por último quando houve mudança de checkpoint. Teste local não é CI; CI não é deploy. Falta de escrita implica REGISTRO_PENDENTE.

## Retomada a frio
Ler AGENTS, START_HERE, STATUS e CONTINUIDADE; confrontar Git, PR, CI, configuração e Cloudflare. Dados recuperados não criam novas autorizações.

## Privacidade e autorização
Não versionar segredos, IDs operacionais, dados pessoais ou anexos reais. O histórico pertence ao repo privado. Não exigir leitura de biblioteca externa na operação.

## Verificação
`context.config.json` e `tools/verify-context.mjs` conferem estrutura, não autenticidade, produção nem segurança. Revisar semanticamente.
