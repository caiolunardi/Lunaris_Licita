# F2 — Contrato HTTP V1 para órgãos e fornecedores (somente LOCAL)

**Base:** `/api/v1/companies/:empresaId`. Tipos: `orgaos` / `fornecedores`. **Não expor em Cloudflare remoto.**

| Método | Rota | Entrada | Saída/status |
|---|---|---|---|
| GET/HEAD | `/:tipo?limit=25&q=&state=active&after=:id` | filtros whitelisted, cursor ID do tenant, max 50 | `{items:[...],nextCursor,limit}` 200 |
| GET/HEAD | `/:tipo/:recordId` | ID de registro da mesma empresa | `{item}` 200 ou 404 |
| POST | `/:tipo` | `{intentId,nome,cnpj?,contato?,email?,telefone?,observacoes?,uasg?,endereco_entrega_padrao?}` | `{intentId,id,newVersion:1,replayed:false}` 201, replay 200 |
| PATCH | `/:tipo/:recordId` | `{intentId,expectedVersion,nome,...campos}` | nova versão, 200 ou 409 CAS |
| PATCH | `/:tipo/:recordId` | `{intentId,expectedVersion,ativo:false}` | desativação com histórico, 200 |
| DELETE | quaisquer rotas | **proibido** | 405 |

`uasg` e `endereco_entrega_padrao` existem só em `orgaos`. Fornecedor tem nome, CNPJ, contato, email, telefone, observações. Campos administrativos, `empresa_id`, `ator_id`, `conferencia`, `origem_dado`, `operacao_id`, `versao` ou `ativo` arbitrário são **proibidos** no body; `id` gerado pelo servidor. Edição de LEGADO e exclusão física bloqueadas. Nomes são normalizados Unicode para unicidade R4; nome duplicado em uma empresa, mesmo se inativo, resulta 409.

Todas as rotas exigem JWT Access RS256 válido, sessão R7 não revogada e membership ativo da empresa. Leituras permitem `ADMIN`, `OPERADOR`, `CONSULTA`; escritas somente `ADMIN`/`OPERADOR`. POST/PATCH exigem `Origin=APP_ORIGIN` e `application/json`; limite 8192 bytes. Erros 400/401/403/404/405/409/413/415/503, sem SQL nem stack na resposta. Nenhuma autorização vem de headers de identidade, parâmetros livres ou state React.

**Isolamento de deploy:** `web/ui/wrangler.jsonc` continua sem D1 e sem flags. Mesmo com flag, hostname diferente de `licita.local.test`, `localhost` ou `127.0.0.1` retorna 503. Workerd só habilita ambas flags de teste e schema sintético nos ensaios. Testes 17/17 no [Actions #42489488862](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/42489488862).

**Ressalvas:** ACL granular por cadastro ausente do esquema R7. Busca prefixada e cursor por registro requerem avaliação de índices/desempenho em alto volume. CNPJ estrutural não garante validade de dígitos/verificação externa. Reconsulta após resultado incerto antes de repetir operações; journal garante replay com intent idêntica.
