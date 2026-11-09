# Fluxo oficial — laboratório público e promoção privada

**Versão:** 1.0 · **Data:** 09/11/2026  
**Estado:** adotado para o desenvolvimento funcional do Lunaris Licita.

## 1. Repositórios e autoridade

| Repositório/branch | Papel | Autoridade |
|---|---|---|
| caiolunardi/Lunaris_Licita_Public / main | Laboratório público: desenvolvimento, revisão técnica e testes automatizados | Não publica produção; não contém contexto privado |
| caiolunardi/Lunaris_Licita / integration | Integração privada: recebe promoções aprovadas, mantém o código canônico de desenvolvimento e todo o contexto/continuidade | Não é origem do deploy de produção |
| caiolunardi/Lunaris_Licita / main | Produção: branch conectada ao Cloudflare | Única branch autorizada para release/deploy |

O Cloudflare continua conectado exclusivamente ao repositório privado Lunaris_Licita, branch main. Nunca trocar a origem do Cloudflare para o repositório público.

O contexto, as decisões, os relatórios, os handoffs, as pendências e os registros de rodada são mantidos somente no repositório privado, principalmente na branch integration durante o desenvolvimento. O repositório público é um laboratório de código e testes, não um segundo repositório de contexto.

## 2. Estado e regra de release

A branch privada integration foi criada a partir da main privada. A main permanece intacta e continua sendo a origem de produção.

Durante as implementações funcionais F0–F10:
- desenvolver e testar no laboratório público;
- promover somente código aprovado para a branch privada integration;
- manter a main privada sem receber implementações parciais;
- não executar deploy, migrations remotas, conexões reais ou migração do legado por consequência automática da promoção.

**R7 E5 funcional e R7 E6 independente não bloqueiam a continuidade das implementações.** Serão retomadas quando as implementações estiverem concluídas, como parte da homologação e auditorias finais. Elas, junto dos demais gates de release e da aprovação humana explícita, continuam obrigatórias antes de integrar integration à main de produção.

## 3. CI e testes

A CI de referência fica no repositório público. Um PR de implementação no laboratório deve:
1. passar pela varredura de segredos de todo o histórico alcançável;
2. passar pelos testes Node/Workerd e testes de integração;
3. passar pelos testes SQLite/migrations;
4. passar pelo typecheck, testes e build da UI;
5. passar pelos guards de isolamento e pelos Wrangler dry-runs locais;
6. executar a guarda lab-only: nomes isolados, sem rotas, D1/R2, vars, env, Durable Objects, Service bindings, Queues, account/zone IDs ou valores com aparência de segredo;
7. não executar deploy nem acessar D1/R2/Drive/Google/Gemini/e-mail reais.

O SHA promovido deve ser um commit já incorporado à main pública e coberto pelos checks verdes daquele SHA. Não promover SHA de branch ainda não integrada, execução parcial, CI pendente ou CI referente a outro commit.

Os workflows do repositório privado ficam manuais (workflow_dispatch) na branch integration; a CI contínua é responsabilidade do laboratório público. A configuração de workflows da main privada ainda precisa ser desativada/ajustada nas configurações do repositório antes da promoção final, para que um PR de release não dispare os workflows antigos. Não contar com os workflows privados como prova de qualidade.

## 4. Procedimento de promoção (público → privado/integration)

A promoção é **seletiva por arquivo**, nunca espelhamento integral e nunca merge/cherry-pick entre os históricos independentes dos dois repositórios.

### 4.1 Preparação local

No clone do repositório privado:

```powershell
git remote -v
git remote add public-lab https://github.com/caiolunardi/Lunaris_Licita_Public.git
git fetch origin +refs/heads/integration:refs/remotes/origin/integration
git fetch public-lab +refs/heads/main:refs/remotes/public-lab/main
git switch integration
git pull --ff-only origin integration
git switch -c promote/public-lab-AAAA-MM-DD-fase
```

Se o remote public-lab já existir, confira a URL e apenas execute git fetch public-lab main.

### 4.2 Fixar o SHA e copiar apenas arquivos permitidos

Use o SHA completo do commit já integrado na main pública, com CI verde. O script privado tools/promote-public-lab.mjs valida os remotes, a branch de destino, a ancestralidade do SHA e o estado limpo da árvore; em seguida, prepara somente arquivos existentes no SHA público dentro da allowlist.

```powershell
$LabSha = "COLE_AQUI_O_SHA_COMPLETO_COM_CI_VERDE"
node tools/promote-public-lab.mjs $LabSha
```

Allowlist automática do script:
- web/ui/src/, web/ui/worker/, web/ui/tests/;
- web/src/, web/integration/, web/tests/;
- migrations/, tests/.

O script não remove arquivos privados ausentes no snapshot público. Deleções precisam de decisão e comando explícitos, após revisão.

### 4.3 Arquivos que nunca são copiados automaticamente

Não promover:
- wrangler.jsonc, wrangler.hml.jsonc, web/ui/wrangler.jsonc ou qualquer configuração de ambiente;
- .github/workflows/, CODEOWNERS, configurações de repositório;
- contexto/, STATUS.md, START_HERE.md, AGENTS.md;
- docs/operations/, docs/auditorias/, runbooks e registros privados;
- README.md, arquivos de publicação do snapshot e arquivos de segurança;
- tools/, manifests/lockfiles e configurações de dependências sem revisão explícita;
- segredos, tokens, IDs de recursos, dados reais, documentos, exports, logs ou arquivos locais.

Documentação funcional pode ser atualizada diretamente na branch privada integration, com a respectiva rodada. Se uma mudança exigir ferramenta, dependência ou configuração não listada na allowlist, ela deve ser revisada e promovida individualmente, nunca por cópia ampla de diretório.

### 4.4 Revisão e integração

Após executar o script:

```powershell
git status --short
git diff --cached --stat
git diff --cached --check
git diff --cached
```

Revise todo o diff, rode os testes locais aplicáveis e confira se nenhum arquivo de ambiente ou contexto foi alterado. Use o modelo privado .github/PULL_REQUEST_TEMPLATE/promotion.md e registre:
- SHA público de origem;
- links dos checks verdes e execução da varredura de segredos;
- lista de arquivos promovidos;
- migrations incluídas (sem executá-las remotamente);
- resultado dos testes locais e riscos/pendências.

Depois da revisão do diff, registre o commit de promoção e envie a branch:

```powershell
git commit -m "promote: <fase> from public lab <SHA curto>"
git push -u origin HEAD
```

Abra PR da branch promote/* para a branch privada integration. Só integre depois da revisão. O PR não é release e não deve disparar deploy Cloudflare, pois o Cloudflare acompanha somente a main.

## 5. Release final — integration → main

Somente após:
- todas as implementações funcionais planejadas estarem concluídas e integradas;
- revisão funcional e regressiva de ponta a ponta;
- R7 E5 funcional concluída;
- R7 E6 independente concluída;
- gates de segurança, IAM, anexos/backup/restauração, e-mail/Gabi quando aplicáveis;
- plano de migração integral legado aprovado e executado apenas na janela autorizada;
- aprovação humana explícita para release.

Então preparar uma promoção final de integration para main. A integração na main é um **evento de produção**: pode iniciar o build/deploy Cloudflare. Antes dela, conferir a configuração do Cloudflare, Access, bindings, secrets e rollback. Depois, registrar SHA implantado, resultado do build, smoke positivo/negativo e rollback.

Nunca tratar PR verde, merge em integration ou build local como prova de deploy de produção.

## 6. Proteção de branches no GitHub

Os arquivos .github/CODEOWNERS identificam o mantenedor, mas não ativam regras de branch sozinhos. Nas configurações GitHub, habilitar regras para:
- laboratório público main: exigir PR, bloquear force-push e exclusão; exigir os checks Secret scan (full reachable history) e Automated tests and UI build;
- privado integration: exigir PR, bloquear force-push e exclusão; exigir que o PR cite o SHA público e os checks verdes;
- privado main: exigir PR, bloquear force-push e exclusão; release somente com gates finais e aprovação explícita.

**Laboratório público:** o endpoint de Rulesets retornou uma lista vazia; a branch main ainda não está protegida. A conta gratuita permite proteger repositórios públicos. Ativar em Settings → Rules → Rulesets uma regra para main que exija PR, bloqueie force-push/exclusão e exija os checks Secret scan (full reachable history) e Automated tests and UI build.

**Repositório privado:** o GitHub retornou HTTP 403 com a mensagem “Upgrade to GitHub Pro or make this repository public to enable this feature” ao consultar Rulesets do repositório privado. Não tornar o repositório público. No plano atual, a proteção server-side de integration/main não está disponível por Rulesets; CODEOWNERS não impõe revisão sem uma regra compatível. Manter o procedimento de PR, script de promoção, branch integration e proibição operacional de commits diretos. Se for necessário bloqueio técnico obrigatório no servidor, considerar upgrade para GitHub Pro. Até lá, registrar essa limitação como risco de governança, não afirmar que as branches privadas estão protegidas tecnicamente.

## 7. Invariantes

- O repositório público nunca é origem de produção.
- O contexto e a continuidade permanecem privados.
- Históricos Git dos dois repositórios não são unidos.
- Promoção usa SHA fixo, allowlist e revisão integral.
- A branch privada main não recebe código parcial.
- Nenhuma promoção autoriza uso de dados reais, secrets ou serviços remotos.
- E5/E6 são gates de release, não motivo para interromper o desenvolvimento funcional.
