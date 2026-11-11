# LICITA-ROD-20261111-064 — F1 e F2: identidade e persistência visual em PROD

- Data: 2026-11-11
- Estado: **PROVA OPERACIONAL INICIAL APROVADA** (F1 identidade; F2 inclusão e consulta básica de fornecedor), **não equivale à homologação integral de F1/F2, R7 E5/E6**.
- Host: `https://licita.lunaris.dev.br`; D1: `lunaris-licita-prod`.

## Evidências recebidas do responsável

1. Após rodada 063 (`/health`: `databaseSchema:installed`, `accessConfiguration:present`, `firstAdministrator:present`, `ready:true`), screenshot da tela `/identidade` apresenta `Sessão de produção validada`, `Identidade validada no Worker`, empresa `Lunaris DEV`, conta autenticada, papel `Administrador` e permissões de consulta, alteração e aprovação.
2. Screenshot de `/fornecedores` com empresa `Lunaris DEV` e perfil `Administrador · D1 produção` apresenta mensagem `Cadastro salvo com auditoria e versão`, um fornecedor ativo na lista, versão `1`.
3. Responsável informa que pressionou **F5** (recarregamento integral) e que **o registro continuou listado**. Evidência combinada sustenta escrita e leitura persistente básica do fornecedor na produção. A captura mostra um registro único filtrado por nome; não foi feita conferência independente por SQL remoto e nem testes negativos de ACL nesta rodada.

## Limite da conclusão

- **F1:** identidade/empresa/papel consultados por UI produtiva funcionam no cenário comprovado.
- **F2:** cadastro e recarga/listagem de fornecedor funcionam no cenário comprovado.
- Não declarar E5 homologada, toda a matriz de permissões verificada ou operações financeira/documental comprovadas. Não interpretar o nome do fornecedor de prova como atestado de cadastro comercial definitivo.
- Não repetir bootstrap inicial, migrations, alteração de Access secrets, DNS ou deploy para refazer o teste já concluído.
- Se registro de prova não for fornecedor efetivo da empresa, avaliar desativação controlada para não contaminar cadastros operacionais (sem excluir automaticamente).

## Próxima ação

Prosseguir para **F3 financeiro** com uma **inspeção visual não destrutiva** da tela relevante em produção, verificar se o Worker e o D1 atendem às consultas da empresa selecionada. Somente após confirmar interface/API e regras de negócio escolher a menor operação financeira controlada apropriada; evitar valores artificiais e lançamentos indevidos no banco real. Documentar prova de leitura e de escrita separadamente antes de considerar F3 operacional.

Diretriz mantida: F0–F10 baseline visual; implementação funcional contínua na `main`, testes breves e rastreáveis, migração Apps Script e auditorias finais R7 E5/E6 ao término. Repositório privado canônico; HML e legado intocados.
