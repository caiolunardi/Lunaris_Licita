# HML-Prep 1 e 2 · Extensão 0.5.9

**11/12/2026 · LAB_ONLY · CI aprovado em 8/8 jobs · Branch `feat/hml-prep-20261211`**

Esta entrega registra a [revisão da AUD-02](LICITA_AUD_02_Revisao.md) sobre a 0.5.8 e implementa as correções locais. O arquivo da revisão está preservado integralmente, com SHA-256 `fb1955974c28ab9f78eca979415604044e19f428ca363c96cfa539867d1439aa`. A revisão documenta o estado anterior às correções.

O [primeiro commit](https://github.com/caiolunardi/Lunaris_Licita/commit/3cd1c14560a4da820d84af3d18ea0fd8f9a1d8de) parte de `bcfd902`. O [CI inicial](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/48902560769) detectou a recusa de `PRAGMA integrity_check` no D1 local e foi cancelado por concorrência após o novo envio. O [commit de correção](https://github.com/caiolunardi/Lunaris_Licita/commit/306f92d42b31cacc87a9f4644eb18e837934c084) separa a verificação SQLite dos testes no D1, confere o conjunto original de migrações e esclarece a seleção do anexo.

O [segundo CI](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/48902873248) aprovou a M023 e os testes da extensão. Quatro suítes ainda exigiam exatamente 22 arquivos de migração e interromperam a preparação de 24 testes. O [commit 3e9affa](https://github.com/caiolunardi/Lunaris_Licita/commit/3e9affae5a060501e5303cdca0e9d6e06db39a8c) atualiza as verificações de F11 e notificações. O novo auxiliar confere todos os nomes com o manifesto, exige a M023 na posição correta e reutiliza os hashes revisados. Nenhum caso de teste foi excluído.

## O que muda para o operador

Após uma falha de confirmação, use **Consultar resultado** na mesma aba. O número preenchido tem prioridade sobre a seleção. Uma nova seleção manual limpa o campo de número. A consulta não baixa arquivos, não reenvia bytes e não exige uma vaga de importação.

| Estado da tentativa | Como interpretar |
|---|---|
| `NAO_LOCALIZADA` | O servidor ainda não associou o UUID a um trabalho acessível. Pode haver uma leitura em andamento. Aguarde e consulte novamente. |
| `PREPARACAO` | O trabalho já foi reservado. O envio ainda não foi confirmado. |
| `INCERTA` | O envio pode estar em curso ou ter produzido efeito externo. Aguarde antes de decidir pela recuperação. |
| `VERIFICADA` | O trabalho correspondente foi verificado. A consulta não certifica que o arquivo permaneça inalterado no Drive posteriormente. |
| `CANCELADA_SEM_ENVIO` | A preparação foi encerrada antes do envio do arquivo. |
| `ABANDONADA_ADMIN` | O administrador encerrou a pendência. Pode haver um objeto no Drive. |

A página privada salva o UUID antes do envio no armazenamento da aba, separado por contratação e sequencial. A referência sobrevive ao recarregamento da mesma aba. Fechar a aba pode perder essa referência. A recuperação administrativa pelo sequencial continua disponível para pendências reais. A recuperação exige confirmação e pode reenviar os mesmos bytes com o ID reservado. O abandono exige ADMIN da empresa, revisão da pendência exata e confirmação explícita.

O Worker confere bearer, escopo, sessão, empresa, titular, contratação, anexo e permissões sobre documentos e versões. O UUID sozinho não autoriza consulta. O limite de consulta é 60 por minuto por usuário e empresa, separado das 20 tentativas de escrita. O cliente mantém a espera de 15 s. Não houve aumento dos limites de escrita.

## Banco e compatibilidade

A [M023](../../migrations/0023_extensao_documental.sql) contém 70 comandos. Os primeiros 66 correspondem ao plano da AUD-02. Os quatro seguintes criam `pncp_document_attempts` e três gatilhos. Essa nona tabela relaciona o UUID do cliente ao trabalho original. Uma repetição que aproveita a versão atual e uma recuperação recebem seus próprios identificadores de tentativa. Trabalhos novos e seus registros de tentativa são gravados no mesmo lote antes do envio. A consulta nunca infere o resultado de uma versão anterior só porque o anexo coincide.

O [gerador do plano](../../tools/extension/plan-r164d3-upgrade.py) confere os nomes e hashes da base M001–M022, compara o SQL numerado com o plano anterior e executa a verificação de integridade em SQLite. As suítes de extensão passaram a usar o caminho numerado, sem reaplicar as definições auxiliares do laboratório. O lote no D1 local inclui o registro em `d1_migrations`. Uma falha provocada ao final precisa reverter esquema, dados e registro.

O manifesto E5 permanece limitado às suas 13 migrações. O verificador de backup real da R161D continua exigindo a árvore histórica de 22 arquivos. O ensaio de regressão sintético isola a M022. Não utilizar o procedimento de publicação da R161D para esta versão.

SHA-256 da M023 com finais LF `b754d52c6921a6f15c10f82b8ce71f4e6fc14c4924b114d8f7545a5069c67551`.

## Evidências

No ambiente local, passaram 46 testes unitários selecionados e 45 casos com adaptador SQLite em memória. Um ensaio complementar do controlador, com servidor simulado e temporizador real, expirou em 15,008 s e retornou `VERIFICADA` na consulta subsequente, com uma única chamada de importação. A validação de D1, workerd e Chromium está no [CI do código 3e9affa](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/48903651049).

| Verificação | Resultado |
|---|---|
| [Banco populado](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/48903651049/job/150400843082) | 65 tabelas anteriores, incluindo o histórico de migrações, com todas as linhas anteriores preservadas. Nove tabelas novas. Registro único da M023. Reversão integral com falha induzida. |
| [Cliente](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/48903651049/job/150400842892) | 10 testes de desempenho, capacidade e consulta por tentativa. Outros 36 testes do cliente e da fronteira de HML. |
| [Autenticação](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/48903651049/job/150400842835) | 27/27 integrações em duas suítes. |
| [Paridade](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/48903651049/job/150400843060) | 17/17 em cada runtime. PDF de 8 MiB com uma leitura, um upload e nenhuma chamada inesperada. A consulta durante a leitura não confirmou prematuramente o envio. |
| [Extensão MV3](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/48903651049/job/150400842547) | Duas execuções. A camada de teste descartou a confirmação após a gravação pelo Worker. Consultar o resultado devolveu sucesso sem outro upload. Quatro uploads, dois documentos, quatro versões e zero consultas automáticas por execução. |
| [Interface Linux](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/48903651049/job/150400842909) e [Windows](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/48903651049/job/150400842929) | 138/138 em cada sistema, com Chromium F9 4/4 no Linux. |
| [Regressão do backend](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/48903651049/job/150400843071) | 426/426 unitários e 486/486 integrações em 35 suítes. Os testes de preservação e restauração sintética da M022 também passaram. |

Somando as duas suítes de autenticação separadas, foram 513/513 integrações em 37 suítes. As quatro suítes corrigidas aprovaram os 24 casos. O ensaio F11 registrou 486 linhas fictícias, 1.474 comandos SQL e 93 chamadas NEXT. Em cópias locais descartáveis, os validadores recusaram M023 ausente, M023 divergente, M024 desconhecida e alteração da M001.

Os testes direcionados e os dois runtimes repetem parte das suítes gerais. Na verificação de regressões, o workflow reintroduz falhas em cópias descartáveis. O retorno do defeito F05 também altera a numeração esperada no teste F04 subsequente. As duas execuções do código restaurado passaram integralmente.

As duas reconstruções locais e o pacote gerado pelo CI tiveram o mesmo SHA-256 interno para `lunaris-licita-lab-0.5.9.zip`, `94b45cec8f0c9e54df093324c3542563409ce865ae0f8544ba83dab8e2e9c510`. Uma instalação limpa das 23 migrações em SQLite passou em `integrity_check` e `foreign_key_check`.

## Continuidade

A próxima rodada é a **HML-Prep 3**. Preparar o build HML com origens fixas, o plano de proteção por IP do exchange e a configuração isolada com escrita inicialmente desabilitada. Nenhum recurso foi criado ou alterado na Cloudflare ou no Drive. Para os critérios de ativação, consultar o [plano H0–H5](R164D4B_HML_PLANO.md).

- **F02** continua dependente do ensaio de navegação nos portais reais em H2. As limitações da prova histórica estão documentadas na revisão.
- **F04 e F06** exigem comprovação em H3 e H4 do ID reservado, upload retomável, leitura e recuperação no Drive de teste. A reversão no D1 não remove objetos externos.
- **F05** mantém a escolha de uma cópia adicional de até 8 MiB no retorno de B para A. Repetir A em seguida aproveita a versão corrente verificada.
- **F07 e F08** ainda exigem validação da borda antes da exposição da API e medição de memória, tempos e concorrência no ambiente alvo.

O provisionamento em H0 exige autorização própria. A escrita no Drive de teste depende de H1 e H2 aprovados e autorização separada. Produção, publicação da HF01, R162 comercial e Gabi permanecem fora desta entrega.
