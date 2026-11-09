## Tipo de PR
- [ ] Promoção do laboratório público para a branch privada integration
- [ ] Release final para a main privada (somente após E5/E6 e autorização explícita)

## Origem e CI
- Repositório público: caiolunardi/Lunaris_Licita_Public
- SHA completo de origem (main pública):
- PR pública de origem:
- Check Secret scan (full reachable history):
- Check Automated tests and UI build:
- Ambos os checks passaram no mesmo SHA? [ ] Sim [ ] Não

## Escopo promovido
- Fase/funcionalidade:
- Arquivos promovidos (lista explícita):
- Migrations incluídas (somente versionadas; nenhuma execução remota implícita):
- Exceções à allowlist (justificativa e revisão):

## Validação
- [ ] Script tools/promote-public-lab.mjs executado, quando aplicável
- [ ] Diff completo revisado
- [ ] git diff --cached --check aprovado
- [ ] Testes locais aplicáveis executados
- [ ] Nenhum arquivo Wrangler/configuração de ambiente copiado
- [ ] Nenhum contexto privado, secret, dado real ou documento copiado
- [ ] Nenhuma deleção implícita de arquivo privado
- Resultado e evidências:

## Segurança e release
- [ ] Nenhum D1/R2 remoto, Drive, e-mail, Gemini ou dado legado foi acessado
- [ ] Nenhum deploy foi iniciado por esta promoção
- [ ] Esta PR tem como destino integration, não main (exceto release final autorizado)
- Riscos, ressalvas e pendências:

## Aprovação
- Decisão do responsável:
- SHA final integrado:
