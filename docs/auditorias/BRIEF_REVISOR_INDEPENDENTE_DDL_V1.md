# Briefing para auditoria independente externa — DDL V1

> **Objetivo:** segunda auditoria genuinamente independente por outro agente/revisor (Claude, Gemini, pessoa técnica ou equivalente). A auditoria adversarial do ChatGPT **não pode revisar a si mesma**; não importar o veredito preliminar como verdade. Executar exclusivamente leituras e testes locais.

## Fonte congelada

- Repo: `caiolunardi/Lunaris_Licita`.
- PR autora da DDL: [#7](https://github.com/caiolunardi/Lunaris_Licita/pull/7).
- **Commit exato obrigatório:** `81212c206d0c6b4d8f05f005b8dc4424f3b963f9`, não `main` nem `HEAD` móvel.
- SQL: `migrations/0001_ddl_v1.sql`.
- Modelo: `docs/architecture/MODELO_RELACIONAL_CANDIDATO_V1.md`.
- Matriz: `docs/architecture/MATRIZ_COBERTURA_LEGADO_V1.md`.
- Contratos: `docs/architecture/CONTRATOS_TESTES_RELACIONAIS_V1.md`.
- Legado: `historico/apps-script-v0.7.0/appsscript/`, em particular Boletos, DocumentosEVinculos, Financeiro, Recorrencias, ValidacaoFluxo e Operacoes.
- Testes: `tests/test_ddl_v1.py`, `tests/test_ddl_v1_guardas.py`, `tests/test_modelo_sqlite_v1.py`.

## Mandato do auditor

1. **Primeira passada às cegas:** *não leia ainda* `docs/auditorias/PARECER_TRANSVERSAL_DDL_V1_20261106.md` nem `tests/test_auditoria_transversal_v1.py`. Leia SQL, legado, matriz e contrato. Liste os defeitos encontrados de modo independente, com prova mínima reproduzível.
2. Verifique todas as 39 tabelas por integridade de escopo `empresa_id`, FKs compostas inclusive `NULL` e importação legada, invariantes de estados/finanças, estornos, recorrências, anexos e segurança R2/Drive. Prove que não há aceitação silenciosa de estados impossíveis ou rejeição de estados legítimos.
3. Diferencie **invariante de SQL**, **obrigação do backend ainda ausente**, **regra de produto** e **suspensão obrigatória de migração**. Não chame comportamento pendente do Worker de bug comprovado na DDL sem demonstrá-lo.
4. Use testes SQLite local e, se necessário, Wrangler D1 `--local` com configuração e identificadores fictícios; **NUNCA** `--remote`, nunca executar SQL em Cloudflare real, não tocar dados operacionais, não editar a PR #7.
5. Avalie a precisão do contrato de compatibilidade: 350 nomes de campo não equivalem a importar 100% de linhas e anexos reais; não admitir normalização que descarte originais ou "corrija" dados sem evidência.
6. **Segunda passada:** agora compare sua lista com o [parecer de 12 achados](PARECER_TRANSVERSAL_DDL_V1_20261106.md) e [provas isoladas](../../tests/test_auditoria_transversal_v1.py). Classifique cada achado como CONFIRMADO, PARCIAL, NÃO_REPRODUZIDO, FALSO_POSITIVO ou DIFERIDO_AO_WORKER, com justificativa técnica.
7. Entregue relatório no próprio repositório em ramo de auditoria distinto, com SHA auditado, identidade da ferramenta/revisor, evidência de execução e uma decisão `APROVADO_NO_ESCOPO` / `APROVADO_COM_RESSALVAS` / `BLOQUEADO`. **Não marcar READY=YES automaticamente**, não fazer merge, não modificar migration sem mandato explícito.

## Critérios para aceitar revisão como independente

- Execução identificável de outra ferramenta/pessoa (não somente o mesmo assistente reorganizando seu próprio texto).
- SHA exato observado e escopo conferível; reproduções e logs anexados.
- Conclusões anteriores tratadas como hipóteses, não como gabarito.
- Conflitos divergentes explicitados, não apagados; autorização humana posterior e separada.
