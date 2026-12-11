# R164-HF01 — Atomicidade documental F8 (F-06)

Base Git main 860f870cc89c0e356f6cc46f1354ca457ec261f0, não presumir versão efetivamente implantada sem evidência do gestor. Auditoria independente R164D.4B-AUD-01 (Grok, SHA 13f1456) apontou risco F-06; código da main conferido com o mesmo padrão. A extensão permanece congelada; branch HF01 NÃO contém R163/R164. Nenhum deploy, migration remota, acesso a Drive real ou consulta ao D1 real.

## Correção candidata
- SELECT guarda final dentro do batch D1, com CASE preguiçoso: somente confirma o grafo completo, ponteiro corrente e versão esperada, diário, hash, tamanho, localização Drive verificada e vínculo ativo. Caminho negativo executa json inválido, provoca erro SQL e rollback atômico. Validação posterior não substitui essa guarda.
- Replay de F8 agora exige grafo válido e versão não posterior à corrente, verifica metadados e vínculo de proprietário na anexação. Replays históricos legítimos continuam disponíveis. Uma anomalia anterior continua intacta e devolve conflito; não reescreve histórico.
- Testes dentro do index.mjs real em workerd com D1 e Google/Access sintéticos. Red gate troca apenas o módulo no checkout descartável pelo original main e exige a falha específica de persistência residual. Green gate testa CAS invalidado durante readback, corrida de duas requisições e replay de estado legado anômalo. Regressões F8 e gerais.
- O índice UNIQUE(documento_id,numero_versao) já protege a colisão comum de dois números iguais; o defeito precisa ser provado também com CAS invalidado sem colisão de número. Não inferir que toda corrida deixa versão órfã.

## Limites e publicação
O arquivo externo enviado antes de um conflito SQL pode permanecer no Drive (por desenho, não apagado); atomicidade D1 não é transação distribuída. Não prometer eliminação de órfãos externos. Identidade pré-gerada e recuperação de efeitos externos serão tratadas em rodada posterior. Replay só valida metadados persistidos; não certifica bytes reais ou histórico de todas as versões. O diagnóstico opcional tools/extension/hf01-inspect-backup.py lê apenas uma cópia SQLite restaurada localmente em mode=ro, query_only e apresenta agregados; não foi executado com dados da empresa. Nenhum reparo de dados legado autorizado. Diagnóstico não distingue todos os casos possíveis.

## Gates
CI integral, confirmação do red/green, revisão independente incremental, autorização explícita para diagnóstico em backup real e eventual publicação protegida (procedimento PROD vigente, sem migration prevista); conferir SHA e ledger da versão realmente ativa. Depois integrar a correção compatível nos builders da branch R164 e repetir as suítes. Não mesclar automaticamente. 
F-01→R164D.4C.1 Runtime Parity; F-02/03/07→4C.2; F-04/05→4C.3; F-08→4C.4. Evidências originais do Grok solicitadas pelo gestor, ainda não recebidas. R162 adiada. 
