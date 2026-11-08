# ADR — F10 Gabi, segurança da IA e release visual sem dados reais

Data 08/11/2026. [PR F10 #31](https://github.com/caiolunardi/Lunaris_Licita/pull/31) empilhada em F9 `80c7bf58a0633e86af46ad1b041e037530746136`. A rodada 033 é implementação local + preparação para exibir as telas, não homologação da IA em produção.

## Escopo da Gabi
- Interface conversacional responsiva com empresa ativa, perguntas sugeridas, respostas, fontes clicáveis para telas permitidas, recusa a ações de escrita e histórico somente em memória do componente. Ao fechar, trocar empresa ou recarregar, a conversa é descartada.
- Usuário sem sessão pode optar pela **demonstração fictícia** em Identidade e acesso. Nesta modalidade não existem consultas externas ou ao banco.
- Worker `f10-gabi.mjs` GET /capabilities e POST /ask somente local Miniflare, F1/F10 test_local_only, D1, JWT Access RS256 com JWKS, sessão não revogada, membership da empresa, autorização READ por entidade e negativas R7. Consulta conta a pagar, licitação, cotação verificada, orientação documental sem abrir bytes; sem SQL livre, sem busca em conteúdo de arquivos, sem mensagem ou operação mutável.
- Para títulos, a existência de restrições negativas agregadas interrompe a resposta, em vez de somar títulos ocultos. Legado ou valores PENDENTE/INCONSISTENTE nunca viram fatos financeiros confirmados.
- Fonte e URL vêm SOMENTE do servidor numa allowlist estática `/contas-pagar`, `/licitacoes`, `/cotacoes`, `/documentos`, `/ajuda`. O modelo não pode adicionar links ou assumir acesso.
- GET de capacidades sinaliza se Gemini está realmente habilitado. Sem chave/gate, Gabi responde de modo determinístico na sessão de laboratório. Não inventa fonte.

## Gemini como explicação, não como decisor
- `f10-gemini.mjs` oferece integração REST `models/gemini-2.5-flash:generateContent` usando cabeçalho `x-goog-api-key` com **secret do Worker**, nunca frontend, repositório, prompt, HTML nem log. Modelo fixo, sem URLs arbitrárias, timeout de 5s, saída limitada a 180 tokens/1200 caracteres; indisponibilidade ou resposta insegura retorna frase determinística, sem retry.
- O Gemini só recebe até cinco fatos tipados: ID, data civil, quantia em centavos, preço, ano, estado normalizado. Não recebe texto livre de documentos, edital, nota, beneficiário, CPF, e-mail, payload bancário ou token; a pergunta do próprio usuário é limitada a 400 caracteres.
- O host escolhe o domínio da pergunta antes do modelo; não há ferramentas de modelo, function calling, SQL gerado por LLM, R2 download nem capacidade de execução. Prompt injection tentando executar pagamentos/editar/exfiltrar é recusado; não confiar em resposta de modelo como comprovação documental. Interface marca o texto gerado e exige leitura da fonte.
- Chave sem flags não ativa Gemini: para laboratório explícito exige `F1_RUNTIME_ENABLED=F10_RUNTIME_ENABLED=F10_GEMINI_ENABLED=test_local_only`, host local, D1 e Access de teste. **No deploy visual público todas as flags e todos os bindings D1/R2 continuam ausentes**.

## Modo de publicação visual — mudança autorizada
- A raiz `wrangler.jsonc` passa a apontar `./web/ui/worker/index.mjs`, assets compilados em `./web/ui/dist/client`; nome do Worker `lunaris-licita` e data de compatibilidade root preservados; workers.dev e preview_urls desligados. O Worker intercepta `/api`, `/api/*` e `/health`; assets SPA são servidos pela camada estática. Sem binding financeiro, F1–F10 retornam 503 nas APIs, nenhum login de demonstração confere autorização real.
- Construção de assets: `npm run build:visual` na raiz. Cloudflare Workers Builds **não honra o campo build.command do Wrangler**: o build command precisa ser configurado no dashboard Cloudflare. Ver [runbook](../operations/RELEASE_VISUAL_F10_V1.md).
- O Cloudflare Access existente no domínio deve continuar protegendo **todos** os caminhos, inclusive assets, e o responsável fará smoke positivo/negativo. Não desproteger site nem colocar chaves Gemini antes de E5/E6.

## Gates
- F10 read-only local e publicação visual de UI são aprovações distintas. R7 E5 funcional, E6 adversarial, D1/R2 real, e-mail, Google Drive/backup, controle de quota de Gemini, red-team de prompt injection e testes com pessoas leigas continuam pendentes.
- A merge na main foi solicitada pelo responsável apenas para inspeção **visual humana**. Não equivale a liberar operações financeiras, IA real ou homologação de dados reais. Auditoria ocorrerá após disponibilização das telas, sem retirar proteções de produção.

[API](F10_API_CONTRACT_V1.md) · [provas](F10_TEST_MATRIX_V1.md) · [runbook](../operations/RELEASE_VISUAL_F10_V1.md) · [rodada 033](../../contexto/rodadas/LICITA-ROD-20261108-033-f10-gabi-visual.md).
