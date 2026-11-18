# LICITA-ROD-20261118-118 — F11 comprovada em Windows e verificação diferencial do Context

- **ID:** `LICITA-ROD-20261118-118`
- **Sistema:** `licita`
- **Protocolo:** `context/v1`
- **Estado da rodada:** `RELATORIO_RECEBIDO`
- **Corte:** `2026-11-18`
- **PR:** `#67` (draft, sem merge ou deploy)

## Evidência operacional recebida

No Windows PowerShell 5.1, Node 24.18.0, o gestor executou `node tools/f11-homologacao-check.mjs` no commit `930904c`.

| Verificação | Evidência do log |
| --- | --- |
| Unidade F11 | 19/19 PASS |
| D1/Miniflare M001–M016, 470 registros e dois tenants | 4/4 PASS |
| Regressão M015/F7R | 3/3 PASS |
| Identidade/multiempresa F1 | 4/4 PASS |
| Interface Vitest | 110/110 PASS, 24 arquivos |
| TypeScript, build do Worker e cliente, orçamento | PASS |
| Verificador canônico integral de contexto | 257 falhas, gate interrompido |

O cenário de 470 registros demandou aproximadamente 59,57 s no ambiente de teste, sem medição independente de CPU/latência por instrução do D1 remoto. Não é prova de que a importação em um batch único caberá no runtime produtivo. Estas são evidências fornecidas pelo gestor, não execução independente nesta sessão.

## Diagnóstico e remediação documental

O `tools/verify-context.mjs` verifica todo o arquivo histórico das rodadas; muitas rodadas antigas não possuem os metadados obrigatórios, usam estados fora do formato canônico ou referem a biblioteca metodológica em locais restritos. Há também registros históricos não indexados. **Não apagar, reescrever ou atestar retroativamente o legado para obter verde.**

As rodadas F11 115, 116 e 117, produzidas sem os campos obrigatórios `ID`, `Sistema`, `Protocolo` e `Estado da rodada`, recebem metadados canônicos nesta correção. A rodada 118 é incluída no índice oficial e reconhecida no STATUS.

O novo `tools/f11-context-delta-check.mjs` executa o **mesmo validador canônico**, mas compara multiconjuntos de erros entre a branch F11 e a base Git **imutável** `adbd583302395581d41ac14154883bd80920d82f`, usando o histórico local `git show`. Erros introduzidos ou agravados na branch bloqueiam o gate. Erros preexistentes são contados e reportados explicitamente, sem se converterem em aprovação integral. A ferramenta original `tools/verify-context.mjs` permanece sem alterações. A bateria F11 executa esse controle diferencial no final, rotulando seu resultado como **gate delimitado**.

## Gates ainda pendentes

- Executar `node tools/f11-context-delta-check.mjs` no novo commit para comprovar zero regressões documentais.
- Executar novamente `node tools/f11-homologacao-check.mjs` no HEAD corrigido para teste integral da versão.
- O validador canônico **global** permanece bloqueado por dívida histórica: assunto de saneamento editorial próprio, sem alterar os fatos originais.
- A implantação real depende de validar limites operacionais do Worker/D1, preparar empresa/usuária, capturar fonte viva, executar backup/restore, aplicar M016 com autorização, fazer prévia/reconciliação e tratar anexos.

**Sem merge, deploy, migração D1 remota, Cloudflare Access, Drive, dados reais ou envios de e-mail nesta rodada.**
