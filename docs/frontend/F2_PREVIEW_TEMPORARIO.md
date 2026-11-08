# Prévia visual F0–F2 — Worker TEMPORÁRIO e isolado

Esta branch de preview é derivada do SHA `6e430846` da PR #23, sem alterações nas funções da F2. O arquivo `web/ui/wrangler.preview.jsonc` define apenas o Worker `lunaris-licita-visual-f2`, com `workers_dev=true` e URLs de preview, sem D1/R2 e sem domínio produtivo.

O workflow `.github/workflows/f2-visual-preview-temporary.yml` roda **somente no push da branch `preview/f2-visual-20261108`**, usa `npm ci`, compila Vite com `CLOUDFLARE_VITE_WRANGLER_CONFIG_PATH` e tenta `npx wrangler deploy --temporary` em conta temporária gerenciada pelo Wrangler. A conta e os recursos expiraram por padrão em 60 minutos se não reivindicados. Não se deve reivindicar esta conta como produção.

As telas `/`, `/identidade`, `/orgaos`, `/fornecedores`, `/componentes` e `/desempenho` podem ser experimentadas. Para acessar as listas e formulários, abrir `/identidade`, escolher **Duas empresas fictícias** e selecionar uma. Nenhuma ação da demo usa D1 real ou persiste ao atualizar a página.

A API F1/F2 remota responde HTTP 503 sem binding, flags e hostname de laboratório; **não há login funcional, gravação ou dados reais**. Gabi está somente visual. **Não rodar `npx wrangler deploy` no diretório raiz nem mudar `wrangler.jsonc` original.**

Se o workflow temporário exigir vinculação/aceite da conta do usuário, interromper em vez de instalar segredos ou usar tokens. Nunca imprimir/compartilhar `claimToken` da URL de claim como link público.
