# R7 E5 — preparar Cloudflare Access do hostname HML antes de publicar Worker

**Situação:** bucket R2 `lunaris-licita-hml-anexos` comprovado por screenshot, sem custom domain e URL pública de desenvolvimento. **Access HML ainda NÃO comprovado nem Worker publicado.** Os passos abaixo são operações do responsável no painel, não foram executados automaticamente. O nome de hostname é uma proposta, não DNS ou rota existente.

## Decisão de isolamento

- Produção: `licita.lunaris.dev.br` ligada ao Worker `lunaris-licita` e branch `main`, **não alterar**.
- Homologação proposta: `licita-hml.lunaris.dev.br` ligada futuramente a um Worker distinto `lunaris-licita-hml`. **Não criar DNS, domínio customizado nem publicar Worker agora.**
- Bucket HML `lunaris-licita-hml-anexos` privado; **não habilitar R2 Public Development URL nem Custom Domains**.
- Configuração de código `wrangler.hml.jsonc` ainda deliberadamente usa D1 UUID zerado e nome de bucket inexistente; não substituir esses valores nem publicar o candidato sem nova revisão explícita.
- O Worker HML candidato responde HTTP 503 e não importa rotas financeiras. **503 não é substituto para Access**.

## 1. Criar a política Access de HML antes do roteamento

1. No Cloudflare, entrar em **Zero Trust > Access controls > Applications**. Selecionar **Create new application > Self-hosted and private** (ou a nomenclatura exibida pelo painel).
2. Em **Add public hostname**, selecionar o domínio `lunaris.dev.br` (se a zona estiver disponível). Preencher subdomínio `licita-hml`. Usar a raiz/todos os caminhos, sem excluir `/api`, `/health` etc.; não criar regra de `Bypass` por caminho. Se o domínio não aparecer, interromper para conferir conta/zona.
3. Nome de aplicação sugerido: **Lunaris Licita HML**. Selecionar o Google IdP já configurado, **apenas se for o provedor correto e estiver autorizado**. Criar política de **Allow** com **e-mail exato** do operador (e eventualmente outros testers expressamente designados); não usar `Everyone`, e-mail genérico por domínio ou `Bypass`. Evitar compartilhar e-mails/segredos no repositório ou chat.
4. Revisar sessão/reauthentication e evitar mecanismo alternativo mais amplo sem decisão explícita. Salvar a aplicação Access, **sem implantar nem vincular o Worker ou DNS no mesmo passo**.
5. Registrar captura do **nome da aplicação**, **hostname completo**, **política Allow por e-mail específico**, ausência de Bypass, status. Ocultar endereços de e-mail/dados pessoais se não forem necessários; não capturar tokens.

## 2. Gates antes de Worker HML

- Confirmar que a política foi **criada e corresponde ao hostname exato** planejado; `licita.lunaris.dev.br` de produção não sofreu alteração.
- Antes de ativar qualquer URL, conferir proteção também em **Worker > Access > All traffic** quando Worker existir: isso cobre todos os endpoints do Worker (inclusive `workers.dev`/preview) e evita depender exclusivamente do hostname. Cloudflare documenta que a proteção por hostname cobre apenas o endereço definido; proteger o Worker inteiro cobre as demais rotas.
- Depois da existência de Worker e DNS, realizar testes **autorizado** e **não autorizado** com contas distintas, paths `/`, `/api`, `/health` e qualquer URL alternativa; verificar bloqueio antes do Worker.
- Só após esses gates: considerar associação de um Worker HML **separado e fail-closed 503**, sem bindings operacionais antes de autorização da etapa. **Nunca publicar PR #19 na main para homologar.**

## Restrições permanentes

Nenhum token/credential em commits; sem migração, SQL remoto, upload de documentos reais, deploy ou alteração de produção. Não confundir a aplicação Access de HML com Drive OAuth: o Drive exige consentimento e credenciais próprias. Backup externo independente e restauração real continuam pendentes.

**Estado:** `R2_HML_PRIVADO_OBSERVADO`; `ACCESS_HML_AGUARDA_CAPTURA`; `WORKER_HML_NAO_PUBLICADO`; `E5/E6_ABERTAS`; `READY_PARA_D1_REMOTO=NO` para produção.

Referências: https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/self-hosted-public-app/ e https://developers.cloudflare.com/workers/configuration/cloudflare-access/ .

## Evidência recebida — aplicação criada, autenticação E2E não comprovada (07/11/2026)

Captura de `Applications` mostra app `licita-hml` com destino `licita-hml.lunaris.dev.br`, política `Administradores HML` e tipo Self-hosted. É prova de configuração **criada**, não de login Google funcionando ou bloqueio de acesso não autorizado. A aplicação de produção está listada separadamente. Antes de qualquer deploy, inspecionar os detalhes da aplicação/política e o IdP; para um futuro Worker, proteger **All traffic no nível do Worker**, cobrindo todos os domínios, rotas e previews, além da política por hostname. A Cloudflare documenta a diferença: https://developers.cloudflare.com/workers/configuration/cloudflare-access/ . Não adicionar Worker ao Access até existir e ser revisado; não criar DNS ou acesso público antecipadamente.

## R7 E5 — política Access HML vinculada, confirmação visual (07/11/2026, São Paulo)

A captura enviada pelo responsável da aba `Policies` em `licita-hml` demonstra **uma única política associada**, `Administradores HML`, ordem 1, ação **Allow**, com **1 regra** e sem outras políticas listadas para essa aplicação. Em captura imediatamente anterior da edição foram selecionados **somente Google**, `Accept all available identity providers` desligado, `Apply instant authentication` ligado e `Cloudflare One Client` desligado. A tela atual é indício do salvamento e associação, mas **não é teste E2E de login nem prova independente das regras internas efetivas**.

**Próximo gate verificável antes de publicar Worker:** usar `Policies > Policy tester` na aplicação `licita-hml`, simular primeiro o e-mail já autorizado (resultado **Allow**) e depois uma identidade de teste distinta que já tenha autenticado no Zero Trust (resultado **Deny**). O Policy tester usa identidades previamente conhecidas do Access; caso uma conta nunca tenha feito login, **não tratar ausência de resultado como Deny**. Capturar os resultados sem e-mails em claro. [Cloudflare: testes de política](https://developers.cloudflare.com/cloudflare-one/access-controls/policies/policy-management/). A autenticação ponta a ponta só será comprovada depois de um Worker HML protegido no nível do Worker (**All traffic**) além do hostname. Worker HML **não publicado**; D1 HML 13/13 e R2 privado preservados; `main`/produção não alterados. E5/E6 e release continuam bloqueados.

## R7 E5 — Cloudflare Access Policy Tester passou (07/11/2026, São Paulo)

Captura do operador na aplicação `licita-hml` > `Policy tester` mostra a execução concluída para **2 identidades conhecidas pelo Cloudflare**: **1 allowed (50%)** e **1 blocked (50%)**, correspondendo à distinção entre uma identidade permitida pela política `Administradores HML` e outra fora da allow-list. **Não registrar e-mails ou identificadores pessoais** no repositório. O gate **`E5_ACCESS_POLICY_TESTER_POSITIVO_NEGATIVO=PASS`** está comprovado por screenshot do simulador.

**Limites:** é simulação da política baseada na última identidade conhecida, **não** teste ponta a ponta de autenticação Google no hostname, não comprovação de JWT no Worker e não validação de URLs alternativas. Worker `lunaris-licita-hml` **não foi publicado**; `wrangler.hml.jsonc` permanece com D1 e R2 fictícios, runtime 503, `workers_dev:false`, `preview_urls:false`, sem domínio configurado. Não publicar a R7 na `main`; nenhuma migration D1 deve ser repetida.

**Próximo gate:** preparar provisionamento do Worker **isolado, fail-closed e sem endpoints públicos**, e após sua existência **aplicar Access ao Worker inteiro (All traffic)**, em adição à política de hostname. Só então testar login real autorizado/negado e rotas alternativas, sem dados reais. **E5 externa continua PARCIAL; E6 bloqueada; `READY_PARA_D1_REMOTO=NO` para release.**

