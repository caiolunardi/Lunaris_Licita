# Extensão 0.9.0 — auditoria de ponta a ponta (22/12/2026)

Base `ba7d4c6` (PR 77, extensão 0.8.1, Worker `9647f949`). Branch `feat/extensao-090-auditoria`. Sem migration, sem permissão nova em relação à 0.8.x, sem deploy nesta rodada. O servidor continua atendendo a 0.6.0 (loja) e a 0.8.x (instalação manual): a extensão e o servidor podem ser atualizados em momentos diferentes, com o servidor primeiro.

## Achados e correções

| # | Achado | Evidência | Correção |
|---|---|---|---|
| 1 | Edital recém-publicado aparecia como "não encontrado" | A consulta oficial de detalhe respondeu 404 por cerca de 30 min (00394460000141/2027/19) e mais de 25 min (05971836000157/2026/5), com itens, anexos e busca já no ar | Em 404, o servidor confere a busca do portal e depois as publicações recentes do órgão. Só aceita o número de controle idêntico. Se uma fonte falhar, a resposta é "PNCP indisponível", nunca "não existe" |
| 2 | Compras.gov não achava edital novo | O dadosabertos só informa o vínculo depois | UASG → CNPJ do órgão → publicações recentes, com endereço da compra, UASG e número iguais |
| 3 | Só PDF era aceito | Em 184 anexos de 79 editais do dia, 19 eram ZIP, DOCX ou XLS | PDF, ZIP, RAR, 7z, Word, Excel, PowerPoint, ODT/ODS, RTF, JPG e PNG. O conteúdo decide o formato; o Licita guarda e devolve como anexo, sem abrir |
| 4 | Envio longo era cortado pelo Chrome aos 30 s | Reproduzido na 0.8.0 em Chromium real | O servidor responde na hora e mantém a conexão ativa. Em Chromium real, envios de 45, 100 e 110 s terminaram na primeira tentativa |
| 5 | Prévia vencia em 5 min com a fila andando | Teste | A fila refaz a prévia somente se os dados conferidos e os anexos escolhidos forem os mesmos |
| 6 | Resposta perdida no cadastro virava falha, com a ficha já criada | Teste | A fila confere de novo e encontra a ficha existente |
| 7 | Instabilidade do PNCP reprovava o arquivo na primeira tentativa | Teste | O arquivo vai para o fim da fila e tem até três tentativas |
| 8 | Um anexo retificado interrompia o lote | Teste | Só o anexo alterado é recusado |
| 9 | Cada envio repetia detalhe, itens e contagem no PNCP | Leitura de código | O envio confere só a lista de anexos |
| 10 | Licitação digitada à mão era duplicada | Teste | Se houver uma única ficha com o mesmo CNPJ, unidade, ano, número e modalidade, a prévia propõe vincular a ela. Os dados digitados não mudam |
| 11 | Mesmo número em modalidades diferentes do órgão causava erro genérico | Índice único `uq_licitacao_natural` | A chave interna passa a distinguir a modalidade; o número exibido não muda |
| 12 | Código de unidade fora do padrão era recusado | Teste | Aceito |
| 13 | Login pedido em cada janela | Leitura de código | Uma conexão por perfil do navegador |
| 14 | Endereço do PNCP com parâmetros escondia o botão | Teste | Reconhecido |
| 15 | Mensagens genéricas e nomes de arquivo ilegíveis | Leitura de código | Motivo por arquivo, link para abrir no PNCP, "Continuar importação" com o que faltou, nomes a partir do título |

## Limites que permanecem

- 8 MiB por arquivo. Em 92 anexos baixados de 59 editais, 5 passaram disso (8,3 a 25 MB). O teto está também em uma restrição do banco (`pncp_document_jobs.source_size`); aumentar exige migration.
- 20 arquivos por importação, 100 documentos e 500 itens por ficha.
- Conexão de até uma hora. Só as duas contas do piloto.
- Arquivo que o próprio órgão publicou corrompido é recusado, com link para o PNCP.

## Evidências

- `node --test tools/extension/{h0,h1,h2,hml-next,pilot}/*.test.mjs web/tests/hml-prep3.test.mjs web/tests/r164*.test.mjs web/tests/r160-pncp-core.test.mjs`
- `LICITA_PYTHON=python3 node --test web/integration/r164b2-document-import.test.mjs`
- Leitura ao vivo do PNCP com o código da branch: seis editais, cinco deles publicados até cinco minutos antes, com sete anexos lidos, entre eles um ZIP. O Drive e o banco reais não foram usados.

Nenhum teste local comprova a gravação no Drive real. A homologação depende das duas contas após a publicação.

## Publicação

1. Publicar o servidor pelo caminho protegido (`tools/deploy/prod-deploy.mjs`), com autorização do gestor. O perfil `atualizar-piloto` cobre a extensão desde a revisão de 22/12/2026 e exige as CIs `aud03-c1a` e `f0-ui` aprovadas na `main` no SHA exato ([regra](../operations/DEPLOY_PRODUCAO_PROTEGIDO.md)).
2. Testar com o ZIP Manual em uma conta e depois na outra.
3. Enviar o ZIP Loja. A 0.6.0 publicada não tinha `identity`, `storage`, `sidePanel`, `alarms` nem acesso a `licita.lunaris.dev.br`: a loja pede justificativa e o navegador pode pedir que a pessoa aceite a atualização.

Justificativas para a loja:

- `identity`: abrir o login do Licita e receber a autorização temporária.
- `storage`: guardar a fila, o progresso e a conexão da sessão.
- `sidePanel`: mostrar a prévia e o andamento ao lado do edital.
- `alarms`: retomar envios interrompidos.
- `licita.lunaris.dev.br`: único servidor que a extensão consulta.
