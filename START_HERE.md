# Entrada para retomar o projeto

**Projeto:** Lunaris Apps Script — licitações, pós-venda e contas.  
**Versão atual:** app 0.6.0; esquema central 3; cálculo 1.  
**Base remota de partida:** main 349a1c0c7592cb62b2b6ad357aa0e0e878dff7ff, 90 arquivos conferidos por SHA antes de editar.

## Ler primeiro

1. [CONTEXTO_ATUAL.md](docs/CONTEXTO_ATUAL.md): estado, autorizações e limites reais.
2. [Notificações 0.6.0](docs/NOTIFICACOES_BOLETOS_0_6_0.md): contrato, oito fontes para instalar, permissões, configuração/diário e testes.
3. [MANUAL_OPERACAO.md](docs/MANUAL_OPERACAO.md) e [AUDITORIA_CODIGO.md](docs/AUDITORIA_CODIGO.md): operação e mapa comentado.
4. [MODELO_DE_DADOS.md](docs/MODELO_DE_DADOS.md) e [INICIALIZACAO_E_MIGRACAO.md](docs/INICIALIZACAO_E_MIGRACAO.md): 19 tabelas centrais/324 campos + diário técnico/12 campos, sem mudança de esquema financeiro.
5. [DECISOES_E_PENDENCIAS.md](docs/DECISOES_E_PENDENCIAS.md) e [PLANO_DE_IMPLEMENTACAO.md](docs/PLANO_DE_IMPLEMENTACAO.md): escolhas e continuidade.
6. Histórico: [arrastar comprovante 0.5.3](docs/ARRASTAR_COMPROVANTE_0_5_3.md), [comprovantes 0.5.2](docs/COMPROVANTES_BOLETOS_0_5_2.md), [observações 0.5.1](docs/OBSERVACOES_BOLETOS_0_5_1.md), [contas diversas](docs/BOLETOS_DIVERSOS.md), [calculadora](docs/CALCULADORA_DE_PRECOS.md) e [ajuda](docs/CENTRAL_DE_AJUDA.md).

## Entrega atual

- Configurações de Notificações em modal acessível, nos dois modos de navegação; dias, 1–24 envios, horários distintos, múltiplos destinatários, ativar/pausar, prévia sem enviar e histórico.
- Uma mensagem por destinatário/horário com vencidos, hoje e D+1..D+5; repete mesmo sem mudança, com dados relidos. Pago/cancelado sai; comprovante sozinho não quita.
- Um relógio a cada cinco minutos, conta efetiva/trigger/projeto/base conferidos e diário por data/horário/destinatário. Janela de 30 minutos; não há pontualidade ou entrega garantida.
- Fonte técnica independente dos hashes/revisões do financeiro. 33 fontes (15 GS, 17 HTML, manifesto), sem dependências externas de produção.
- Preservados: sete áreas, boletos fornecedor/diversos, observações, upload de comprovante na pasta do boleto, arrastar/soltar, pagamentos/estornos, diário/recuperação, calculadora, ajuda e temas.
- 221 testes/estática e roteiros Chromium de notificações/sete áreas aprovados; capturas claro/escuro e celular/desktop inspecionadas.

## Estado real e próximo passo

A base real foi lida em 15/10/2026: esquema 3 CONCLUIDA, Boletos A:W. Foi acrescentada somente a chave NotificacoesBoletos em Configuracoes!A20:E20 e a aba NotificacoesEnvios (sheetId 1961020501), com cabeçalhos/formatos conferidos por leitura de volta. Configuração pausada, todos os dias, horários sugeridos 08:00/13:00/18:00 e nenhum destinatário/remetente.

Código Google/implantação não foram atualizados nesta rodada; nenhum relógio ou e-mail real foi criado/enviado. Próximo passo: instalar os oito fontes, conceder novas permissões pela conta remetente, publicar nova versão e preencher/ativar os lembretes. O guia explica como expor appsscript.json sem criar arquivo JSON novo. Preservar opções de acesso da implantação que já funciona; não mudar para execução como proprietário para resolver autorização.

Caio autorizou implementar notificações configuráveis, atualizar a planilha e documentar/publicar no GitHub. Não pedir nova aprovação para concluir código, testes e documentação. Não inferir destinatários. Cópia da planilha não copia documentos/acionadores. A homologação Google permanece distinta dos testes sintéticos.
