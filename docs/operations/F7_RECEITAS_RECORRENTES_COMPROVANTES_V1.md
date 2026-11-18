# F7R / F7X — Receitas recorrentes e comprovantes financeiros

**Data:** 18/11/2026. **Status:** código candidato em branch, SEM execução de migration, merge ou deploy.

## Decisão operacional
- O gestor mantém **Lunaris DEV** com dados pessoais e de testes; a operadora `lunaris.licitacoes@gmail.com` trabalha na empresa operacional separada. Nunca cruzar documentos, usuários, regras ou lançamentos entre empresas.
- Para salários, aluguéis, rendimentos e outros créditos **NÃO** criar nota fiscal/empenho fictícios. O modelo existente `contas_receber` exige NF e é conservado para faturamento comercial.
- Uma **regra de receita mensal** projeta os meses com a data configurável (31 clampa último dia do mês). Uma ocorrência da competência permite valor/estado e **holerite específico do mês**.
- Previsto não é recebido: projeções e pendências ajudam no balanço, mas nunca contam como dinheiro já creditado ou saldo livre estimado. Apenas o ato humano de confirmar o extrato dá estado RECEBIDO. Estornos são contábeis e auditados; não mexem no banco.
- Evidências podem ser vinculadas a contas eventuais, regras de despesa, título mensal materializado, baixa de pagamento, cobrança comercial, crédito, regra de receita, ocorrência ou evento da receita. Cada registro aceita múltiplos documentos em Drive (até 8 MiB, PDF/JPG/PNG/XML/TXT, digest SHA-256).
- Ao clicar **Anexar comprovante**, se falta conexão/pasta, exibir caminho para Configurações > Google Drive; não tentar upload nem criar Drive silenciosamente.

## Esquema novo (M015)
`migrations/0015_financeiro_receitas_recorrentes_e_evidencias.sql` é exclusivamente **aditiva**:
1. `fluxo_receita_regras`: fonte/descrição/categoria/valor/dia/mês inicial e final, por `empresa_id`.
2. `fluxo_receita_lancamentos`: ocorrência por competência, regra opcional (para receitas avulsas), data prevista, valor/estado e data de confirmação; unique(rule,competência), CAS versão.
3. `fluxo_receita_eventos`: RECB/estorno append-only, com FK mesma empresa e ator.
4. `financeiro_anexos`: arquivo no Drive com metadados, SHA e FK a **exatamente um** registro financeiro de mesma empresa; append-only e sem deleção automática.

O esquema antigo não muda; despesas, notas e recebimentos já existentes permanecem intactos. Não usar `ALTER` destrutivo, não limpar dados históricos e não executar migration duas vezes.

## APIs F7R / F7X
- `GET /api/v1/companies/:company/income?month=YYYY-MM`: regras, lançamentos e previsões calculadas sem persistir nem duplicar.
- `POST /income/rules`, `POST /income/entries`: nova regra ou receita eventual.
- `POST /income/rules/:id/materialize`, `POST /income/rules/:id/end`: gerar competência mensal e definir último mês.
- `POST /income/entries/:id/confirm`, `/reverse`, `/cancel`: confirmação por data e estado, CAS, operação/idempotência e auditoria.
- `GET/POST /api/v1/companies/:company/finance-evidence/:ownerType/:ownerId`: listar/anexar ao dono autorizado.
- `GET /finance-evidence/file/:id/content`: download particular verificado SHA, sem URL pública.
- `LICITA_PROD_INCOME_ENABLED=finance_income_v1` é **obrigatório para habilitar** novas APIs e a consulta de receitas pessoais em F7. Sem essa variável, nenhuma tabela nova é consultada no fluxo F7 existente.
- Não depende de ativar a flag global `LICITA_PROD_F8_DRIVE_ENABLED`: usa somente o Drive já autorizado à empresa, por escopo restrito `drive.file`, com cheque de permissão por empresa e conta conectada. Não expõe credenciais Google.
- JWT RS256 Cloudflare Access, sessão ativa R7, empresa autorizada, validação de origem, campos estritos e logs sem dados pessoais.

## Sequência controlada de homologação e publicação
**I. Pré-gates locais (não alteram PROD)**
- Branch/PR candidato: `node tools/f7-income-evidence-check.mjs`. Executa: testes Node, Miniflare D1 com M001–M015, segurança multiempresa, F8 regressão, TypeScript, Vitest, build e budget.
- Review humano de regras financeiras (projeção x crédito, duplicatas, estorno e evidências).
- Corrigir e repetir até `F7_INCOME_EVIDENCE_ALL_GATES_PASS`, **depois** merge pela política do projeto.

**II. Migração produtiva**
1. Confirmar versão do PR e conexão do Wrangler à conta Cloudflare correta.
2. Realizar e verificar backup recente do D1 PROD, com contagem e integridade; manter cópia fora do Worker. Nunca exportar dados pessoais para issue/PR.
3. Confirmar `LICITA_PROD_INCOME_ENABLED` **ausente** no Cloudflare Worker antes de atualizar esquema.
4. Rodar migrations M015 **uma vez** (somente depois de avaliado o plano e autorizado especificamente):
   `npx wrangler d1 execute lunaris-licita-prod --remote --file=migrations/0015_financeiro_receitas_recorrentes_e_evidencias.sql`
5. Verificar `PRAGMA foreign_key_check`, `PRAGMA integrity_check`, presença e zero registros nas 4 tabelas novas e contagens das tabelas legadas inalteradas.
6. Fazer `npm --prefix web/ui run build` e `npx wrangler deploy` no HEAD main validado; não ativar novos env sem concluir schema e deploy.
7. **Somente então** adicionar no Worker PROD a variável `LICITA_PROD_INCOME_ENABLED` = `finance_income_v1`; verificar se o deploy/restart propagou a configuração. `keep_vars=true` protege variáveis anteriores, mas confirme o ambiente efetivo.
8. Testar salário fictício em Lunaris DEV com mês previsto, materializar, confirmar extrato (apenas simulação de teste), anexar pequeno documento sintético e baixar; validar empresa operacional sem os registros DEV. **Não usar salário real do usuário em testes públicos**. Documento financeiro deve permanecer restrito.
9. Se houver falha, desativar a flag nova (rollback funcional). M015 é aditiva: não apagar tabelas depois de uso, não executar DROP ou DELETE para rollback.

## Escopo que continua fora
- F11 migração Sheets/Drive real da empresa da operadora, depois do aceite.
- LUX integral do frontend após migração. Aqui somente a UX necessária para os fluxos financeiros.
- Integração bancária real, leitura automática de extratos, holerites ou conciliação sem confirmação humana.
- E-mails F9 ou Gemini/Gabi; não ativar nenhuma dessas flags.

**Não confundir mock PASS com homologação funcional de Google Drive real.** O teste de upload/devolução end-to-end requer ambiente real e aprovação específica do gestor antes de produção.
