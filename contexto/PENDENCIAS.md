# Pendências — Licita

- **LICITA-P001 (concluída):** 103/103 blobs legados preservados com o mesmo SHA; repositório privado verificado na integração da PR #1.
- **LICITA-P002 (parcial):** testes Node (4/4) e verificador de contexto aprovados na CI de `main` [run 42284586322](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/42284586322); pipeline Cloudflare exibiu inicialização, clone, instalação e deploy concluídos, mas o SHA exato do artefato implantado ainda não foi comprovado.
- **LICITA-P003 (concluída no escopo):** responsável autorizou explicitamente commits e merge do bootstrap; PR #1 integrada em `fe4af3e8885547dec63e7fdef1987e7d30cf259e`. A autorização não se estende automaticamente a deploy ou migração de dados.
- **LICITA-P004 (teste funcional positivo/negativo observado):** Cloudflare Access `All traffic` com política própria de e-mails `Allow` e Google; capturas do responsável mostram conta autorizada entrando e conta não autorizada recebendo negação. Teste de contorno de rotas alternativas e revisão de regras continuam pendentes.
- **LICITA-P005 (parcial):** domínio HTTPS e página inicial exibidos; capturas do responsável confirmaram corpo JSON de `/health` (`status=ok`, `phase=bootstrap`, `data=not_connected`) e `/api/boletos` (`error=not_found`), mas não mostram os códigos HTTP. Confirmar 404 real, SHA exato implantado e ausência de URLs alternativas; `workers.dev`/preview estavam desativadas no painel anterior.
- **LICITA-P006:** migrar dados Sheets para D1 e anexos Drive para R2 em projeto separado e com backups.
- **LICITA-P007:** detalhar implementação futura da política de arquivamento após 24 meses; não eliminar documentação por prazo operacional.
- **LICITA-P008 (parcial):** responsável confirmou em conversa a **substituição** da Client Secret OAuth anteriormente exposta (registro: [rodada 004](rodadas/LICITA-ROD-20261106-004-confirmacao-oauth.md)). **Revogação/exclusão da chave antiga permanece não confirmada**; nenhuma credencial deve ser registrada. A confirmação humana não é verificação técnica independente.
- **LICITA-P009:** adicionar lockfile e validar `wrangler deploy --dry-run` em ambiente com pacotes disponíveis antes de release.

- **LICITA-P010 (planejamento):** revisar modelo D1/R2 v0.1 (decisões D1-M01 a D1-M08) e inspecionar dados efetivos em fonte autorizada antes de escrever migrations executáveis. Nenhum D1/R2 criado.
