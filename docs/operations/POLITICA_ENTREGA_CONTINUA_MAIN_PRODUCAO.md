# Política vigente — Entrega contínua de funcionalidades na `main`

**Projeto:** Lunaris Licita  
**Mandato do responsável:** 10/11/2026, America/Sao_Paulo  
**Estado:** VIGENTE. Substitui, para trabalho futuro, instruções anteriores que tratavam PRs empilhadas, laboratório público, homologação A1–A6 e auditorias intermediárias como pré-requisito para publicar **interface visual**.

## Objetivo

**Entregar o sistema completo, com todas as funcionalidades utilizáveis, o mais cedo possível.** O projeto deve evoluir visivelmente no site de produção a cada implementação, como a estratégia usada em `Lunaris_Acervo` e `Lunaris_Site`. Não esperar a auditoria final para disponibilizar telas, ajustes de UX, navegação, componentes ou evoluções que não ativem operações reais ainda não prontas.

## Fluxo ordinário de desenvolvimento

1. **Fonte canônica:** repositório privado `caiolunardi/Lunaris_Licita`; branch `main`; URL de produção `https://licita.lunaris.dev.br`. A cópia pública é laboratório auxiliar **opcional**, nunca bloqueio obrigatório para cada mudança.
2. **Entrega incremental real:** implementar por recurso completo, com interface e conexão à API/D1 quando tecnicamente possível. Evitar nova fase exclusivamente visual se o componente já tiver backend candidato. Prioridade: funcionar, não produzir relatórios de bloqueio.
3. **Promoção:** mudanças de interface/navegação/estilo/UX entram na `main` ao concluir implementação. Branch curta e PR são opcionais para esse escopo; não manter PRs draft empilhadas por padrão. Alterações de alto impacto podem usar branch curta, mas integrar ao concluir o recurso. **Sem exigir nova autorização a cada UI release**.
4. **Publicação:** Cloudflare de produção acompanha a `main` (Workers Builds, caso configurado). Se não houver deploy automático comprovado, publicar o `lunaris-licita` com comando explícito e conferir a URL. `git pull` **não publica sozinho**; confirmar o resultado real.
5. **Validação mínima da entrega:** build, verificação breve da tela/rota alterada, logs/erros evidentes, nenhuma credencial no Git. Não exigir auditoria externa, matriz E2E completa, múltiplos gates sintéticos ou rodadas manuais repetitivas para disponibilizar somente UI.
6. **Auditoria abrangente ao final:** após finalizar funcionalidades e a preparação da migração, concentrar auditoria independente, revisão adversarial de segurança, testes de regressão amplos, E5/E6, revisão de UX e remediações consolidadas. Auditoria final **não impede publicação incremental visual**.
7. **Contexto:** decisões, pendências técnicas e estado real são registrados sucintamente no repositório privado. Não reescrever as rodadas históricas; este documento prevalece prospectivamente.

## Fronteira visual x operações de dados

- **Visual em produção agora:** telas F0–F10, navegação, componente, formulário visual, layout e fluxos de apresentação. Se um botão ainda não grava dados de verdade, exibir estado claro de não funcional, não fingir persistência.
- **Funções reais conforme ficarem prontas:** conectar Worker e banco para cada recurso; o objetivo final é operacionalidade integral. Para ativar escritas financeiras e cadastros com dados reais, manter autenticação, autorização por empresa, validação de entrada e integridade transacional essenciais. Isso é implementação básica, não uma auditoria abrangente antecipada.
- **Sem operação destrutiva implícita:** um merge/UI deploy não aplica migrations remotas, migra legado, liga pagamentos externos, altera segredos ou troca bindings D1/R2 silenciosamente. Essas operações exigem procedimento explícito e backup conforme risco.
- **A2 atual:** o gateway `web/src/hml/a2-ui-entry.mjs` foi escrito para `licita-hml.lunaris.dev.br` e dados sintéticos; não é um gateway produtivo. **Não apontar o Worker de produção para esse entrypoint nem prometer F3–F7 operacionais em produção por simples merge.** Adaptar backend para produção em uma implementação funcional específica, sem transformar isso em bloqueio de evolução visual.

## Simplificações deliberadas

- Não prender toda entrega em A0–A6, R7 E5/E6 ou auditoria independente antecipada.
- Não exigir usar `Lunaris_Licita_Public` para mudanças simples de visual.
- Não confundir teste do componente com programa completo de homologação.
- Não pedir ao responsável repetidamente testes de login/fornecedor/cadastro já aceitos.
- Não gerar PRs draft artificiais, longos handoffs ou novas exigências se o próximo passo é simplesmente desenvolver.
- Continuar mantendo distinção explícita entre **código na main**, **deploy efetivo**, **interface visível** e **funcionalidade operando com dados**.

## Referências de estilo operacional

- `Lunaris_Acervo`: script `npm run deploy` → `wrangler deploy`, `main` como referência de produção, UI estática + Worker + D1.
- `Lunaris_Site`: site estático simples na `main`.
- Licita pode continuar usando React/Vite + Worker + D1 + R2; a premissa importada é **entrega contínua na main/prod**, não copiar stack ou relaxar controles de acesso de aplicações financeiras.

## Próximos passos

Prosseguir com as implementações e funcionalidades pendentes. Uma alteração que seja apenas visual deve ser integrada e publicada de forma direta; uma função que dependa de backend/banco deve ser integrada completa quando pronta, priorizando trabalho de implementação, sem antecipar a auditoria abrangente. Migrar dados e anexos do Apps Script **ao final**, conforme decisão vigente.
