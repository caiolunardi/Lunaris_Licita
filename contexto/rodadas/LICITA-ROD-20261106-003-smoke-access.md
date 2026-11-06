# LICITA-ROD-20261106-003 — Publicação do bootstrap e testes de acesso

- **Sistema:** `licita`
- **Protocolo:** `context/v1`
- **ID:** `LICITA-ROD-20261106-003`
- **Corte/fuso:** 2026-11-06, America/Sao_Paulo
- **Estado da rodada:** `RELATORIO_RECEBIDO` (evidência por capturas do responsável, não teste independente de segurança)
- **Origem:** relatos e capturas do responsável na conversa durante a configuração manual do Cloudflare.
- **Fonte de código conhecida:** `main@d69049aec819f5aa86aa55bcd8c3b91937ee33a3`, merge da PR #2, anterior ao registro; o SHA exato que o Cloudflare publicou **não foi identificado nas capturas**.
- **Executores:** responsável humano no Cloudflare; assistente apenas registra observações no GitHub.
- **Verificação independente:** `NAO_VERIFICADO`.
- **Aceite humano de segurança:** `NAO_VERIFICADO`.
- **Âncora Git:** `Licita-Round: LICITA-ROD-20261106-003`.

## Evidências observadas, com alcance limitado

1. Captura Cloudflare `Deployments`: branch `main`, repositório `caiolunardi/Lunaris_Licita`, comando `npx wrangler deploy`, fases inicialização, clone, instalação e deployment com sinal verde.
2. Captura Cloudflare `Access`: `Worker Access`, escopo `All traffic`, política própria `Acesso pessoal ao Licita`, ação `Allow` e duas contas autorizadas; sem registrar os e-mails.
3. Captura Cloudflare `Domains`: `licita.lunaris.dev.br` listado em produção; URLs de produção `workers.dev` e preview mostradas desativadas no painel.
4. Captura do navegador: a página informativa `Lunaris Licita` carregou em `https://licita.lunaris.dev.br` após o responsável informar que efetuou login com conta permitida.
5. Captura do navegador com conta não autorizada: tela Cloudflare Access `That account does not have access.`, com opção de login Google. Teste negativo funcional **observado pela captura**.

As capturas foram compartilhadas na conversa, **não foram copiadas para o repositório nem podem ser recuperadas autonomamente a partir deste registro**. Isto é descrição fiel de evidência recebida, não atestado independente de todos os controles.

## Limites e gates pendentes

- O segredo OAuth apareceu numa captura anterior; **não há confirmação de rotação/revogação**.
- Nenhum teste autenticado de `/health`, `/api/boletos`, JWT de backend, caminhos alternativos do Worker ou novo usuário foi executado por este agente.
- Nenhum banco D1, bucket R2, dados financeiros ou arquivos reais migrados; a versão Google Apps Script permanece independente.
- Ausência de SHA específico do deployment não permite atestar que o domínio executa exatamente a revisão `main` indicada.
- Homologação de segurança completa permanece **pendente**, apesar dos testes positivo e negativo terem funcionado.

## Próxima ação

Confirmar rotação do Client Secret com o responsável, registrar smoke técnico autenticado e revisar URLs/rotas alternativas antes de declarar o gate de autenticação integralmente homologado. A migração de dados requer mandato e critérios próprios.
