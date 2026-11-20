# LICITA-ROD-20261120-127 — F11C pré-corte: fonte real 486 e conciliação

- **ID:** `LICITA-ROD-20261120-127`
- **Sistema:** `licita`
- **Protocolo:** `context/v1`
- **Estado da rodada:** `PREPARADA`
- **Corte:** `2026-11-20`
- **Base:** PR #69 draft, SHA `15e015820518fe00f29383cd734a00018f4da807`.
- **Natureza:** ferramentas LOCAIS / auditoria não mutável; sem liberação para produção.

## Avanço concreto realizado

A usuária `lunaris.licitacoes@gmail.com` já aparece nas capturas de `licita.lunaris.dev.br/identidade` com perfil Gabriela, empresa `Comercial Lunardi - ME`, sessão de produção validada; o Google Drive da empresa aparece autorizado, pasta `Lunaris Licita` selecionada. Isso é prova visual do login e da configuração de armazenamento **na UI**; não valida backup/restauração, leitura da origem ou Workerd F11B.

Fonte Google Sheets `Boletos` localizada e examinada por conector Google Drive em modo leitura; o conector desta conversa usa outra identidade Google que possui acesso à planilha. Exatamente **21/21 abas e 350/350 cabeçalhos** correspondem a `web/src/r7/legacy-field-keys.mjs`. Releitura de colunas de chave estável: **486 linhas** em 20/11, sendo 316 em `NotificacoesEnvios` (levantamento anterior tinha 470 linhas e 300 avisos). XLSX da origem foi exportado, lido no ambiente privado e convertido em `snapshot/rows.json` compatível com estrutura do importador; **nenhum conteúdo de linhas, XLSX, JSON ou ZIP com dados reais foi enviado ao GitHub**.

Verificações locais sem D1: 0 IDs faltantes/duplicados, 0 referências explicitamente sem pai na matriz de 25 FKs verificadas, 17 URLs de anexos em formato admissível (NÃO copiados), 39 boletos: 10 pagamentos completos, **1 pago com informação insuficiente**, 28 não pagos. Valor nominal agregado 5.443.628 centavos; pagamentos completos 1.938.782 centavos. SHA-256 de **bytes do JSON privado**, para conferência pelo gestor, é `0d35cb2f96daa1a8232e681fbbe628285991357a4c3b72abc74da8d06273fbbb`; **não confundir com fingerprint do Worker PREVIEW**. O pacote privado, disponibilizado à operadora na conversa, contém original XLSX, `snapshot/rows.json`, manifesto e orientações.

## Proteção contra corte prematuro

A empresa `Comercial Lunardi - ME` pode ter dados operacionais já cadastrados; o F11B `destinationEmpty` exige tenant rigorosamente vazio. D1 PROD ainda NÃO foi consultado nesta rodada (sem ferramenta Cloudflare vinculada). A política de anexos e financeiro torna **impossível RELEASE do lote real pela lógica atual**: o job preserva `paymentsReview=1`, o método RELEASE recusa qualquer valor positivo; 17 localizadores exigem `documento_versao` VERIFICADO com localização R2/Drive realmente verificada por hash/tamanho e ator R5. O painel atual não dispõe de resolução financeira/documental e botão RELEASE. **NÃO iniciar BEGIN até existir caminho de conciliação/release testado e ensaio CPU/JWT.**

Workers Free tem 10 ms CPU/request na documentação oficial consultada em 20/11, e cada NEXT atualmente recalcula todo o plano do JSON. Assim, os 151 testes sintéticos locais e o gate de contexto passam, mas não comprovam CPU/latência de ~486 registros em produção.

## Ferramentas preparadas (sem escrita no banco nem rede de dados privados)

1. `tools/f11-live-snapshot-check.mjs <caminho-privado-rows.json>`: usa `inspectLegacyWorkbook`, `buildLegacyImportPlan` e `checkBatchPlan` para executar o **mesmo planejamento real F11B no Node local**; imprime apenas contagens, códigos de erro/aviso, hash dos bytes, quantidade de SQL e alertas de RELEASE. Não toca Cloudflare/D1; nenhum conteúdo de linha é impresso. **Precisa de execução Windows real com snapshot privado recém-exportado**.
2. `tools/f11-prod-readonly-check.ps1`: apenas `SELECT` via Wrangler para verificar presença das tabelas M016/M017 e a ocupação de empresas vinculadas ao e-mail da operadora em D1 PROD. Não aplica migration, não habilita flags, não faz deploy. **Precisa de execução Windows autenticada**, ainda não rodou.

## Sequência operacional autorizável após a prévia

1. Executar auditoria Node local do snapshot privado (não compartilhar arquivo em issue/PR).
2. Executar preflight D1 somente leitura para escolher empresa realmente vazia; nunca sobrescrever cadastros existentes nem misturar tenants.
3. Implementar e homologar F11C: CPU real do Worker/Access HTTP assinado, workflow de conciliação de 1 pagamento incompleto e 17 anexos com transferência real de bytes, SHA/tamanho, documentação de ator e ação RELEASE independente.
4. Backup verificado/restauração, preparar M016/M017 e flags em janela de publicação; conferir snapshot ainda atual e fingerprint Worker.
5. Só então BEGIN/NEXT/FINISH/RELEASE da empresa aprovada, sem reenviar 316 notificações históricas nem apagar Google Sheets de origem.

**Estado da produção:** sem deploy, D1 remoto alterado, migração real, ativação de flags, envio de e-mails ou merge nesta rodada. A PR #69 original permanece em draft.
