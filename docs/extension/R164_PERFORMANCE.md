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

## Aprovação em laboratório em 11/12/2026

O [CI 48892159532](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/48892159532) terminou com 8/8 jobs aprovados. O commit de código para revisão é [29dee7723ae9048fc2a721ac0cf33d3c8cf47370](https://github.com/caiolunardi/Lunaris_Licita/commit/29dee7723ae9048fc2a721ac0cf33d3c8cf47370), na branch `fix/r164-performance-20261211`. A base, [697a21e](https://github.com/caiolunardi/Lunaris_Licita/commit/697a21eadbaa22969e8f62833b1b2508340d4f1e), foi preservada.

- [Cliente e medições](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/48892159532/job/150361222613). A base reproduziu apenas a falha esperada no cenário de consulta lenta. Passaram 8/8 testes de F08 e 30/30 do cliente. O Node 22 do CI reproduziu a queda de 16 para 8 MiB com tamanho declarado de 8 MiB. Sem tamanho declarado, a variação líquida em Node 22 chegou a ser menor que o próprio buffer final por efeito de desalocações durante o teste. Para esse caso, não usar a variação líquida como pico. O tamanho final do buffer foi 8 MiB.
- [Paridade](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/48892159532/job/150361222323). RED F01 e F05 reproduziram os defeitos previstos. Com o código restaurado, 17/17 em cada data de compatibilidade, 06/08 e 06/11/2026. O teste de 8 MiB em cada execução registrou uma leitura de PDF, um upload, duas recusas por concorrência, status acessível, zero chamadas inesperadas e liberação após sucesso e erro.
- [Chromium MV3](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/48892159532/job/150361222853). Nas duas execuções, quatro uploads, dois documentos, quatro versões, zero consultas automáticas, status privado e revogação confirmados. O pacote de laboratório 0.5.8 produzido no CI e os dois pacotes gerados localmente tiveram o mesmo SHA-256, `95f7e0fb04f89933b8b9d7541eea974e0b2ba26ebb17cd7871359016ab96bc54`.
- [Atualização de banco](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/48892159532/job/150361222797). Ensaio em banco descartável M022 preservou todas as linhas das 65 tabelas originais e confirmou rollback de dados e esquema. Autenticação 27/27, UI 138/138 no Linux e 138/138 no Windows, Chromium F9 4/4 no Linux.
- [Regressão do backend](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/48892159532/job/150361222729). Passaram 424/424 testes unitários e 485/485 integrações em 35 suítes, sem testes ignorados, cancelados ou pendentes nessas suítes. O ensaio sintético de restauração M022 também passou. Os números das verificações específicas acima incluem repetições e não devem ser somados como testes únicos.

A execução disponibiliza por 14 dias as [medições de F08](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/48892159532/artifacts/16578681259), o [pacote de laboratório](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/48892159532/artifacts/16578162265), o [plano sintético de atualização](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/48892159532/artifacts/16578991640) e os [logs RED F01 e F05](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/48892159532/artifacts/16577986332). O hash do ZIP interno da extensão difere do hash do pacote externo de artefatos do GitHub.

## Retomada para reauditoria independente

Usar o SHA de código acima como objeto fixo. O registro de encerramento posterior modifica apenas este relatório e o STATUS. A revisão deverá confrontar a [base da auditoria](https://github.com/caiolunardi/Lunaris_Licita/commit/13f1456ce519f842a0ad832b6d7ef4608891d635) e as evidências originais do Grok com a candidata, cobrindo F01 a F08. O pacote original de evidências preservado pelo gestor tem SHA-256 `9d925899f1db27e79755148e402c27e4aa0c45fa19624f79f4e5aba4c06efb09`. Seus logs de reexecução permanecem distintos dos logs originais ausentes.

Pontos a revisar em F08 incluem a concorrência entre credenciais, a seleção após recusa, a expiração das reservas e o comportamento após timeout do cliente. Em F04 é preciso separar o que já foi demonstrado com APIs sintéticas das provas futuras de uploads retomáveis e recuperação por ID no Drive real.

A rodada de laboratório termina aqui. A reauditoria independente ainda não ocorreu. HML real e produção continuam bloqueadas. HF01 segue sem publicação, R162 adiada e Gabi congelada. Nenhuma mudança na main, migrations numeradas ou configuração remota.
