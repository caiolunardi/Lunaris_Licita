# Plano v0.1 — Migração integral do legado Apps Script/Sheets/Drive

> **Estado: REQUISITO DE PRODUTO CONFIRMADO, EXECUÇÃO ADIADA.** O responsável determinou em 06/11/2026: **todos** os dados cadastrados por meio do Apps Script e **todos** os anexos associados devem continuar disponíveis no novo Lunaris Licita. Para o usuário, a migração deve ser apenas uma mudança de plataforma. **A migração real de produção é a fase final, depois de o novo app estar completo e homologado.** Este texto não autoriza acesso, exportação, exclusão, transferência ou criação de recursos reais.
>
> Referência de modelagem: [proposta D1/R2 v0.1](../architecture/PROPOSTA_MODELO_D1_R2_V0_1.md). O legado em Git é **código histórico**, não cópia dos dados de produção.

## 1. Escopo irrenunciável (100% do universo de origem)

- Todos os registros reais persistidos pelo sistema no Google Sheets, de todas as abas de produção, incluindo licitações, itens, empenhos, compras, envios, NF de compra/venda, títulos, contas recorrentes e competências, parcelas, recebimentos/estornos, fornecedores/órgãos, cotações, configurações aplicáveis, operações/histórico e diário de notificações quando pertinente.
- Todos os anexos vinculados: editais, propostas, empenhos, boletos, notas fiscais PDF/XML, comprovantes de pagamento, recebimento, compra, envio e versões substituídas acessíveis no acervo de origem. Preservar referências externas legitimamente cadastradas, distinguindo link de arquivo sob gestão do app.
- Campos vazios e datas/valores históricos desconhecidos, estados, cancelamentos, revisões, justificativas, nomes originais e relacionamentos. Nunca preencher informação ausente por suposição, converter zero em desconhecido ou inventar pagamento.
- Registros legados possivelmente sem ID: criar **mapeamento explícito e estável de migração** (não depender de número de linha como identidade definitiva); colisão/ambiguidade fica em quarentena para decisão humana sem perda do original.
- Contas de despesa avulsas/desvinculadas de licitação **também entram no escopo**: a política de temporalidade de 24 meses de processos encerrados não autoriza omitir seus documentos.

## 2. Compatibilidade a projetar desde agora

1. O D1 deve aceitar os tipos, estados e dados realmente encontráveis no legado, inclusive `NULL` e registros incompletos compatíveis com o contrato histórico. Se uma regra nova rejeitar dados antigos, especificar representação de legado/quarentena e resolução explícita, não os descartar.
2. Planejar IDs preservados quando já estáveis; tabelas `lotes_migracao`, `migracao_referencias`, `migracao_itens` e digests/provenance de origem para rastreamento idempotente. Migração não duplica título mensal, baixa, estorno ou documento após uma retomada.
3. O D1 armazena metadados, versões e vínculos; o R2 privado recebe os anexos operacionais do legado. Todos os arquivos devem estar no **catálogo documental do novo app**, com acesso autenticado: documentos históricos elegíveis podem permanecer no Drive sob controle de acesso e integração do novo app, sem dependência do Apps Script.
4. Para cada documento versionado registrar fonte, identificador externo/Drive quando houver, nome, tamanho, tipo, SHA-256 conferido quando tecnicamente possível, localização final, estado de verificação e vínculo com o registro dono. Arquivos ausentes/inacessíveis viram **pendências bloqueantes ou exceções documentadas**, não um sucesso fictício.
5. A regra de arquivo histórico R2 → Drive após 24 meses de encerramento, e 30 dias adicionais de segurança, vale após a migração conforme a política aprovada; não destruir o acervo de origem durante o cutover.

## 3. Cronologia e gates

| Fase | Quando | Produto e gate |
| --- | --- | --- |
| A — Modelagem | **Agora** | Projetar schema D1/R2 compatível com todos os casos do legado; manter matriz origem → destino. Sem importação de produção |
| B — Aplicativo novo | **Após aprovar modelo** | Implementar e testar módulos e anexos com dados sintéticos/sanitizados; paridade funcional com o Apps Script, acesso/autorizações auditados |
| C — Pré-migração | **Depois do novo app pronto e homologado** | Inventário completo dos Sheets e Drive reais, autorizações necessárias, auditoria de vínculos/versões, backup íntegro, relatório de divergências e plano de rollback |
| D — Migração final | **Última fase operacional** | Congelar writes de origem em janela acordada ou capturar delta consistente; exportar/importar integralmente e sem duplicação; revisar as exceções; reconciliar registros, saldos e anexos |
| E — Corte e monitoramento | **Somente após migração aprovada** | Testes com usuários, acesso a anexos antigos pelo novo app, aceite formal de totalidade e integridade; tornar novo sistema principal e manter fonte preservada; eventual desligamento do legado é decisão posterior |

**Preparação antecipada permitida:** elaborar inventário **de código e mapeamento de schema** agora. Não acessar, mover ou importar dados reais nesta rodada.

## 4. Reconciliação e critérios de aceite da migração

- Contagem de **todos os registros por tabela e categoria**, reconciliando linhas válidas, pendências, descartadas por regra expressa (nenhuma omissão silenciosa) e IDs de origem; checar duplicatas, referências órfãs e totais.
- Comparações financeiras por períodos e por entidade: valores nominais, pagos conhecidos, datas, vencidos, saldos a receber, retenções, créditos e estornos. Não exigir igualdade artificial de cálculo se houver defeito/ambiguidade pré-existente: abrir divergência e obter decisão humana.
- Recorrências: conferir regra, competências históricas já geradas e canceladas, **unicidade por competência**, títulos pagos/abertos e projeção futura sem duplicação ou geração retroativa inventada.
- Conferir **todos os anexos do inventário**, existência, acesso, versão, associação ao registro certo e integridade por hash/tamanho quando disponíveis; validar recuperabilidade no novo app. Links sem permissão, arquivo perdido ou origem ilegível impedem declarar 100% migrado.
- Amostras funcionais ponta a ponta por processos antigos e novos: licitação → empenho → compra → envio → NF → boleto → quitação/recebimento; inclusive contas avulsas e relatórios.
- Ter relatórios `origem × destino`, erros e exceções rastreáveis; **não concluir com pendências críticas**. O percentual 100% só pode ser afirmado depois de comprovar o universo definido, e exceções exigem aprovação separada, não serem contadas como sucesso.
- Backup original consistente do Sheets e Drive, restore ensaiado quando possível, e plano de rollback. Não excluir fonte original no ato do corte; impedir gravação divergente nos dois sistemas durante a migração.

## 5. Restrições de privacidade e continuidade

- Dados reais, números de conta, identificadores de planilhas/Drive, tokens e arquivos privados **fora do repositório Git**; apenas código, mapeamentos genéricos, scripts, critérios e relatórios sanitizados.
- Acesso restrito ao usuário autorizado, menor privilégio nas credenciais de importação e auditoria de operações.
- Não considerar Google OAuth de login como autorização automática para ler todo o Drive: é necessário planejar integração do Drive, escopos e conta proprietária.
- Scripts de importação devem ser **reexecutáveis com o mesmo efeito**, com checkpoints, detecção de divergências e lógica para pausa segura; não apagar arquivos antigos nem fazer overwrite silencioso.
- O app legado permanece operacional durante desenvolvimento; o congelamento/sincronização final exige plano e comunicação, sem prometer ausência total de janela operacional até testar.

## 6. O que não foi feito

Nenhuma planilha de produção foi lida, nenhuma pasta do Drive foi varrida, nenhum arquivo foi enviado ao R2, nenhum banco D1 foi criado e nenhum dado foi alterado. O requisito foi incorporado ao **planejamento** para garantir que o desenho do banco e do gerenciador de documentos permita a migração integral na última fase.
