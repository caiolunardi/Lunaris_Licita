# R7 E5 — provisionamento supervisionado de R2 HML (1º recurso externo)

**Estado:** PLANEJADO, **NÃO EXECUTADO** por este agente. A conta Cloudflare não está conectada a esta sessão para administração. A autorização do responsável para prosseguir com a E5 não é evidência de que o bucket exista. A validação requer captura do painel ou leitura autenticada posterior. Não alterar `main`, Worker público, D1 HML com 13/13 migrations, D1 PROD, Apps Script ou dados históricos.

## Objetivo e identificação

- Tipo: **Cloudflare R2 Object Storage**, bucket **privado**, exclusivo de homologação com arquivos fictícios.
- Nome proposto: `lunaris-licita-hml-anexos`. Nome minúsculo, só letras/hífens; validado contra a sintaxe documentada de buckets R2, mas **disponibilidade ainda não confirmada**.
- Não reutilizar o bucket de produção nem o nome de placeholder `lunaris-licita-hml-r2-not-provisioned` atualmente presente em `wrangler.hml.jsonc`. Aquele valor é deliberadamente fictício e suas travas de CI devem permanecer.
- Criar apenas o bucket. **Não habilitar endpoint público `r2.dev`, domínio próprio, token S3, chaves, Access bypass ou upload de documentos reais**.
- Não escolher storage Infrequent Access por padrão: escolher **Standard**, sem assumir políticas de retenção ou custo. Se o painel pedir assinatura/pagamento ou mudança de plano, interromper para revisão humana dos termos.
- Localização: **Automatic** se disponível; se não estiver, registrar a alternativa sem presumir a região. Não prometer residência geográfica sem comprovação.

## Passo operacional no painel

1. Abrir `Cloudflare dashboard > Storage & databases > R2 object storage > Overview`.
2. Verificar que está na conta Cloudflare correta. Selecionar `Create bucket`.
3. Nome: **`lunaris-licita-hml-anexos`**. Classe padrão `Standard`, localização `Automatic` quando disponíveis; revisar antes de confirmar.
4. Confirmar `Create bucket` uma vez. Se houver erro/duplicidade, **não trocar automaticamente para outro nome**; inspecionar a lista de buckets existente.
5. Abrir os detalhes do bucket e verificar: nome exato, **0 objetos** (se recém-criado), seção `Public access` sem endereço público `r2.dev` e sem domínio próprio habilitado. A ausência de credenciais adicionais é esperada; não criá-las nesta rodada.
6. Enviar somente captura **sem segredos**, contendo nome, existência do bucket e status de acesso público. Ocultar identificadores de conta e dados privados caso apareçam.

## Gates de aceitação e bloqueio

| Verificação | Critério |
| --- | --- |
| R2 existe | Painel mostra exatamente `lunaris-licita-hml-anexos` |
| Privacidade | `r2.dev` e custom domain não habilitados |
| Isolamento | Não é bucket produtivo; Worker de produção não recebe binding |
| Conteúdo | Nenhum dado real enviado; nenhum upload necessário |
| Segurança | Zero tokens e chaves criados/compartilhados |
| Próximo passo | Só após evidência: confirmar Access e estratégia de hostname do Worker HML, preparar binding privado sob gate específico |

**Não significa E5 concluída**. Depois do R2: confirmar/provisionar proteção Cloudflare Access antes de qualquer hostname que aceite tráfego, decidir domínio separado (candidato `licita-hml.lunaris.dev.br`, ainda não registrado), implantar apenas um Worker HML fail-closed com autorização específica e comprovar ausência de `workers.dev`, previews e bypass; só então integrar D1/R2 fictícios e realizar testes E2E controlados. Não reutilizar OAuth de login como OAuth de Drive. Backup externo e restore real continuam bloqueantes.

**Referências:** https://developers.cloudflare.com/r2/get-started/workers-api/ ; https://developers.cloudflare.com/r2/buckets/create-buckets/ ; https://developers.cloudflare.com/workers/configuration/cloudflare-access/ .

**Gates:** `R2_HML_PROVISIONAMENTO_PENDENTE_EVIDENCIA`, `WORKER_HML_NAO_PUBLICADO`, `E5_EXTERNA_BLOQUEADA`, `READY_PARA_D1_REMOTO=NO` para release/produção.

## Evidência posterior — bucket criado pelo operador (07/11/2026)

A captura da aba **Settings** confirma o nome `lunaris-licita-hml-anexos`, **nenhum custom domain atribuído** e **Public Development URL disabled**. Portanto o gate de existência + ausência de exposição pública direta foi **comprovado visualmente**. Não há prova independente da quantidade de objetos, classe/placement, permissões ou custo; não presumir esses itens. **Não habilitar Enable**. O próximo passo é [Access de HML antes do Worker](R7_E5_ACCESS_HML_PREPARACAO.md), sem tocar em produção/legado ou modificar os placeholders de `wrangler.hml.jsonc`.
