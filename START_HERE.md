# Entrada para retomar o projeto

**Projeto:** Lunaris Apps Script — licitações, pós-venda e contas.  
**Versão atual:** app 0.6.1; esquema central 3; cálculo 1.  
**Base remota de partida:** main dc2eff3d92f73e95281fad7e71806dbec8497ffd, 96 arquivos conferidos por SHA antes de editar.

## Ler primeiro

1. [CONTEXTO_ATUAL.md](docs/CONTEXTO_ATUAL.md): estado, autorizações e limites reais.
2. [Próximos boletos 0.6.1](docs/NOTIFICACOES_BOLETOS_0_6_1.md): regra atual, quantidade, prévia, compatibilidade, testes e cinco fontes para atualizar. [Notificações 0.6.0](docs/NOTIFICACOES_BOLETOS_0_6_0.md) conserva a instalação inicial/acionador.
3. [MANUAL_OPERACAO.md](docs/MANUAL_OPERACAO.md) e [AUDITORIA_CODIGO.md](docs/AUDITORIA_CODIGO.md): operação e mapa comentado.
4. [MODELO_DE_DADOS.md](docs/MODELO_DE_DADOS.md) e [INICIALIZACAO_E_MIGRACAO.md](docs/INICIALIZACAO_E_MIGRACAO.md): 19 tabelas centrais/324 campos + diário técnico/12 campos, sem mudança de esquema financeiro.
5. [DECISOES_E_PENDENCIAS.md](docs/DECISOES_E_PENDENCIAS.md) e [PLANO_DE_IMPLEMENTACAO.md](docs/PLANO_DE_IMPLEMENTACAO.md): escolhas e continuidade.
6. Histórico: [arrastar comprovante 0.5.3](docs/ARRASTAR_COMPROVANTE_0_5_3.md), [comprovantes 0.5.2](docs/COMPROVANTES_BOLETOS_0_5_2.md), [observações 0.5.1](docs/OBSERVACOES_BOLETOS_0_5_1.md), [contas diversas](docs/BOLETOS_DIVERSOS.md), [calculadora](docs/CALCULADORA_DE_PRECOS.md) e [ajuda](docs/CENTRAL_DE_AJUDA.md).

## Entrega atual

- Configurações de Notificações em modal acessível, nos dois modos de navegação; dias, 1–24 envios, horários distintos, múltiplos destinatários, ativar/pausar, prévia sem enviar e histórico.
- Uma mensagem por destinatário/horário com todos os vencidos/hoje e os próximos N futuros, sem limite de data; quantidade ajustável 1–50, padrão cinco. Futuro mostra “vence em X dias”, recorte/total explícitos. Prévia usa o número ainda não salvo. Sem abertos, mensagem curta sem tabelas zeradas. Repetição, baixa e cancelamento preservados.
- Um relógio a cada cinco minutos, conta efetiva/trigger/projeto/base conferidos e diário por data/horário/destinatário. Janela de 30 minutos; não há pontualidade ou entrega garantida.
- Fonte técnica independente dos hashes/revisões do financeiro. 33 fontes (15 GS, 17 HTML, manifesto), sem dependências externas de produção.
- Preservados: sete áreas, boletos fornecedor/diversos, observações, upload de comprovante na pasta do boleto, arrastar/soltar, pagamentos/estornos, diário/recuperação, calculadora, ajuda e temas.
- 227 testes/estática e Chromium de notificações aprovados nesta revisão; capturas claro/escuro, celular/desktop e e-mail inspecionadas. Percurso das sete áreas aprovado na 0.6.0.

## Estado real e próximo passo

A base real foi lida em 16/10/2026 com esquema 3, agendamento ativo todos os dias, horários 11:00/15:00/18:00 e quatro destinatários. O usuário confirmou o recebimento do envio das 11h para si mesmo após atraso; o registro ENVIADO não comprova chegada à caixa de entrada.

Nesta entrega, somente quantidadeProximos=5 é acrescentado à célula JSON existente em Configuracoes!B20, com comparação do texto completo e leitura de volta. Nenhuma chave anterior ou vínculo/estado do agendamento é alterado. Mantidos 20 abas e 33 fontes; sem nova permissão ou migração de esquema.

A 0.6.1 não foi instalada/publicada no projeto Google pelo agente. Próximo passo: substituir os cinco fontes listados no guia, salvar o projeto e publicar nova versão da implantação. O acionador existente usa o código salvo do projeto; atualizar interface e backend juntos. Não recriar relógio nem conceder acesso amplo ao Gmail para resolver atraso de entrega. Não apagar diário para forçar reenvio do horário já processado.

Caio autorizou notificações configuráveis e a mudança para próximos boletos por quantidade, com atualização da base, testes e documentação/publicação no GitHub. Não pedir nova aprovação para concluir código, testes e documentação. Não inferir destinatários. Cópia da planilha não copia documentos/acionadores. A homologação Google permanece distinta dos testes sintéticos.
