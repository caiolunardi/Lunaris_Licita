# Inventário agregado do legado — primeira leitura protegida em 08/11/2026

Fonte identificada via Google Drive: planilha nativa intitulada **Boletos**, última modificação reportada na busca: 08/11/2026 18:00:15 UTC. **NÃO gravar ID/URL da planilha no Git**, para não ligar o código a recursos privados. Inspeção somente leitura de 21 abas, cabeçalhos, retângulos de dados A2:Z1000 (A2:L1000 em notificações) e metadata de anexos; não houve exportação, cópia nem escrita. Se a fonte for alterada após essa observação, este inventário deixa de ser corte válido para migração e deve ser refeito.

| Aba original | Colunas de cabeçalho | Linhas preenchidas |
| --- | ---: | ---: |
| Licitacoes | 23 | 3 |
| ItensLicitacao | 26 | 3 |
| Empenhos | 25 | 0 |
| ItensEmpenho | 16 | 0 |
| Compras | 18 | 0 |
| ItensCompra | 15 | 0 |
| Envios | 21 | 0 |
| ItensEnvio | 12 | 0 |
| NotasFiscais | 21 | 0 |
| ItensNotaFiscal | 13 | 0 |
| Boletos | 25 | 27 |
| ContasRecorrentes | 12 | 1 |
| ContasReceber | 16 | 0 |
| Recebimentos | 16 | 0 |
| Orgaos | 14 | 3 |
| Fornecedores | 13 | 3 |
| Configuracoes | 5 | 19 |
| Historico | 10 | 34 |
| Operacoes | 11 | 34 |
| CotacoesPrecos | 26 | 0 |
| NotificacoesEnvios | 12 | 228 |
| **TOTAL** | **350** | **355** |

- **10 abas com dados, 11 sem linhas preenchidas** na varredura A:Z e primeiro identificador, dentro da extensão atual até linha 1000. 40 registros de cadastros/financeiro/recorrência, 315 registros de configuração e trilhas técnicas.
- `Boletos`: **27/27 IDs não vazios** na coluna `BoletoID` (G); nenhuma duplicidade nos IDs lidos; somente **13/27** preenchimentos na coluna histórica `Fornecedor` (A); **14 boletos têm A vazia, mas G preenchida**; 13 registros vinculados a recorrência. Um importador que use a coluna A como presença perderá 14 títulos.
- `Fornecedores`: `FORNECEDORES` é o campo de **nome antigo** na coluna A, e `FornecedorID` a identidade estável na B — **estrutura já documentada** no código `Esquema.gs` e matriz de cobertura; não reordenar.
- `Licitacoes`: 3 IDs na coluna A, sem duplicidades nessa leitura. `ContasRecorrentes`: 1 ID em A. `Fornecedores`: 3 IDs na B. `NotificacoesEnvios`: 228 IDs na A sem duplicidade observada.
- Anexos referenciados: **14** links em `Boletos.Arquivo`, **1** em `Boletos.ComprovantePagamentoURL` e **1** em `Licitacoes` (campos edital/proposta), total **16 URLs distintas**, todas Google Drive e com ID extraível. **16/16** objetos retornaram metadados acessíveis, MIME `application/pdf`; não houve download dos bytes, cálculo de SHA, contagem de objetos órfãos nem análise de versões em pastas externas. Logo `DOCUMENTOS_INTEGROS=NAO_VERIFICADO`.
- A existência de 228 linhas em histórico de notificações **não** cria trabalho pendente de envio; a importação deve preservar estado histórico sem chamar SMTP/outbox.
- O inventário total da planilha foi observado **uma vez**; não prova consistência transacional entre abas em plena operação. Para cutover: cópia/snapshot consistente, comparação delta e pelo menos dois relatórios de reconciliação em momentos diferentes.

### Controles obrigatórios do futuro exportador

1. Resolver a planilha de origem por identificação validada fora do Git; manifest e credenciais fora do repositório.
2. Capturar cabeçalhos exatos; comparar 350 campos contra `legacy-field-keys.mjs` e matriz `MATRIZ_COBERTURA_LEGADO_V1.md`.
3. Ler linhas por **intervalo completo de colunas**, não por primeira coluna ou `getLastRow()` isolado; preservar valores de apresentação e valores tipados conforme contrato de cada campo.
4. Gerar chave estável (tipo da aba + ID original) e digest de linha; recusar duplicatas/colisões e linhas sem identidade, ou registrá-las em quarentena explícita; não inventar data/pagamento.
5. Gerar relatório financeiro de títulos e baixas em centavos, datas civis America/Sao_Paulo; preservar vínculos de recorrências/competências e não criar parcelas históricas já pagas.
6. Inventariar todas as pastas permitidas e versões de anexos separadamente; provar SHA-256/tamanho de bytes, permissões, vínculo pai e cópia verificada antes de sinalizar concluído.
7. Não migrar segredos/configuração incompatível para D1 público. Não disparar notificação antiga ou alterar o Apps Script durante coleta.
8. Importar D1/R2 em HML com ledger, checkpoints, idempotência e reconcili­ação zero perdas; só após aprovação separada executar o corte produtivo.

**Estado:** `SOURCE_METADATA_READ_ONLY_PASS`, `SCHEMA_350_350_OBSERVED`, `SOURCE_ROW_COUNTS_OBSERVED`, `DRIVE_LINKS_METADATA_16_16_PASS`, `PDF_HASH_AND_PARENT_CHECK=OPEN`, `IMPORTER_REAL=ABSENT`, `CUTOVER=BLOCKED`. Estes são resultados de análise, **não certificação externa**.
