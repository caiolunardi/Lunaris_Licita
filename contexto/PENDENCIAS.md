# Pendências — Licita

- **LICITA-P001 (concluída):** 103/103 blobs legados preservados com o mesmo SHA; repositório privado verificado na integração da PR #1.
- **LICITA-P002 (parcial):** testes Node (4/4) e verificador de contexto aprovados na CI de `main` [run 42284586322](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/42284586322); build Wrangler conectado continua não comprovado.
- **LICITA-P003 (concluída no escopo):** responsável autorizou explicitamente commits e merge do bootstrap; PR #1 integrada em `fe4af3e8885547dec63e7fdef1987e7d30cf259e`. A autorização não se estende automaticamente a deploy ou migração de dados.
- **LICITA-P004:** configurar aplicação Self-hosted no Cloudflare Access para `licita.lunaris.dev.br`, Google IdP e lista explícita de e-mails; testar bloqueio de usuário não autorizado.
- **LICITA-P005:** associar domínio/HTTPS e testar Worker, health, API fechada, URLs workers.dev e previews desativadas; registrar deploy real.
- **LICITA-P006:** migrar dados Sheets para D1 e anexos Drive para R2 em projeto separado e com backups.
- **LICITA-P007:** detalhar implementação futura da política de arquivamento após 24 meses; não eliminar documentação por prazo operacional.
- **LICITA-P008:** confirmar rotação de Client Secret anteriormente exposto, sem registrar o segredo.
- **LICITA-P009:** adicionar lockfile e validar `wrangler deploy --dry-run` em ambiente com pacotes disponíveis antes de release.
