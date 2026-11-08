# ADR F2/003 — Cadastros tenant-scoped, CAS e UI de baixo custo

- **Data:** 2026-11-08 · **Status:** IMPLEMENTADA EM BRANCH, testes locais/CI em validação.
- **Dependências:** F0 PR #21, F1 PR #22, plano PR #20, R7 PR #19.
- **Escopo:** somente `orgaos` e `fornecedores`; sem API financeira, R2/Drive ou migração histórica.

## Decisões
1. Preservar React 19/TS/Vite e Worker same-origin. Tela de lista/ficha/formulário é carregada em chunk lazy e a landing não faz `GET` de cadastros. Não instalar framework de dados nem gráfico na F2. Debounce de busca 230ms, cancelamento de busca anterior e descarte de resultados atrasados; estado componente keyed por empresa, com limpeza ao alternar. Preview é exclusivamente memória local, com rótulos de ficção e sem credenciais.
2. Somente um conjunto explícito de rotas, com query whitelist, filtros ativo/inativo/todos, `limit` padrão 25/máximo 50 e cursor por ID do mesmo tenant; `ORDER BY COALESCE(nome_normalizado,lower(nome)),id`. Busca prefixada com parâmetro SQL, sem paginação por `OFFSET`. Exige profiling `EXPLAIN QUERY PLAN` em base volumosa e eventual índice futuro com revisão DDL, não prometer tempo fixo antes de medir.
3. Validação de origem Cloudflare Access RS256/JWKS, exp, audience, revogação R7 e vínculo/papel por empresa `ADMIN|OPERADOR|CONSULTA` no servidor; `CONSULTA` não grava. Comandos `POST`/ `PATCH` exigem `Origin` exato e JSON limitado a 8192 bytes; nenhuma identidade/empresa/provenance da carga é aceita. Retornos `Cache-Control: private, no-store`; sem CORS liberado. Restrições de hostname local, flag `F1_RUNTIME_ENABLED=F2_RUNTIME_ENABLED=test_local_only` e binding D1 local; manifest não define flags/bindings, logo Worker padrão 503.
4. Cada gravação cria/atualiza entidade com `versao` CAS e `operacao_id`, registra `operacoes` com hash do intento e `eventos_auditoria` no mesmo `D1.batch`; erro SQL reverte a transação. Replay idêntico retorna mesma intenção sem segundo movimento; intenção com carga divergente 409. `id` gerado no servidor, `empresa_id`, `ator_id`, `origem_dado=NATIVO` e `conferencia=VALIDADO` derivados no Worker. Desativação é `PATCH ativo=false`, **nunca DELETE**, e não permite reativação automática nem editar LEGADO. Índice R4 impede nome normalizado duplicado, inclusive quando inativo.
5. Formulários exibem CNPJ com máscara opcional/normalização; aceitam 12 caracteres iniciais alfanuméricos e dois finais numéricos, em alinhamento ao novo CNPJ, sem consulta a Receita ou validação externa nesta fase. Contato, e-mail, UASG e observações tratados como texto livre de limites definidos; saída renderizada pelo React (escaped).

## Limitação importante de ACL
A migration 0012 e `r7_acl_bloqueios` **não incluem `ORGAO`/`FORNECEDOR`** entre tipos elegíveis. Portanto, o F2 **não possui ACL negativa por cadastro**; o gate implementado é autorização por empresa e papel, suficiente para o escopo F2 proposto, mas não para requisitos futuros de bloqueio granular. Não modificar a DDL já homologada na frente R7 E5/E6 sem planejamento e aprovação.

## Gates
Workerd/Miniflare D1 sintético com migrations 0001–0013, 17 cenários negativos/positivos em `web/integration/f2-miniflare.test.mjs`; React + Vitest + Playwright em 390/768/1280; orçamento gzip da F0 deve continuar verde. CI local e revisão adversarial/contraste/latência em navegador real antes do aceite. `main`, Worker produtivo, HML 503, migrations, D1/R2 remotos e legado intocados. **Sem deploy ou merge; E5/E6 abertas.**
