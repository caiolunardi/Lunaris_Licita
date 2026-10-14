# Comprovantes de boletos — contrato da versão 0.5.2

**Complemento atual 0.5.3:** o campo de comprovante aceita arrastar/soltar, além do botão. Mesma validação/upload/pasta/link; sem nova migração. [Três arquivos para atualizar e testes](ARRASTAR_COMPROVANTE_0_5_3.md).

Pedido de Caio em 14/10/2026: outro anexo por boleto, identificado como comprovante daquele título, com link na planilha e arquivo junto ao boleto nas pastas existentes. Base: main b301df448c2a78a0e0d092a5b8e5ae3d0a4e0362 (0.5.1).

## Comportamento entregue

- Campo de arquivo PDF/imagem até 10 MB na confirmação do pagamento, opcional. Pagamento com comprovante é um pedido recuperável único.
- Anexar comprovante nos detalhes de qualquer boleto aberto/pago dos dois tipos; anexar sozinho não marca pagamento.
- Reaproveitar Boletos.ComprovantePagamentoURL, coluna L. Vínculo pelo BoletoID da linha, não por fornecedor/valor/data ou número de linha.
- Nome legível do comprovante contém favorecido, vencimento, BoletoID e ID de pedido; permanece diferente do arquivo original.
- Resolver a pasta real do arquivo do boleto no Drive e criar o comprovante nessa mesma pasta. Não criar nova hierarquia, mover o boleto ou mudar compartilhamento.
- Link original de comprovante existente preservado em pagamento sem novo anexo e ao desfazer pagamento. Substituição pelo botão explícito conserva arquivo anterior no Drive e antes/depois no histórico.
- Trava, versão/revisão, plano/diário/hash, upload conferido e retomada do mesmo pedido evitam duplicação e preservam intervenções externas.
- Arquivo original sem link Drive reconhecido, sem acesso, na lixeira ou pasta ambígua bloqueia anexo com orientação; nenhum destino alternativo é escolhido silenciosamente.

App 0.5.2 / esquema 3 / cálculo 1. Não exige nova coluna sobre a base atual; preparação cria ComprovantePagamentoURL quando uma instalação antiga ainda não tiver o campo. Atualização deve incluir os fontes completos e nova versão da implantação, preservando configuração do ambiente.

## Instalar sobre a 0.5.1

Substitua o conteúdo completo dos seis fontes atuais abaixo. Nenhum novo arquivo de produção: continuam 14 GS, 15 HTMLs e manifesto (30).

| Arquivo | Mudança |
| --- | --- |
| [Configuracao.gs](../appsscript/Configuracao.gs) | APP_VERSAO 0.5.2; ESQUEMA_VERSAO continua 3; preserve seus IDs/pastas |
| [Boletos.gs](../appsscript/Boletos.gs) | Pasta do documento original, upload, vínculo, pagamento e recuperação |
| [Operacoes.gs](../appsscript/Operacoes.gs) | Despacho/reenvio do comprovante isolado e no pagamento |
| [Index.html](../appsscript/Index.html) | Estilos e apresentação do anexo |
| [Script.html](../appsscript/Script.html) | Escolher/trocar/remover arquivo, confirmação, descarte e pedido único |
| [LunarisAjuda.html](../appsscript/LunarisAjuda.html) | Guia dos comprovantes e pagamento |

Não mude cabeçalhos, VersaoEsquema ou appsscript.json manualmente. O campo L já existia; link original do boleto continua em Arquivo (E). Não há mudança de escopos, autenticação, fórmula financeira ou cálculo.

Se a base ainda estiver no esquema 1/2, instale o conjunto atual e siga [a preparação do esquema 3](INSTALACAO_BOLETOS_0_5_0.md). Inclua Configuracao.gs, Inicializacao.gs e Esquema.gs da mesma versão; mistura de migrador antigo/configuração nova reproduz o bloqueio de versão relatado na conversa. Não alterar a versão da planilha para contornar esse diagnóstico. Sobre esquema 3 não há migração adicional.

Faça ensaio numa cópia com documentos/pastas de teste: copiar a planilha mantém links dos documentos originais, então troque também os arquivos/links de homologação antes de testar anexos. Mantenha um único projeto escritor. Salve e publique Nova versão na implantação existente; preserve execução/acesso configurados. Reabra /exec e confira App 0.5.2.

## Uso e organização

Nos detalhes, confira favorecido, valor e vencimento; Anexar comprovante → Escolher comprovante → Salvar comprovante. Ao pagar, data/valor efetivos continuam obrigatórios e o arquivo é opcional. Você pode usar um link existente em vez de enviar arquivo; selecionando um arquivo, o campo de link fica oculto para evitar duas origens no mesmo pedido.

Se já existe comprovante, a quitação mantém o link e a troca deve ser feita pelo botão Substituir comprovante. O arquivo anterior não é apagado; o histórico conserva antes/depois e autoria. Anexar em título aberto não o quita. Desfazer agora conserva o documento ao corrigir a marcação. Um pedido de versão anterior continua executando seu plano original, inclusive regras anteriores de baixa/correção.

O destino é a pasta pai real do arquivo do boleto. Arquivos originalmente na pasta de boletos permanecem lá; documentos reorganizados em subpastas recebem o comprovante junto deles. Não há criação de pastas nem transferência do boleto/documentos antigos.

Exemplo de nome: Comprovante Enel – vencimento 2026-10-20 [boleto UUID] [pedido UUID].pdf. BoletoID identifica a obrigação; pedido diferencia substituições e permite reaproveitar upload interrompido. Registro principal guarda o link atual em L; diário guarda identidade do arquivo/pasta/hash e histórico guarda alterações.

## Recuperação e integridade

ANEXAR_COMPROVANTE_BOLETO altera somente link/metadados. PAGAR_BOLETO com arquivo aguarda o upload antes da baixa. Plano contém MIME/tamanho/digest, nome final, arquivo original/pasta, identidade e antes/depois; bytes/base64 não são guardados em Sheets/localStorage.

Antes e após chamadas ao Drive, confere ID/revisão/fontes e relocaliza o boleto por BoletoID. Reordenação durante o envio não grava na linha de outro título. Alteração manual de valor/notas/link durante upload mantém pendência e não é sobrescrita. Arquivo recuperado é conferido por bytes/MIME/tamanho/ID; duplicação/troca/movimento fica para revisão. Pasta do boleto e do comprovante são conferidas novamente antes do vínculo.

Não há transação entre Sheets/Drive. Após falha pode existir arquivo criado: ele é preservado e a retomada procura o mesmo pedido; não apaga arquivo ou presume ausência de efeito. Reenvio aceita somente o original do plano. Comprovante conhecido removido/movido não provoca criação silenciosa de outro. Nunca compartilha arquivo publicamente.

O arquivo do boleto deve existir como documento do Drive acessível, com uma única pasta pai identificável. Sem acesso, arquivo/pasta na lixeira, URL externa/incompatível ou pasta ambígua bloqueiam o envio sem fallback. Suporta links file/d, open?id, uc?id e resourcekey. Shared Drives e permissões reais precisam de homologação; não existe integração bancária/OCR ou conferência automática do conteúdo do comprovante.

## Verificação executada

204 testes locais (181 anteriores + 19 novos do backend + 4 DOM) e verificação estática. Quatro roteiros Chromium: fluxo das sete áreas, calculadora, contas/observações e comprovantes. Serviços Google/Drive e dados são sintéticos; sem envio de documentos reais ou mudança na base/pastas operacionais.

Backend: dois tipos, aberto/pago, pasta original/reorganizada, títulos iguais, ID com linhas reordenadas durante upload, quitação conjunta, preservação/desfazer/substituição, hash/dono/idempotência, limite/autorização, URLs/chave/pais, falhas em upload/link/versão/histórico, intervenção externa, arquivo alterado/duplicado/movido e reenvio.

DOM: campo/link separado, tipo/tamanho/vazio, arquivo versus link, rascunho de data/valor e confirmação de descarte. Navegador: selecionar/guardar documento, abrir links certos, pasta/ID, anexo isolado/pagamento, substituição, ajuda/descarte, resposta perdida e reenvio. Layout em 360, 390, 480, 768 e 1280 px/temas claro/escuro, sem overflow horizontal e ações visíveis. Capturas celular/desktop inspecionadas.

Chromium 148.0.7778.0 via @sparticuz/chromium 148.0.0, Playwright 1.62.1; ferramentas de desenvolvimento sem novas dependências de produção. Executável indicado por LUNARIS_CHROMIUM_EXECUTABLE.

Referência primária: [File.getParents/getId/isTrashed](https://developers.google.com/apps-script/reference/drive/file), [DriveApp.getFileById/AndResourceKey](https://developers.google.com/apps-script/reference/drive/drive-app) e [Folder.createFile/getFilesByName](https://developers.google.com/apps-script/reference/drive/folder). Teste local não comprova autorização, quotas ou execução no Google.

