# Piloto da extensão no site do Licita

Em 13/12/2026 o gestor autorizou um piloto de gravação real com duas contas, após backup e ensaio da M023. A leitura inicial do D1 mostrou 22 migrações, um vínculo de escrita por pessoa, duas empresas, duas contas Drive e duas pastas. A autorização abrange os arquivos que cada pessoa selecionar e confirmar no site. Não abrange publicação pública, alteração de compartilhamentos nem migração de conteúdo entre empresas.

## Uso

1. Desative o complemento de HML anterior. Use um perfil de navegador para cada pessoa. Após a aprovação e publicação privada, instale o item pela Chrome Web Store. Não execute o ativador de produção no segundo computador.
2. Abra um edital do PNCP ou o acompanhamento no Compras. Clique em **Importar no Licita**. O Compras precisa confirmar a correspondência com o PNCP. A tela exige a sessão normal do Licita, com usuário ativo e vínculo de escrita. A extensão só encaminha o identificador e o ID do cliente, sem acesso ao Drive ou ao token da conta.
3. Confira conta, empresa, raiz do Drive e edital. Confirme em até cinco minutos. Uma licitação nova entra em análise com os itens oficiais. Uma ficha vinculada pelo PNCP é reaproveitada. Um vínculo ambíguo ou uma lista parcial de itens impede criar a ficha.
4. Selecione até 20 PDFs ativos de até 8 MiB cada. Uma seleção vazia permite criar só a ficha. A importação de cada documento tem confirmação própria. Se um arquivo falhar, a ficha e os arquivos já verificados permanecem. A subpasta da licitação usa a conexão F8 da empresa. O primeiro envio cria a subpasta e os seguintes usam o ID verificado. Não há uma nova raiz, reconexão ou permissão de compartilhamento.
5. Confira no site e no Drive. Para o caso UFAC, o edital 72/2026 tem sequencial PNCP 73. A lista pode diferir da captura de tela se o órgão atualizar os dados. Testar novamente com a segunda empresa deve gerar uma ficha distinta. Dados reais podem aparecer nas rotinas normais da empresa.

## Operação

A ativação depende da sessão Wrangler da Lunaris na máquina do operador. O pacote usa um checkout isolado do commit exato e um build com manifesto de proveniência. A configuração transitória preserva as variáveis do Worker e fixa dois hashes compostos de e-mail, usuário, empresa, conta Drive e raiz. Toda autorização exige a assinatura do Access, sessão ativa, papel e ACL. A troca de raiz requer uma nova revisão de destinos. A extensão não recebe o token da importação. O site usa um consentimento vinculado à sessão e à seleção, com troca interna, bilhete cifrado de operação e revogação ao fim. Se a aba fechar, valem os prazos de expiração.

O ativador guarda os arquivos SQL privados, o hash do backup inicial e o identificador do Worker anterior em uma pasta Licita-Backup-* de LOCALAPPDATA. Não copie a pasta para o repositório ou o chat. O ensaio restaura a exportação em SQLite, valida a estrutura e compara o conteúdo das 64 tabelas anteriores fora do histórico de migrações. A M023 adiciona nove tabelas. O processo confere o banco novamente antes da publicação. Um erro com possível alteração exige conferir a fase, o histórico do D1 e a versão ativa antes de decidir a retomada. Em caso de incidente desative LICITA_PILOT_ENABLED ou restaure a versão anterior do Worker conferindo os bindings. Preserve a M023, os envios e o diário para reconciliação. Não restaure o banco sobre novas gravações.

O ZIP Loja destina-se ao rascunho. O ativador deste ramo fixa LICITA_PILOT_CLIENTS no ID da loja `ogomjlkpncpcecpkpgmkobgaikkflgjp`. Ele recusa o ID de instalação local. O ZIP Brave contém a chave pública para um ID local estável. O ID não concede acesso. A distribuição privada e a revisão da loja são independentes da autorização no Licita.

## Evidências

Rodar na raiz com Node 24 e Python 3.

- `node --test tools/extension/pilot/*.test.mjs`
- `python tools/extension/pilot/build.py local-out`

Os testes de backend usam SQLite, JWT de teste e transportes simulados. Nenhum resultado local comprova a publicação, os PDFs reais ou a aceitação na loja. Os cenários anteriores de HML continuam separados.
