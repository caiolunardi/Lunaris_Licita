# Performance da extensão · F08

## Escopo e decisão

O parecer independente R164D.4B-AUD-01 sobre `13f1456` tratou F08 como hipótese de baixa gravidade. A rodada de privacidade removeu as consultas automáticas no portal. Na base [697a21e](https://github.com/caiolunardi/Lunaris_Licita/commit/697a21eadbaa22969e8f62833b1b2508340d4f1e), reproduzimos o bloqueio residual com uma consulta privada de status mantida em andamento e a importação de um anexo em outra aba. A importação retornou `busy` antes de chamar a API. O teste passa na candidata 0.5.8 de laboratório.

## Comportamento da candidata

- As consultas privadas têm filas independentes por tipo com uma leitura ativa e uma à espera. Importar, conferir e abandonar compartilham uma única operação de escrita. Uma segunda escrita recebe recusa imediata e permanece selecionada. Nada é reenviado em segundo plano. A desconexão bloqueia novas entradas e aguarda as já admitidas antes de revogar a sessão. A navegação neutra do portal continua fora das filas.
- Depois de autenticar e cobrar a quota original de 20 tentativas por minuto, o Worker reserva uma vaga no D1 para importar ou conferir. A chave é o usuário autenticado, mesmo com outra credencial ou empresa. Uma instância do handler admite até dois usuários simultâneos. Esse teto local é conservador e precisa de validação em HML. Consultas de status e ações administrativas não baixam PDFs e não disputam essas vagas.
- Uma reserva ocupada devolve HTTP 409 com `document_import_busy` antes de consultar PNCP ou Drive. A extensão distingue essa recusa de upload incerto e da quota HTTP 429. O encerramento tenta liberar apenas o próprio UUID, inclusive após falha. Se a execução desaparecer, a reserva expira em 300 s pelo relógio SQL. O prazo para iniciar chamadas externas é de 120 s, com sinal de cancelamento para o Drive. O PNCP mantém seus limites menores por chamada. O cliente continua com 15 s por solicitação. Um timeout do cliente ainda exige conferência de eventual efeito externo.
- A tabela `pncp_document_slots` integra apenas a fixture sintética e o ensaio não numerado de atualização. A reserva protege capacidade durante sua validade. A integridade dos anexos continua a cargo das verificações de autorização, da reserva de IDs e das transações de F04 e F05, inclusive se um processamento atrasado sobreviver à reserva.
- Com tamanho declarado, o leitor aloca o tamanho validado. Sem tamanho, cresce em etapas de 32 KiB, 256 KiB, 2 MiB e 8 MiB. Valida cada trecho, o total, a assinatura e o SHA-256. A visão dos bytes úteis evita a cópia integral ao final. O limite continua em 8 MiB.

## Evidência reproduzível

Em Node 24.24.0 local, com dados sintéticos e uma leitura por vez, medimos a variação de `process.memoryUsage().arrayBuffers` entre o início da leitura e o retorno do cálculo de hash. Repetimos a medição da candidata três vezes. Os valores são amostras do processo e podem variar com o coletor de lixo.

| PDF | Content-Length | Base | Candidata |
| --- | --- | ---: | ---: |
| 4 KiB | presente | 8 MiB + 4 KiB | 4 KiB |
| 4 KiB | ausente | 8 MiB + 4 KiB | 32 KiB |
| 8 MiB | presente | 16 MiB | 8 MiB |
| 8 MiB | ausente | 16 MiB | cerca de 10,19 MiB |

A medição exclui RSS total, cópias internas de rede, buffers da releitura do Drive e demais cargas do isolate. O ensaio não comprova esgotamento de memória na base nem margem de produção na candidata.

```sh
node --test web/tests/r164-performance.test.mjs web/tests/r164-document-capacity.test.mjs
node --expose-gc tools/extension/measure-f08.mjs
```

Os oito testes direcionados passaram localmente. Incluem controle de concorrência com 20 solicitações do mesmo usuário em duas instâncias e SQL real em SQLite, liberação tardia, falha de banco, expiração, leitor fragmentado, excesso de tamanho e saída da sessão. O [workflow](../../.github/workflows/r164-performance.yml) reproduz o bloqueio original em checkout descartável, registra as medições antes e depois e roda as regressões. O teste adicional em workerd mantém a resposta de um PDF de 8 MiB suspensa, tenta importar e conferir com uma segunda credencial e exige que a leitura de status continue disponível. Depois verifica upload único e liberação da vaga.

## Continuidade

Aguardar o CI completo para fixar o SHA da candidata para reauditoria independente. Preservar os originais do Grok e distinguir os ensaios sintéticos da futura homologação real de Access e Drive. HF01 segue sem publicação, R162 adiada e Gabi congelada. Sem alteração em main, migrations numeradas, serviços remotos de negócio, HML ou produção.
