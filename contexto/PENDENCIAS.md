# Pendências — Licita

- **LICITA-P001:** verificar que todos os blobs legados foram movidos sem alteração e que o repositório permanece privado.
- **LICITA-P002:** verificar testes Node e contexto; inspecionar CI e build Wrangler conectado (não comprovado por testes unitários).
- **LICITA-P003:** obter revisão e autorização para integrar o PR; não há aceite de merge presumido.
- **LICITA-P004:** configurar aplicação Self-hosted no Cloudflare Access para `licita.lunaris.dev.br`, Google IdP e lista explícita de e-mails; testar bloqueio de usuário não autorizado.
- **LICITA-P005:** associar domínio/HTTPS e testar Worker, health, API fechada, URLs workers.dev e previews desativadas; registrar deploy real.
- **LICITA-P006:** migrar dados Sheets para D1 e anexos Drive para R2 em projeto separado e com backups.
- **LICITA-P007:** detalhar implementação futura da política de arquivamento após 24 meses; não eliminar documentação por prazo operacional.
- **LICITA-P008:** confirmar rotação de Client Secret anteriormente exposto, sem registrar o segredo.
- **LICITA-P009:** adicionar lockfile e validar `wrangler deploy --dry-run` em ambiente com pacotes disponíveis antes de release.
