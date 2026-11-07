# Manifesto de proveniência — reauditoria externa DDL V1-R / PR #9

- **Recebimento:** 2026-11-07, America/Sao_Paulo.
- **Objeto:** PR #9 `caiolunardi/Lunaris_Licita`, commit `1554b5e4ed9f4d0952123225618db40dd2ab769f`.
- **Migration:** `migrations/0001_ddl_v1.sql`; checksum SHA-256 **alegado e documentado pelo revisor:** `f2688001f3229704edd1c7ddc3c830fb0bdb8f3ccae4119ab194939be44f0869`.
- **Autoria declarada no parecer:** Claude Opus 5.5 (Anthropic), sessão distinta do autor da DDL. **Não há validação externa da identidade/sessão; independência reconhecida conforme a declaração do próprio revisor.**
- **Parecer original recebido:** `Parecer de reauditoria — DDL V1-R (PR #9 @ 1554b5e).md`; 23.103 bytes; SHA-256 local `56b2e9558388e3ca35412c1b860e43b6957abf0169b031ab546cfad38a208e37`. O **texto integral foi espelhado sem edição substantiva** em [PARECER_REAUDITORIA_EXTERNA_DDL_V1R_PR9_1554b5e.md](PARECER_REAUDITORIA_EXTERNA_DDL_V1R_PR9_1554b5e.md). A cópia GitHub pode ter normalização do serviço de arquivo; o hash acima refere-se ao arquivo anexado na conversa.
- **ZIP original recebido:** `reauditoria_ddl_v1r_provas_1554b5e.zip`; 48.378 bytes; SHA-256 local `629fd767767cb057c81851a80433d7ec08433b6adabec6e0332794b720b60663`. **O binário ZIP não foi versionado no GitHub** nesta rodada; foi inspecionado como anexo da conversa. Para execução posterior, exigir pacote com este hash antes de reexecutar scripts.
- **Escopo de conferência efetuada pelo receptor:** leitura integral do parecer, inventário do ZIP, conferência de saídas `saidas/d1_local_resumo.txt` e `saidas/provas_resultado.json`, confirmação do HEAD da PR #9 e inspeção por busca dos predicados relevantes no SQL via GitHub. **Não foram reexecutados** aqui os scripts externos do ZIP; as reproduções executadas em SQLite/D1 local constam **como evidência relatada pelo revisor**, não como nova execução do receptor.

## Amostras de arquivos do ZIP

| Arquivo interno | Bytes | SHA-256 |
| --- | ---: | --- |
| `00_analise_inicial_cega.md` | 3.460 | `5a0050702b64cb50deaf9667a1ef891881c43e3afefcab13b9051b2f57889a7a` |
| `provas_adversariais.py` | 42.157 | `bf555d9c18c0f0343d64d1b73d65690704a0ca07f38a6ace20aa4132bad6defd` |
| `provas_a01_a12.py` | 14.280 | `ab4295c6f033a0c8556a926f48d0687593a33604cd06114bc32b5d937fa6443b` |
| `saidas/provas_resultado.json` | 14.228 | `12be4a0f5f9c27d3a7f2a48b10c335513649a75411b00f7c710ece58394889b9` |
| `saidas/d1_local_resumo.txt` | 1.253 | `26957811584afea351d4f1cd148557ae132e0806454be3ff3f74c72b53fc8c4b` |
| `d1/p05.sql` | 3.528 | `07d1552d03be3f543129ad103723aa691ac574715ad80a0aa2ee33d205254d2c` |

O ZIP também inclui fixtures SQL D1 para p01, p02, p04, p07, p08, p09, p22, p23, scripts adicionais e logs. Não executar código recebido automaticamente em CI; após inspeção, incorporá-lo como teste reproduzível com autorização em rodada de correção.

## Status confirmado no GitHub para SHA auditado

- PR #9: `open`, `draft=true`; HEAD exato confere com o parecer.
- Check `check`: **success**, [GitHub Actions 42311490209](https://github.com/caiolunardi/Lunaris_Licita/actions/runs/42311490209).
- Check `Workers Builds: lunaris-licita`: **failure**. **Causa ainda não determinada**; exige inspecionar logs Cloudflare, não presumir relação causal com a DDL.
- Nenhuma migration foi aplicada ao D1 remoto pelo trabalho desta auditoria.

## Interpretação

O conjunto de provas justifica **`BLOQUEADO_PARA_D1_REMOTO`** até remediação dos achados e novos testes que neguem as operações indevidas e permitam dados históricos legítimos. Não usar CI verde da PR #9 como certificação de integridade. A exigência de migração de 100% dos dados e anexos do Apps Script/Sheets/Drive permanece imutável.
