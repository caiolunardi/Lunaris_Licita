# F11 — Inventário do legado vivo (17/11/2026)

Fonte: Google Sheets **Boletos**, consultado em modo leitura. O link, ID e dados privados não entram no Git. Sistema antigo permanece ativo, logo não há snapshot congelado.

| Aba | Linhas |
|---|---:|
| Licitacoes | 3 |
| ItensLicitacao | 3 |
| Empenhos | 0 |
| ItensEmpenho | 0 |
| Compras | 0 |
| ItensCompra | 0 |
| Envios | 0 |
| ItensEnvio | 0 |
| NotasFiscais | 0 |
| ItensNotaFiscal | 0 |
| Boletos | 39 |
| ContasRecorrentes | 2 |
| ContasReceber | 0 |
| Recebimentos | 0 |
| Orgaos | 3 |
| Fornecedores | 3 |
| Configuracoes | 19 |
| Historico | 49 |
| Operacoes | 49 |
| CotacoesPrecos | 0 |
| NotificacoesEnvios | 296 |
| **Total** | **466** |

Os cabeçalhos lidos correspondem às **21 abas/350 campos** catalogados em `legacy-field-keys.mjs`. O aumento desde 08/11 foi: Boletos 27→39, recorrências 1→2, Histórico 34→49, Operacoes 34→49, notificações 228→296.

**Não descartar linhas se a coluna A estiver vazia:** todos os 39 boletos têm `BoletoID` na coluna G, mas apenas 13 têm texto na primeira coluna. Fornecedores tem `FornecedorID` na B.

**Referências a anexos:** 15 `Boletos.Arquivo`, 1 `Boletos.ComprovantePagamentoURL`, 1 `Licitacoes.ArquivoPropostaURL`; total 17 referências, sem certeza de unicidade nem acesso aos bytes.

Nenhum dado foi escrito no D1. Usar `inspectLegacyWorkbook` (21 abas, hashes, IDs estáveis e quarentena), comparar dois snapshots consecutivos, mapear FK, conversão de dinheiro centavos e datas, importar na empresa aprovada pelo gestor, reconciliar valores/contagens e só então cortar a escrita do Apps Script. As 296 linhas de envio e o histórico NÃO podem gerar novos emails ou movimentos financeiros.

## Snapshot exportado e validado independentemente — 17/11/2026

Export **somente leitura** da planilha nativa Google `Boletos` em XLSX para área privada de trabalho, seguida de validação local por `artifact_tool`, JSON canônico e arquivo ZIP privado entregue ao operador. **Nunca adicionar XLSX/JSON/ZIP com dados reais ao GitHub.**

- Acesso Google Drive da origem confirmado: `lunaris.licitacoes@gmail.com` possui permissão `writer`; o proprietário da planilha é outra conta operacional. Não é necessário transferir propriedade para iniciar a migração.
- Snapshot: **21 abas, 350 campos, 466 linhas com conteúdo e 17 referências a anexos**; verificação de campos de ID estável em todas as abas: **0 IDs ausentes e 0 duplicados**. Atenção: isso não substitui conferência monetária/FK ou prova de que 17 anexos são distintos/acessíveis.
- SHA-256 export XLSX: `c1647ff5f2208742a93d9a7a82392cba321a45143963d1734e94c953b8db4714`.
- SHA-256 do manifesto das linhas canônicas: `e37fb44e7ec6087cd28079321dea6ce0be94a1de21d627aee76d69ab3055fb5e`.
- ZIP privado verificado (conteúdo `fonte/Boletos.xlsx`, `snapshot/rows.json`, `snapshot/manifest.json`, aviso de privacidade), 258.732 bytes, SHA-256 `955965325ed794c2b69894e50a273db9a119b16b35881958054714c5e3a50a39`; entregue ao usuário como anexo nesta conversa, **não versionado**.
- Metadados do manifesto: `targetCompanyId=null`, `migrationExecuted=false`, `writeToD1Authorized=false`. Nenhuma escrita em Cloudflare, nenhum usuário criado e nenhum e-mail enviado.
- O Google Sheets continua editável; export é um ponto no tempo. Exigir verificação de alterações/delta antes do corte definitivo do Apps Script.

**Próximo bloqueio operacional:** ferramenta atual não administra Cloudflare Zero Trust/D1. Para ativar a conta `lunaris.licitacoes@gmail.com`, incluir essa identidade na política `Allow` restrita da aplicação de produção Cloudflare Access e completar aceite autenticado do convite F11 quando o backend estiver testado e publicado. Também confirmar o `empresa_id` correto. Não criar um `usuarios` manual com `access_subject` fictício.
