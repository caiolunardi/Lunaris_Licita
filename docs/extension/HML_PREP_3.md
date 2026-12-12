# HML-Prep 3 · Extensão 0.5.10

**11/12/2026 · Candidata de laboratório · HML desligada**

Branch `feat/hml-prep3-20261211`, a partir de [c78dfb4](https://github.com/caiolunardi/Lunaris_Licita/commit/c78dfb454602d8af226b59d068c614b80caf2d7b). [Código 2196946](https://github.com/caiolunardi/Lunaris_Licita/commit/2196946e73a0bf7b94518d32b6050960f42c2eee). A [AUD-02](LICITA_AUD_02_Revisao.md) avaliou a 0.5.8. A [preparação anterior](HML_PREP.md) introduziu a M023 e a consulta de resultado na 0.5.9. A 0.5.10 separa o pacote de laboratório da candidata destinada às provas H1 e H2. O parecer do auditor continua vinculado à versão que ele examinou.

## O que o operador poderá conferir em H1 e H2

1. Conectar uma conta de teste e conferir a empresa e as permissões antes de autorizar. O papel cadastrado continua visível. Mesmo ADMIN recebe somente identificação, consulta de vínculo e prévia.
2. Abrir a consulta privada pelo PNCP ou pelo Compras. O resultado empresarial fica na extensão. A tela de recebimento informa que o Radar está indisponível nesse ambiente.
3. Conferir a relação de anexos e selecionar itens na aba. O link de um anexo elegível abre o endereço oficial do PNCP. A seleção é temporária e não envia bytes ao Drive.
4. Desconectar pela extensão ou revogar pelo painel de aplicativos conectados. Se o servidor estiver indisponível ao desconectar, conferir a revogação no painel quando ele voltar.

Esta entrega cobre a preparação dessas provas. A instalação e o uso contra hosts reais ainda dependem das etapas de autorização descritas abaixo.

## Isolamento

| Superfície prevista | Entrada e configuração | Contrato permitido |
|---|---|---|
| `licita-ext-auth-hml.lunaris.dev.br` | [Worker de acesso](../../web/hml/auth.mjs) e [modelo](../../web/hml/wrangler.auth.jsonc) | Access em todo o host, JWT verificado por assinatura, emissor e audiência. Sob `/extensao/`, GET e POST em `autorizar`, GET em `receber` e `conectados`, POST em `revogar`. Origem exata nos formulários. |
| `licita-ext-api-hml.lunaris.dev.br` | [Worker de API](../../web/hml/api.mjs) e [modelo](../../web/hml/wrangler.api.jsonc) | Sob `/api/v1/extension/`, GET em `me` e POST em `auth/exchange`, `auth/revoke`, `pncp/status`, `pncp/preview` e `compras/resolve`. A API recusa cookies e credenciais Access. |
| D1 novo e exclusivo dos dois Workers | [Verificação de ambiente](../../web/hml/shared.mjs) e [marcador próprio](../../web/hml/bootstrap.sql) | Dados sintéticos. A abertura exige o registro da M023, a etapa e o ID da extensão. O marcador fica fora das migrações comerciais. Conferir também o ID físico do D1 no inventário de H0. |
| Extensão MV3 | [Gerador](../../tools/extension/package-hml.py) e [destinos fixos](../../extension/hml/target.mjs) | O fluxo interativo abre o host de acesso. Somente a API recebe permissão de host e aparece em `connect-src`. Os scripts públicos continuam limitados às páginas previstas de PNCP e Compras. |

Os modelos começam em `HML_STAGE=DISABLED`, sem rotas, `workers.dev` ou URLs de prévia. O ID do D1 e os valores do Access estão pendentes. O segredo de consentimento fica fora dos arquivos. Os Workers recusam variáveis e bindings fora da lista permitida. Essa verificação inclui o binding comercial `DB` e segredos do Drive. O marcador reduz o risco de engano no destino. Ele não comprova sozinho a titularidade do banco ou a origem dos dados.

Os dois pacotes compartilham as verificações de protocolo. A compilação HML usa a chave pública de [manifest.key](https://developer.chrome.com/docs/extensions/reference/manifest/key) para estabilizar o ID da extensão descompactada. O repositório contém somente a parte pública. O ID identifica o cliente e não autentica uma pessoa.

- ID HML `cmkpblfelhlaknkgieinkbjehklcbkec`.
- Único [callback](https://developer.chrome.com/docs/extensions/reference/api/identity) aceito `https://cmkpblfelhlaknkgieinkbjehklcbkec.chromiumapp.org/`.
- O cliente verifica estado, retorno e ID. O servidor exige consentimento assinado, código de uso único com validade máxima de 90 s e PKCE S256. A credencial dura até uma hora, limitada pela expiração da sessão Access. A API verifica a sessão, o vínculo, a versão do papel e o escopo. A consulta de vínculo respeita a ACL.
- O Worker emite somente `extension:identify`, `pncp:status` e `pncp:preview`. O pacote recusa uma concessão com `pncp:import`. A ausência de Origin é admitida na API. Se presente, deve coincidir com a origem da extensão. A autenticação permanece obrigatória em ambos os casos.

**Escopo de escrita.** O D1 sintético precisa registrar autorizações, consumo de código, credenciais, revogações e contadores. A aplicação não grava licitações, versões, anexos ou trabalhos documentais. O [classificador](../../tools/extension/r164d4b-hml-boundary.mjs) reconhece as cinco rotas documentais do plano futuro. Esta API restringe o conjunto novamente e devolve 404 para essas rotas com bearer bem formado. A importação comercial segue indisponível. O pacote de HML substitui o módulo de operações documentais por uma recusa. Ativar uma variável do laboratório não habilita o Drive.

## F07 e orçamento de requisições

Escolha inicial para HML, sujeita a medição em redes compartilhadas. O [limitador dos Workers](https://developers.cloudflare.com/workers/runtime-apis/bindings/rate-limit/) usa `EXCHANGE_LIMIT` e o namespace proposto `16403`. São **20 tentativas por IP em 60 segundos**, com contagem aproximada por localidade da Cloudflare. O Worker deriva uma chave do IP normalizado de `CF-Connecting-IP`, ignora `X-Forwarded-For` e recusa IP ausente, inválido ou subrequisição identificada por `CF-Worker`. A verificação vem antes de analisar o JSON ou acessar o D1. Um limite esgotado devolve 429. Falta ou falha do limitador encerra a troca com 503.

A quota de até 12 tentativas por autorização válida continua no D1. Códigos desconhecidos não geram linhas de contagem. As consultas mantêm limites separados por usuário e empresa a cada minuto, com 60 para vínculo, 12 para prévia e 20 para resolução de compra.

A aplicação real das regras permanece pendente. Em H0, conferir disponibilidade e exclusividade do namespace e planejar a proteção da borda no host da API para POST em `/api/v1/extension/auth/exchange`. Recomenda-se também uma regra de rate limiting antes do Worker, se disponível no plano. Antes de expor a API, verificar a origem dos cabeçalhos, o efeito de eventuais transformações de IP, o controle por endereço e o impacto em redes compartilhadas. O CI substitui o serviço de limitação por uma implementação sintética.

## Reprodução local

Executar a partir da raiz em uma cópia descartável com Node 22, Python 3, Miniflare 4 e, para o último teste, as dependências de `web/ui` e o Chromium do Playwright. O [workflow](../../.github/workflows/hml-prep3.yml) registra as versões e a instalação.

```bash
out="$(mktemp -d)"
python3 tools/extension/package-hml.py --out "$out/hml"
python3 tools/extension/package-lab.py --out "$out/lab"
node --test web/tests/hml-prep3.test.mjs
node --test web/integration/hml-prep3.test.mjs
HML_WORKERD=1 node --test web/integration/hml-prep3.test.mjs
node web/ui/tests/hml-extension-browser.mjs "$out/hml"
```

Os geradores verificam o inventário de entrada e gravam ZIP, inventário e SHA-256 fora do repositório. Usar o ZIP interno para comparar os hashes. O contêiner de artefatos do Actions tem digest próprio.

## Evidências da preparação

Ambiente local com rede bloqueada nos testes de integração. Passaram 51 unitários selecionados e 49 integrações com SQLite em memória. No GitHub Actions, o [CI 48905876088](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/48905876088) executou a regressão com D1 local, workerd e Chromium.

| Verificação | Resultado |
|---|---|
| [Backend](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/48905876088/job/150408527429) | 431/431 unitários e 490/490 integrações em 36 suítes, incluindo os quatro testes novos com D1 local. Preservação e restauração sintética da M022 aprovadas. |
| [Autenticação e HML](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/48905876088/job/150408527684) | 27/27 integrações de autenticação e PNCP. Mais uma execução dos quatro testes de HML em workerd, 4/4. |
| [Chromium MV3](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/48905876088/job/150408527724) | O navegador carregou o ZIP HML descompactado e confirmou ID, callback, permissão de host, CSP e tela sem controles de escrita. Os dois ensaios completos de importação rodaram somente no pacote de laboratório, com serviços simulados. |
| [Cliente](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/48905876088/job/150408527760) | 10/10 de desempenho e capacidade e 36/36 de cliente e roteamento. |
| [Paridade de laboratório](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/48905876088/job/150408527595) | 17/17 em cada runtime após os testes de reintrodução de defeitos. PDF de 8 MiB com uma leitura, um envio simulado e zero saídas inesperadas em cada execução final. |
| [M023](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/48905876088/job/150408527689) | 65 tabelas originais preservadas, nove novas e reversão integral em caso de falha. O marcador HML pertence somente ao banco dedicado. |
| [Interface Linux](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/48905876088/job/150408527742) e [Windows](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/48905876088/job/150408527772) | 138/138 em cada sistema. F9 no Chromium 4/4 no Linux. |

O CI aprovou 8/8 jobs. As duas suítes de autenticação elevam a soma para 517/517 integrações em 38 suítes. As repetições em workerd e os ensaios direcionados ficam fora dessa soma. Os passos RED provocam falhas em cópias descartáveis para verificar a sensibilidade dos testes.

O [teste de integração](../../web/integration/hml-prep3.test.mjs) importa o controlador do ZIP e simula as APIs do Chrome, o emissor Access e os portais. Executa consentimento, rejeição de PKCE incorreto, uso único, consulta, bloqueio documental e revogação nas duas superfícies. No [adaptador de workerd](../../web/integration/helpers/hml-test-entry.mjs), os Workers compartilham um D1 descartável e toda a saída é interceptada. O [teste do navegador](../../web/ui/tests/hml-extension-browser.mjs) confirma a instalação e a interface desconectada. O login interativo completo fica para H1.

### Integridade dos pacotes

| ZIP interno | SHA-256 |
|---|---|
| [lunaris-licita-hml-0.5.10.zip](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/48905876088/artifacts/16586551766) | `0b0124c81352cbab8a0785e50d2ee7990123a9ea9c982591e1be4f6c4dc5a02a` |
| [lunaris-licita-lab-0.5.10.zip](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/48905876088/artifacts/16586701628) | `995a59525fc574c75564c5fb4d79d55629099c7c64f8086f3b5970e4fd72388e` |

Os hashes locais conferem com os do CI. A geração do ZIP HML foi repetida em dois diretórios locais e duas vezes no CI. Cada ZIP contém 16 arquivos. A verificação local de CRC, inventário e módulos passou para os dois pacotes. O workflow solicita retenção de 14 dias. Após a expiração dos artefatos, reconstruir a partir do SHA de código e comparar o ZIP interno.

## Próxima decisão

**Em 12/12/2026, o gestor autorizou H0.** Acompanhar o [inventário e o estado de H0](H0.md). Durante a preparação 3 não houve provisionamento, publicação, alteração de DNS, Access, D1 remoto ou Drive. A branch não foi integrada à principal.

| Marco do [plano](R164D4B_HML_PLANO.md) | Evidência a obter |
|---|---|
| H0 · Inventário e isolamento | Conferir a conta, a zona, os nomes e IDs, a política de acesso para contas de teste, a disponibilidade do limitador, o callback e o plano de retirada. Identificar recursos exclusivos de HML e comparar com produção e HML anterior. Somente com autorização de provisionamento, preparar D1 novo com M001–M023, marcador e dados sintéticos. Manter os modelos versionados desligados. |
| H1 · Acesso | Após autorização para publicação em HML, validar as configurações efetivas dos Workers, regra de borda, JWT, conta permitida e negada, login pelo Chrome, expiração, troca de conta, revogação e comportamento do proxy. Se o provedor recusar o navegador, interromper o ensaio e rever o fluxo. |
| H2 · Portais | Confirmar o fluxo de navegação e privacidade em páginas reais, incluindo mudanças de rota, vínculo, identidade, seleção de anexos e bloqueio de escrita. Medir os tempos das chamadas e registrar indisponibilidades. |
| H3–H4 · Drive de teste | Exigir H1 e H2 aprovados, autorização específica e outra candidata revisada. Provar o ID reservado, retomada, verificação, isolamento, revogação, recuperação e pico de memória do isolate ao processar um PDF de 8 MiB. F04 permanece parcial. |
| H5 · Retirada | Conferir inventário antes e depois, suspender rotas, revogar credenciais de teste e verificar a preservação de produção. |

Se um identificador ou permissão divergir, suspender a exposição e preservar as evidências sanitizadas. Não aplicar SQL a um banco de identidade incerta. Não registrar segredos, códigos, tokens ou endereços IP em Git. A publicação da HF01, R162 comercial e Gabi seguem fora desta etapa.
