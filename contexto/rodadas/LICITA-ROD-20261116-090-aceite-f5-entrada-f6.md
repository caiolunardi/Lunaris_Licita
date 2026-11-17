# LICITA-ROD-20261116-090 — Aceite funcional F5 e entrada na homologação operacional F6

- **ID:** `LICITA-ROD-20261116-090`
- **Sistema:** `licita`
- **Protocolo:** `context/v1`
- **Estado da rodada:** `ACEITA_NO_ESCOPO` 

> Atenção ao validador: o aceite relatado abaixo é **confirmação do operador em conversa**, não certificado de revisão independente com marcador AUDIT nem mandato SHA40. Não interpretar o campo editorial acima como o contrato de verificação independente E6.

## Confirmação do responsável

Em 16/11/2026 (America/Sao_Paulo), após envio de PowerShell e inspeção no navegador, o responsável declarou literalmente: **"cara, tudo confirmado"**. No contexto imediato, isso responde à verificação solicitada de `wrangler deployments list` e das telas autenticadas `/compras`, `/envios` e `/notas-fiscais`. O resultado detalhado da listagem de deploys não foi colado; portanto não há correlação documental entre o ID de upload `8202bc96-1fef-441b-b43e-7f5a4c4b75be` e o ID previamente ativo `64a3f8ec-7094-4437-9695-cb1ca28646f7` além do relato de confirmação. Não inventar esse vínculo.

## F5 — aceite funcional no escopo combinado

- F5 empenho: preço de venda ao órgão mantido.
- F5 compra: campo de custo unitário do fornecedor começa vazio e exige preenchimento, sem herdar preço do empenho.
- F5 fichas: compra diferencia custo de venda e não importa cálculos F4 automaticamente.
- Código na `main` via PR #44 e #45, testes no checkout do operador até `8718e71`: 65/65 Vitest, 39/39 Miniflare F5+F6, TypeScript/Vite/budget PASS; log de deploy e 100% do tráfego em versão Cloudflare registrados na rodada 089.
- Responsável confirmou visualmente os comportamentos da F5 no site. **F5 encerrada para a entrega incremental de funcionalidade (sem repetir a mesma checagem).**
- Permanecem fora deste aceite: retificação auditável genérica P243, classificação/saneamento dos ensaios fictícios PROD P244, Playwright recente, ensaio formal de concorrência/ACL remoto e auditoria R7 E5/E6 final.
- Não alterar os valores da compra fictícia `534534543`, empenho `908080`, ou fornecedor de ensaio `Anagato Informática` no banco PROD.

## F6 — início funcional

- O operador confirmou `/envios` e `/notas-fiscais` acessíveis, com o aviso que a nota interna não é emissão de NF-e na SEFAZ.
- UI/Worker/R7 e permissões já existem. 18 testes de integração sintéticos F6 passaram no pacote 39/39; não reconstruir.
- O escopo pendente é comprovar e lapidar o ciclo E2E F6: saldo expedível por compra, remessa fracionada, transporte/rastreio, aceite/recusa parcial, estados; nota interna de venda, parcelas, metadados oficiais externos, conciliação, retificação controlada e ligação a F7 sem recebimento fictício.
- Na produção, não criar remessa/note/parcelas a partir dos registros fictícios. Usar D1 local/HML com JWT/empresa/ACL para ensaios de escrita. Somente usar dados reais em PROD quando houver caso legítimo, permissões, backup e intenção explícita.
- A declaração de aceite do operador é suficiente para não repetir verificações básicas de UI, mas **não é prova de escrita remota F6**.

## Próxima implementação

Priorizar F6 Envios (consulta → saldo → criação de remessa → metadados/rastreio → aceite/recusa), depois Notas Fiscais internas (origem comercial → valores → parcelas → metadados → conciliação e retificação). Verificar front, Worker e contrato R7 ponta a ponta, corrigir lacunas funcionais e automatizar provas sintéticas em HML/local, promovendo em pequenas etapas na `main` com contexto atualizado.

Nenhum comando D1, migration, secrets, Cloudflare, merge ou deploy foi executado pelo agente nesta rodada de documentação.
