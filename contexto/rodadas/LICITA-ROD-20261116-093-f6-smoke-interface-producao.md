# LICITA-ROD-20261116-093 — F6 smoke visual de remessas em produção

- **ID:** `LICITA-ROD-20261116-093`
- **Sistema:** `licita`
- **Protocolo:** `context/v1`
- **Estado da rodada:** `ENCERRADA`

## Evidência visual enviada pelo operador

Após integrar a PR #46 à `main` e orientar a publicação Cloudflare, o responsável enviou duas capturas de tela do módulo **Envios** da sessão de produção autenticada (`Lunaris DEV · ADMIN`). As capturas demonstram:

1. **Lista de remessas:** há uma remessa nativa com identificador exibido `d64ec06b-dc6` (abreviado na UI), vinculada ao empenho `908080`, com situação **DESPACHADO** e rastreio **Não informado**. Essa remessa já existe na base de ensaio em PROD; a captura não prova quando ou por qual ação foi criada.
2. **Cadastro de remessa, sem envio do formulário:** com empenho de origem **2424**, linha do item **2**, descrição `teste`, a coluna **Compra / fornecedor** aparece e exibe **`67867867 · Anagato Informática`**, com **4 UN disponíveis** e quantidade nova ainda vazia. A coluna acrescentada na PR #46 está visivelmente presente e foi alimentada por dados da empresa/sessão autenticada.

**Resultado:** smoke visual da nova coluna de rastreabilidade e carregamento de saldo de origem F6 em produção **confirmado por captura do usuário**. Não é apenas uma simulação de frontend. Não inferir a versão UUID exata do Worker: o operador não colou nesta mensagem o log de `wrangler deploy` ou `deployments status` subsequente à PR #46; a presença do campo novo prova que o frontend atualizado está servindo essa sessão, não a identidade do deployment.

## Limites da prova

- O botão `Registrar remessa` está visível, porém **não foi acionado na segunda captura**; não atribuir a ela criação de nova remessa, aceite, recusa ou escrita D1.
- As capturas **não comprovam** `Carregar mais empenhos` numa lista com mais de 50 origens, nem o comportamento concorrente de troca de empenho; ambos passaram testes locais, sem prova de uso produtivo.
- A remessa em estado DESPACHADO vinculada ao empenho 908080 indica dados de ensaio persistidos em PROD. `Anagato Informática` foi declarada fornecedor fictício pelo responsável; não gerar nova remessa, NF interna, recebível, pagamento, crédito ou comprovante real com essa origem de teste.
- Testes previamente atestados: 69/69 Vitest, 19/19 Miniflare F6, TypeScript, build e F0_BUDGET_PASS; PR #46 merged em `012de453`. A F5 já está aceita no escopo incremental.

## Próximo desenvolvimento F6

Priorizar **metadados de despacho, rastreio e entrega, aceite/recusa cumulativos**, com ajustes end-to-end e testes sintéticos em D1 local/HML, sem nova escrita de teste em D1 PROD. Depois trabalhar notas internas, parcelas e conciliação, sempre separadas de emissão fiscal externa e crédito efetivamente recebido. Manter as pendências P243/P244 e R7 E5/E6 no backlog próprio.
