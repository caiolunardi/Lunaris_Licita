# LICITA-ROD-20261106-007 — Requisito de migração integral como fase final

- **Sistema:** `licita`
- **Protocolo:** `context/v1`
- **ID:** `LICITA-ROD-20261106-007`
- **Corte/fuso:** 2026-11-06, America/Sao_Paulo
- **Estado da rodada:** `RELATORIO_RECEBIDO` — decisão de requisito expressa pelo responsável e registrada; execução não autorizada.
- **Origem/mandato:** responsável determinou expressamente que **todos os dados e anexos já cadastrados no sistema Google Apps Script/Sheets/Drive sejam migrados integralmente**, sem recadastro e sem perda de funcionalidade para o usuário; a **migração é a fase final após o app pronto**.
- **Base documental:** proposta D1/R2 na PR de desenho #6, sem merge ou deploy.
- **Executor:** assistente documentou no GitHub; não acessou o Sheets/Drive de produção.
- **Âncora Git:** `Licita-Round: LICITA-ROD-20261106-007`
- **Verificação independente da migração:** `NAO_APLICAVEL_NESTA_FASE`

## Decisão vinculante e limites

1. O requisito de **100% de cobertura** vale para **registros históricos, vínculos, saldos, recebimentos, recorrências e todos os anexos**, mesmo que parte dos arquivos já esteja no Drive.
2. O novo desenho precisa prever proveniência/mapeamento, variações de dados históricos e localização de documentos (R2/Drive), sem depender da interface do Apps Script para abrir acervo antigo.
3. O desenvolvimento do app será completado e homologado **antes** de importar dados reais de produção; modelagem e testes antecipados com fixtures são permitidos.
4. A execução futura requer inventário real, backup, idempotência, reconciliação 100%, congelamento/delta final, relatório de divergências, teste de recuperação e aceite; **nenhum cutover automático**.
5. A temporalidade de **24 meses após encerramento** governa o arquivo dos anexos de licitações elegíveis, não autoriza excluir registros ou documentos durante a migração.

## Alterações documentais desta rodada

- [Plano específico de migração](../../docs/migration/PLANO_MIGRACAO_INTEGRAL_LEGADO_V0_1.md)
- [Modelo lógico D1/R2](../../docs/architecture/PROPOSTA_MODELO_D1_R2_V0_1.md)
- Continuidade, pendências, STATUS, START_HERE e índice de rodadas.

## Evidências e próxima ação

A declaração humana é suficiente para registrar o **requisito**, não para atestar sucesso futuro da migração. Próxima ação: revisar modelo e compatibilidade ainda em desenho; não criar tabelas, exportar registros nem transferir arquivos.
