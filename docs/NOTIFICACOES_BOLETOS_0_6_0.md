# Notificações de boletos — 0.6.0

**Contrato histórico 0.6.0. A regra atual foi atualizada em [0.6.1](NOTIFICACOES_BOLETOS_0_6_1.md): próximos boletos por quantidade, sem limite de data, prévia com número não salvo e mensagem curta sem pendências.** Este documento conserva a instalação inicial do agendamento; sobre 0.6.0, atualize os cinco fontes do guia novo.

## Pedido e resultado

Pedido de Caio em 15/10/2026: repetir um resumo completo de boletos três vezes por dia, com dias da semana, quantidade, horário de cada envio e destinatários configuráveis. Cada mensagem reúne **Vencidos**, **Vencem hoje** e **Próximos cinco dias**. Não são três mensagens separadas por situação.

Base do código: main `349a1c0c7592cb62b2b6ad357aa0e0e878dff7ff` (0.5.3). Os 90 arquivos existentes foram conferidos por SHA de blob antes de editar. App 0.6.0; esquema financeiro 3 e cálculo 1 preservados. Entrega: 33 fontes de produção — 15 GS, 17 HTML e manifesto — sem dependência externa de produção.

## Como usar

1. Abra **Notificações** no menu, em sidebar ou abas.
2. Selecione os dias da semana em que haverá envio, inclusive finais de semana se desejar.
3. Escolha de 1 a 24 envios por dia e preencha um horário diferente para cada um.
4. Informe os e-mails; uma pessoa por linha ou separados por vírgula/ponto e vírgula. Repetições e diferenças entre maiúsculas/minúsculas são normalizadas.
5. Confira a **prévia**. Ela usa os boletos atuais e não salva o formulário nem envia e-mail.
6. Marque **Ativar lembretes por e-mail** e salve. A conta que ativa será a remetente.
7. Para pausar, desmarque Ativar e salve. Para trocar o remetente, a conta atual deve primeiro pausar; depois a outra conta pode ativar.

Padrão inicial: todos os sete dias selecionados, três horários (08:00, 13:00, 18:00), sem destinatários e pausado. Horários são sugestões editáveis. A quantidade decorre da lista e não é persistida separadamente.

O modal conserva dias, destinatários e horários ao mudar quantidade ou abrir ajuda. Fechar com rascunho exige descartar ou continuar editando. Escape e clique fora não descartam o formulário. Falha de resposta preserva o rascunho e orienta conferir o estado salvo ao reabrir; uma revisão antiga não sobrescreve configuração nova.

## Contrato do e-mail

- Um e-mail **individual por destinatário e horário**, com as três seções e total por seção/geral. Destinatários não são expostos uns aos outros.
- Fornecedores e contas diversas entram juntos, sem depender da busca ou dos filtros da tela.
- Vencidos: vencimento anterior à data de referência; inclui todos os abertos, mesmo antigos.
- Vencem hoje: vencimento igual à referência.
- Próximos cinco dias: D+1 até D+5 inclusive, por dias corridos. D+6 não entra. Fins de semana não alteram o vencimento cadastrado.
- Identificação do beneficiário, categoria/Fornecedor, descrição, valor nominal, vencimento, atraso e link do boleto. Nenhum arquivo é anexado ou compartilhamento do Drive alterado.
- Obrigações de IDs distintos permanecem distintas mesmo com os mesmos dados. Ordenação por vencimento, nome e ID.
- Dados relidos a cada horário. Pagos e cancelados saem; comprovante sozinho não registra pagamento.
- **O mesmo conteúdo pode ser reenviado nos três horários**, como pedido. Um hash igual não suprime outro horário. Mesmo sem pendências, as três seções são enviadas vazias com total zero.
- O texto é escapado antes do HTML. Links inválidos são omitidos sem esconder obrigação. Resumo acima de 180.000 bytes de HTML ou texto é bloqueado e registrado, sem corte silencioso.

## Agendamento e identidade

Um único acionador de tempo chama `processarNotificacoesBoletos_` a cada cinco minutos; não se cria um acionador por dia/horário/destinatário. A rotina só envia nos dias e horários configurados, seguindo `America/Sao_Paulo`, com app, navegador e computador fechados.

O envio acontece na primeira execução disponível **a partir do horário**, dentro de uma janela de 30 minutos. Não há promessa de pontualidade de cronômetro. Passada a janela, não recupera um horário antigo nem envia todas as mensagens perdidas juntas. Alterar a configuração vale para os próximos horários, sem disparar imediatamente ou recuperar horário anterior à alteração. Salvar configuração idêntica conserva o início de vigência.

Todas as entradas do webapp continuam chamando `autorizar_`. O handler de tempo é privado para RPC e usa a conta efetiva da execução, conferindo remetente, triggerUid, projeto e planilha persistidos. Isso permite execução de fundo sem enfraquecer a autenticação do app. Uma cópia da base/projeto não começa a enviar com os vínculos antigos.

O salvamento instala/reutiliza um único relógio da conta atual. Remove somente acionadores desse módulo pertencentes à própria conta. Outra conta pode consultar, mas não alterar programação ativa de remetente diferente. A tela informa quando um relógio da própria conta está ausente e permite reparar salvando novamente.

## Persistência e preservação

### Configuracoes

Chave `NotificacoesBoletos`; coluna Valor contém um documento JSON único:

| Campo JSON | Contrato |
| --- | --- |
| versao | 1, contrato próprio do módulo |
| ativo | Booleano; padrão false |
| diasSemana | Inteiros únicos de 0 (domingo) a 6 (sábado) |
| horarios | Lista ordenada de 1 a 24 horários HH:mm distintos |
| destinatarios | Lista normalizada, até 50 endereços; pelo menos um ao ativar |
| remetente | Conta Google que instala o agendamento, definida no servidor |
| gatilhoID | Identificador do único acionador autorizado |
| projetoID | ScriptApp.getScriptId da ativação |
| planilhaID | Base vinculada à ativação |
| vigenteDesde | Instante ISO da última alteração efetiva, para não recuperar horários anteriores |
| atualizadoEm | Instante ISO de salvamento |
| atualizadoPor | Ator autenticado do salvamento |

O hash do JSON bruto é a revisão otimista. Uma alteração na célula não pode ser sobrescrita por formulário antigo. O servidor aceita só preferências públicas do cliente e deriva os campos de identidade. A gravação do JSON ocorre numa célula; os demais metadados da linha não compõem uma transação com ScriptApp/MailApp. Ausência cria padrão; JSON inválido não é apagado automaticamente.

### NotificacoesEnvios

Aba técnica independente, com 12 campos:

| Campo | Conteúdo |
| --- | --- |
| EnvioID | Data + horário + SHA-256 do e-mail normalizado |
| DataReferencia | Data civil YYYY-MM-DD em Brasília |
| Horario | Horário programado HH:mm |
| Destinatario | Um endereço explicitamente cadastrado |
| Estado | RESERVADO, ENVIADO, INCERTO, SEM_COTA ou BLOQUEADO_DADOS |
| CriadoEm | Instante da primeira tentativa |
| EnviadoEm | Instante da confirmação do MailApp |
| QuantidadeBoletos | Número de títulos dos três grupos |
| TotalCentavos | Soma nominal em centavos inteiros |
| HashResumo | SHA-256 do texto enviado, para auditoria; não impede repetição em outro horário |
| Remetente | Conta efetiva da execução |
| Erro | Motivo limitado a 1.000 caracteres |

A aba não integra `ESQUEMA` nem `Operacoes`: são **19 tabelas centrais/324 campos + 1 diário auxiliar/12 campos**, 20 abas na base padrão. Assim, o acréscimo de mensagens não invalida hashes de pedidos financeiros pendentes nem muda o significado do esquema 3. A preparação inicial e a abertura de Notificações criam somente a estrutura auxiliar ausente, sem instalar relógio. Aba homônima incompatível não é sobrescrita. Outras abas do usuário são preservadas.

### Escrita real nesta entrega

Na base configurada, a leitura confirmou esquema 3, inicialização CONCLUIDA e Boletos A:W já presentes. Foram escritos somente:

- `Configuracoes!A20:E20`: chave/JSON/tipo/descrição/instante, com configuração pausada, sem destinatários ou remetente.
- Nova aba `NotificacoesEnvios`, sheetId `1961020501`, depois de CotacoesPrecos, com cabeçalhos A1:L1, primeira linha congelada e formatos técnicos.

Cabeçalhos/configuração/formatos foram conferidos por leitura de volta e metadados. Boletos, Fornecedores, Operacoes, Historico, arquivos do Drive e versão do esquema não foram alterados. A validação visual da planilha usa os formatos/metadados da API; não foi realizada inspeção nativa no navegador da planilha.

## Falhas, repetições e cotas

O diário reserva cada data/horário/destinatário **antes** de chamar MailApp. Acionamentos repetidos e concorrentes no mesmo projeto não repetem uma reserva. Outro horário é uma nova entrega intencional, mesmo com o mesmo resumo.

MailApp e Sheets não oferecem uma transação conjunta nem confirmação de leitura/entrega na caixa de entrada. Falha após reservar ou na resposta de envio pode deixar RESERVADO/INCERTO. Não se reenvia automaticamente aquele horário, pois a mensagem pode ter sido enviada. A programação do próximo horário continua. ENVIADO significa aceito pelo serviço, não confirmação de leitura ou recebimento na caixa principal. Confira o histórico e spam em caso de dúvida.

SEM_COTA e BLOQUEADO_DADOS podem ser tentados novamente enquanto a janela de 30 minutos estiver aberta. Se um destinatário já recebeu e outro ficou sem cota, só o segundo continua pendente. A cota é por conta remetente; outros scripts da mesma conta também a consomem. O formulário mostra a estimativa de entregas/dia (horários × destinatários). Não há serviço externo pago obrigatório.

Pagamento/cadastro/fluxo com operação pendente bloqueia o resumo até a recuperação. Identificação duplicada/ausente, classificação incoerente, situação desconhecida, vencimento inválido ou valor nominal inválido em boleto aberto também bloqueiam em vez de fabricar totais. O motivo aparece no histórico. A rotina não paga, cancela, corrige ou anexa nada automaticamente.

O histórico não é apagado automaticamente; a interface mostra os últimos 20 registros. O volume é adequado ao uso familiar; arquivamento e alerta externo de monitoramento ficam para evolução posterior.

## Instalação sobre 0.5.3

**Três arquivos novos:**

- `appsscript/Notificacoes.gs` → arquivo de script **Notificacoes**.
- `appsscript/InterfaceNotificacoes.html` → HTML **InterfaceNotificacoes**.
- `appsscript/NotificacoesUI.html` → HTML **NotificacoesUI**.

**Cinco arquivos atualizados:** Configuracao.gs, Inicializacao.gs, Index.html, LunarisAjuda.html e appsscript.json. Copie o conteúdo completo de cada um. Não crie duplicatas das funções existentes. Para versão anterior, use o conjunto completo de `appsscript/` e o guia de preparação do projeto.

1. No editor Apps Script, adicione os três novos arquivos e substitua os cinco atualizados. No manifesto, conserve as opções de acesso/execução já ajustadas à implantação atual; esta entrega não amplia acesso automaticamente.
2. Para ver o manifesto, use **Configurações do projeto → Mostrar o arquivo de manifesto appsscript.json no editor**. Não se cria um JSON pelo botão de novo arquivo.
3. As novas permissões são `script.send_mail` (MailApp) e `script.scriptapp` (acionadores); os escopos anteriores permanecem.
4. Execute `obterConfiguracaoNotificacoes` uma vez no editor pela conta que será remetente e aceite as permissões solicitadas. Isso só prepara/consulta, sem enviar ou ativar.
5. Atualize a implantação existente em **Implantar → Gerenciar implantações → Editar → Nova versão**.
6. Abra o webapp e a opção Notificações. Cadastre os destinatários reais e configure os dias/horários. Ative e salve.
7. Feche o app. No próximo horário, confira a mensagem e o histórico. Não crie manualmente outro acionador: o botão Salvar já cuida disso.

Para homologar em cópia, altere PLANILHA_ID em Configuracao.gs para a cópia, use só destinatários de teste e ative conscientemente o agendamento da cópia. Copiar a planilha não copia documentos/pastas nem as autorizações/acionadores. Não renomeie esquema 3 manualmente.

**Limite da entrega:** publicar no GitHub e preparar a planilha não atualiza o código/implantação no Apps Script. Nesta rodada, nenhum acionador foi instalado na conta Google e nenhum e-mail real foi enviado; faltam instalação, consentimento e destinatários cadastrados no app.

## Validação

- 221 testes Node aprovados, incluindo 14 cenários novos de notificações.
- Verificação estática: sintaxe, comentários de funções, includes, IDs, motor de preços, manifesto e links.
- Testes novos: frequência/dias/janela/fuso/meia-noite, três horários × dois destinatários, mesmos boletos repetidos, quitação entre horários, D+5/D+6, dois tipos, prévia sem envio, cota parcial, resultado incerto antes/depois da confirmação, revisão concorrente, identidade/projeto/base, preservação financeira e conflito estrutural.
- Chromium: frequência, dias, horários, destinatários, prévia, ajuda/rascunho, ativar/pausar, seis mensagens com três grupos, histórico, sidebar/abas e larguras 390/768/1280 nos temas claro/escuro aprovados. Cabeçalho e Salvar/Fechar permanecem visíveis enquanto o conteúdo rola; repetição de change/blur conserva o horário recém-preenchido.
- Roteiro Chromium das sete áreas aprovado nesta revisão: fluxo operacional/financeiro, crédito parcial, retenção, estorno, encerramento, boletos, resposta incerta, navegação, ajuda, rascunho/anexo, teclado e mobile.
- Capturas do novo modal em celular/desktop claro/escuro foram inspecionadas. O roteiro reproduz essas capturas quando LUNARIS_SCREENSHOTS_DIR é informado; evidências são sintéticas, sem dados reais.

Serviços simulados comprovam contratos e recuperação; não comprovam pontualidade/cotas/entrega de mensagens no ambiente Google.

## Referências oficiais

- [Acionadores instaláveis e conta executora](https://developers.google.com/apps-script/guides/triggers/installable?hl=pt-br).
- [ClockTriggerBuilder: everyMinutes](https://developers.google.com/apps-script/reference/script/clock-trigger-builder).
- [MailApp e autorização para enviar](https://developers.google.com/apps-script/reference/mail/mail-app?hl=pt-br).
- [Cotas por conta e serviço](https://developers.google.com/apps-script/guides/services/quotas?hl=pt-br).
