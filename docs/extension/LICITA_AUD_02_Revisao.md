# Lunaris Licita · Revisão da AUD-02

**11 de dezembro de 2026 · Extensão 0.5.8 · LAB_ONLY**

**Recomendação.** Aceitar a candidata em laboratório com ressalvas e avançar para a preparação local da homologação. Ainda faltam condições para criar recursos de HML, habilitar escrita no Drive ou publicar em produção. A revisão não concede autorização operacional.

A análise cobre o [código 29dee77](https://github.com/caiolunardi/Lunaris_Licita/commit/29dee7723ae9048fc2a721ac0cf33d3c8cf47370), o [CI 48892159532](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/48892159532) e os dois pacotes de auditoria. O [encerramento bcfd902](https://github.com/caiolunardi/Lunaris_Licita/commit/bcfd90266b55f4989a8ca10b426de2ca15345c7a) alterou apenas STATUS.md e o relatório de Performance.

## O que fazer em cada etapa

| Momento | Recomendação e critério de aceite |
|---|---|
| Preparação local · R-01 | Acrescentar as rotas POST `documents-pending` e `documents-abandon` ao plano e ao classificador da API de HML. Testar método, origem e credencial. Manter a validação de ADMIN ativo, empresa, permissões e identificação exata da pendência no servidor. O abandono exige confirmação explícita. A importação comercial continua fora do escopo. |
| Preparação local · R-02 | Transformar a candidata de banco na M023, separando os validadores históricos da M022 dos novos. Testar instalação limpa, atualização de banco populado, preservação de todas as linhas das 65 tabelas anteriores, índices, gatilhos, integridade e reversão em caso de erro. Evitar aplicar as mesmas definições duas vezes nas suítes. |
| Antes de expor a API · F07 | Prever e verificar limitação por IP na borda para a troca do código de autorização. Preservar as quotas por autorização. Manter distintos os hosts de login e de API. |
| H0 a H2 | Somente após R-01 e R-02, CI aprovado e autorização para provisionar. Conferir isolamento, credenciais de teste, Access, expiração, revogação e comportamento em páginas reais dos portais, inclusive navegação sem recarregar. Escrita documental desabilitada. |
| Antes da escrita · F08 | Recomendo distinguir consulta do resultado e recuperação. Após perda da resposta, identificar a tentativa exata e mostrar o estado conhecido, sem reenvio automático. Testar conclusão tardia, operação em curso, tentativa incerta e versão anterior já existente. |
| H3 e H4 · F04, F06 e F08 | Após H1 e H2 e autorização separada de escrita no Drive de teste, verificar ID reservado em upload retomável, leitura pelo mesmo ID, pasta, tamanho, SHA-256, falhas e recuperação. Medir tempo e memória no ambiente alvo. Simular conclusão tardia após abandono e inventariar objetos remanescentes. |
| H5 | Revogar credenciais, suspender HML e preservar inventário e evidências. A produção exige decisão posterior. |

## O que muda na leitura do parecer

### A confirmação após timeout pode falhar mesmo quando o arquivo foi salvo

O cliente encerra a espera em 15 s. O Worker tem um orçamento de 120 s para chamadas externas. O prazo do cliente pode acabar antes de a operação terminar. A [interface](https://github.com/caiolunardi/Lunaris_Licita/blob/29dee7723ae9048fc2a721ac0cf33d3c8cf47370/extension/chrome/documents.mjs#L46-L52) orienta a conferir. Quando o registro já está verificado, a [reconciliação](https://github.com/caiolunardi/Lunaris_Licita/blob/29dee7723ae9048fc2a721ac0cf33d3c8cf47370/web/ui/worker/r164b2-document-import.mjs#L85-L100) não encontra pendência e responde 409. O [teste em workerd](https://github.com/caiolunardi/Lunaris_Licita/blob/29dee7723ae9048fc2a721ac0cf33d3c8cf47370/web/integration/r164c1-workerd-parity.test.mjs#L376-L387) verifica essa sequência após a importação.

No ensaio complementar, o controlador original expirou em 15,01 s. Com a resposta 409 simulada conforme o contrato do Worker, devolveu `reconciliation_required` ao conferir. Não ocorreu reenvio automático. O teste reproduz a experiência do cliente com servidor simulado. Não houve upload real.

`JA_IMPORTADO` pertence à operação de importar novamente quando os bytes e os vínculos da versão corrente conferem. A ação de conferir pode tentar recuperar uma pendência com o mesmo ID e os mesmos bytes. Por isso, convém oferecer uma consulta somente de leitura, vinculada à tentativa desde o início e sujeita às mesmas permissões. Um sucesso antigo do mesmo anexo não basta para confirmar a tentativa atual.

### A prova histórica de privacidade precisa de correção

No log 303 da AUD-02, três testes encerraram com `JSDOM is not defined`. No arquivo t03 entregue, a declaração de `JSDOM` ficou dentro de um comentário na linha 4. O quarto teste pressupõe que a versão antiga reconheça a mensagem nova `pncp-review`. Desconsidero o 0/4 como prova histórica e o 4/4 do log 302 como resultado reproduzível a partir desse arquivo. Isso limita a evidência complementar de F02.

Repeti a comparação com os scripts originais das duas versões em Node, com páginas e respostas simuladas. Cada lista continha 50 links válidos. A tabela mostra o que ocorreu antes de qualquer clique.

| Portal e tela | 0.5.4 · 13f1456 | 0.5.8 · 29dee77 |
|---|---|---|
| PNCP, lista | 1 mensagem com 50 IDs e 50 vínculos simulados visíveis | 0 mensagens e 0 componentes |
| PNCP, detalhe | 1 mensagem e 1 vínculo simulado visível | 0 mensagens e 1 botão neutro |
| Compras, lista | 0 mensagens e 50 componentes | 0 mensagens e 0 componentes |
| Compras, detalhe | 0 mensagens e 1 componente | 0 mensagens e 1 botão neutro |

Na candidata, os cliques sintéticos e as mudanças de rota não enviaram consultas. A validação das mensagens exigiu a identidade da página correspondente. O executável local do Chromium estava indisponível. Este ensaio usa um DOM mínimo. A prova em [Chromium MV3](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/48892159532/job/150361222853) vem do CI e dos logs 400 e 401 da AUD-02. Mantenho F02 como corrigido em laboratório.

### A M023 envolve mais que os campos citados

O [classificador proposto](https://github.com/caiolunardi/Lunaris_Licita/blob/29dee7723ae9048fc2a721ac0cf33d3c8cf47370/tools/extension/r164d4b-hml-boundary.mjs#L13-L22) devolveu `unknown_route` 404 nas duas rotas administrativas. Os controles de importação e reconciliação passaram para a verificação de credenciais. Essa proposta ainda não está implantada.

O plano de atualização já ensaiado contém 66 comandos, oito tabelas novas e a reconstrução de `documento_vinculos`, com revisão de índice e gatilhos. O [gerador](https://github.com/caiolunardi/Lunaris_Licita/blob/29dee7723ae9048fc2a721ac0cf33d3c8cf47370/tools/extension/plan-r164d3-upgrade.py#L20-L22) exige exatamente 22 migrações. Há suítes que carregam todas as migrações e depois aplicam as definições auxiliares. A introdução da M023 deve atualizar esses consumidores e manter reproduzível o ensaio anterior. O CI atual comprova o ensaio sem numeração.

### Demais ressalvas

- **F05.** Recomendo aceitar o custo da cópia extra ao retornar de B para A, até 8 MiB por retorno. Em A → B → A → A, o laboratório registrou três versões e três uploads. A última repetição aproveitou a versão corrente.
- **F04 e F06.** A confirmação de IDs no Drive real segue parcial. A reversão no D1 e o encerramento administrativo podem deixar objetos no Drive. O abandono deve preservar o histórico. HF01 segue sem publicação.
- **F08 e memória.** Reproduzi 10.682.363 bytes, cerca de 10,19 MiB, de variação de ArrayBuffers em Node 24 sem tamanho declarado. O buffer final tinha 8 MiB. Com tamanho declarado, a variação também foi 8 MiB. O [relatório de Performance](https://github.com/caiolunardi/Lunaris_Licita/blob/bcfd90266b55f4989a8ca10b426de2ca15345c7a/docs/extension/R164_PERFORMANCE.md) já distingue essas métricas. O pico total de memória do Worker continua desconhecido.

## Integridade e alcance da revisão

| Fonte | Resultado conferido |
|---|---|
| AUD-02 | 111 arquivos, CRC válido, 110/110 hashes do manifesto. O parecer avulso é idêntico ao interno. |
| AUD-01 | 14 arquivos, CRC válido, 13/13 hashes, incluindo os quatro arquivos originais de teste. Os logs históricos que só apareceram no terminal continuam ausentes. Os registros posteriores estão identificados como reexecuções. |
| CI e logs do Grok | 8/8 jobs no CI. Os logs contêm 424/424 unitários e 512/512 integrações em 37 suítes, correspondentes a 485 gerais e 27 de autenticação. Paridade 17/17 em cada runtime. UI 138/138 em cada sistema e F9 4/4 foram consultados no CI. |
| Reexecução desta revisão | 44/44 testes selecionados em nove arquivos, comparação F02, classificação de rotas, controlador com timeout e medição F08. O recorte repete parte da cobertura existente. |

O complemento inclui scripts, saídas, instruções e hashes. Esta revisão não alterou o repositório, não disparou CI e não acessou serviços reais do produto.
