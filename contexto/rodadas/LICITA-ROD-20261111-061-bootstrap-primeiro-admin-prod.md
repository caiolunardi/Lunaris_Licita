# LICITA-ROD-20261111-061 — Bootstrap inicial gravado no D1 de produção

- **Data:** 2026-11-11
- **Estado:** EM_EXECUCAO — escrita confirmada; contagens e uso na UI pendentes
- **Ambiente:** Worker `lunaris-licita`, D1 `lunaris-licita-prod` (`8f844480-af15-4917-9d48-1a0b40e9f7ec`)

## Evidência direta do operador

1. Na rodada 060, `/api/v1/setup/identity` retornou `verified:true`, após correção do JWKS. O bootstrap local `node --experimental-sqlite tools/prod-bootstrap.mjs` retornou **`PROD_BOOTSTRAP_SQL_VALIDADO: .wrangler/prod-bootstrap.sql`**.
2. Antes da gravação, consulta SQL remota ao D1 PROD mostrou **0 empresas, 0 usuarios, 0 vinculos**.
3. O responsável executou `npx wrangler d1 execute lunaris-licita-prod --remote --file=".wrangler/prod-bootstrap.sql"` e o Wrangler confirmou **Processed 3 queries**, **Executed 3 queries**, **Rows read 1, rows written 7**, sem erros, no D1 de produção. A diferença de 7 escritas para 3 INSERTs pode decorrer de triggers/ledger; NÃO assumir sete cadastros. O arquivo SQL local não foi enviado ao chat nem gravado no Git.
4. A aplicação prevista é **um usuário com papel ADMIN, uma empresa, um vínculo**. **Ainda é necessário comprovar** contagens remotas 1/1/1 e `/health` `firstAdministrator:present`; o resultado da importação isoladamente não comprova que o usuário entrou na UI ou que o CRUD F2 persiste.

## Privacidade e segurança

A resposta anterior do operador incluiu identificadores de sessão e e-mail; **não reproduzir issuer/subject, e-mail, nomes pessoais ou conteúdo do SQL no repositório**, nem em logs de depuração. Armazenar apenas evidência operacional não sensível. Não executar bootstrap novamente: os inserts iniciais já foram enviados ao D1.

## Próxima operação única

Executar consulta **somente leitura**:

```powershell
npx wrangler d1 execute lunaris-licita-prod --remote --command="SELECT (SELECT COUNT(*) FROM empresas) AS empresas, (SELECT COUNT(*) FROM usuarios) AS usuarios, (SELECT COUNT(*) FROM usuarios_empresas) AS vinculos;"
```

Se resultado for 1/1/1, abrir `https://licita.lunaris.dev.br/health` (esperado admin present e ready true), depois `/identidade` e testar cadastro de fornecedor real + recarregar. Se divergir, investigar sem reaplicar SQL. Após comprovação F1/F2, avançar para F3 financeiro. D1 HML isolado; migrations 13/13 já aplicadas; migração legada e auditoria geral ao final.
