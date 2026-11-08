# LICITA-ROD-20261106-009 — Revisão do modelo relacional candidato V1

- **Sistema:** `licita`
- **Protocolo:** `context/v1`
- **ID:** `LICITA-ROD-20261106-009`
- **Corte/fuso:** 2026-11-06, America/Sao_Paulo
- **Estado da rodada:** `PREPARADA` — desenho entregue para revisão, sem aprovação de banco
- **Origem/mandato humano:** responsável pediu modelagem relacional criteriosa, com atenção a vínculos, integridade e continuidade integral do legado; não solicitou criar SQL remoto nem migrar dados.
- **Base código legado:** `historico/apps-script-v0.7.0/`, esquema 4; referência `main@32754a7f071d2e5da81febf05b27f24b2b27b866` em abertura da PR #6; branch de desenho `design/modelo-d1-r2-v0-1-20261106`.
- **Executor do desenho:** assistente, com leitura direta do código e testes GitHub e conferência da documentação pública D1.
- **Âncora Git:** `Licita-Round: LICITA-ROD-20261106-009`.
- **Verificação independente:** `NAO_VERIFICADO`.
- **Aceite do modelo:** `NAO_VERIFICADO`.
- **Deploy/DDL/tabelas remotas criadas nesta rodada:** `NENHUM`. Ensaio SQL local restrito em memória executado pela CI da branch.

## Entregáveis

- [Modelo relacional candidato V1](../../docs/architecture/MODELO_RELACIONAL_CANDIDATO_V1.md): identidade, 10 tabelas comerciais, 7 financeiras, 6 documentais e 11 técnicas, invariantes, FKs compostas, escalas, valores ausentes, temporalidade, migrations futuras.
- [Matriz de campos](../../docs/architecture/MATRIZ_COBERTURA_LEGADO_V1.md): inventário gerado automaticamente de 20 tabelas/338 campos de `Esquema.gs` + 12 de `NotificacoesEnvios`; **350 nomes individualmente rastreados**, com rota lógica. Teste verificou 350 linhas de campos, 21 estruturas e 0 sem rota. **Não prova 350 campos reais presentes nas planilhas.**
- [Contratos adversariais de teste](../../docs/architecture/CONTRATOS_TESTES_RELACIONAIS_V1.md): 43 casos de rejeição/segurança e 15 positivos especificados; a matriz integral **não foi executada**. Um [ensaio SQLite mínimo de 8 testes](../../tests/test_modelo_sqlite_v1.py) cobriu primitivas de FK composta, competência recorrente, estorno e FK documental de **2 dos 11 tipos de dono**; CI de PR #6 [execução 42296433469](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/42296433469) concluiu **success**. Testes D1 remoto: nenhum.
- Continuidade/STATUS/pendências e marca de substituição da proposta v0.1.

## Revisão crítica e limites

1. A fonte atual é o código do repositório; a planilha real, seus valores, linhas órfãs e documentos efetivos permanecem fora do alcance desta rodada. O requisito de **migração integral no final** permanece obrigatório.
2. FK simples para existência de item não impede vínculo com empenho ou empresa errada; decisão é exigir FKs compostas ou provar integridade equivalente em DDL.
3. Um `documento_vinculos` polimórfico com texto de entidade seria fraco; a v1 exige **11 FKs tipadas**, CHECK de um único dono, índices de papel ativo e escopo empresarial. Se o DDL não provar, criar vínculos separados por tipo.
4. O aplicativo pode fechar uma venda comercial enquanto título de fornecedor segue aberto: é válido comercialmente, mas arquivamento deve ser barrado.
5. Estorno de crédito bancário é **retificação financeira**, desfazimento de boleto é **desmarcação administrativa**; nunca confundir fluxos.
6. Relatórios derivados não podem inventar pagamento conhecido ou zerar inconsistente; preservar campos `NULL`.
7. Transações D1 e R2/Drive não são atômicas; operações externas exigem journal e idempotência.

## Gate seguinte e decisão

Revisão adversarial independente e aceite das opções conservadoras da seção 9 do modelo. Depois, DDL **local**, execução dos 58 testes + testes de concorrência, observação dos resultados e só então avaliação para aplicar migrations no D1 vazio. Este registro não autoriza deploy ou transferência de dados.
