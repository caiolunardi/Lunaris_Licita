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

## Revisão de 13/12/2026 para a loja

A loja recebeu o pacote 0.6.0 e o gestor mostrou o estado “Revisão pendente”. O SHA-256 do ZIP Loja reconstruído localmente é `c391545d8822d7b8b3600188a4c27e2855fabec92b290df532973efa6be6c1a8`, igual ao arquivo preparado para submissão. O código desta rodada roda no site e no ativador. Não há mudança de manifesto. O aplicativo só aceita o ID do item da loja, inclusive se houver uma configuração inesperada com outros IDs.

A prévia usa a identidade do edital aberto, sem lista fixa de pregões. Os dados da ficha e o catálogo de anexos ficam vinculados à confirmação. Mudanças nos campos conferidos ou na relação de arquivos exigem nova prévia. O catálogo é conferido novamente antes de cada download. A prévia não baixa os binários. Uma troca apenas de bytes, mantidos os metadados da fonte, só pode ser percebida pelo hash calculado no download e comparado a uma versão anterior, quando existente. Uma recuperação após resposta perdida utiliza a identidade reservada e os bytes da tentativa original.

Uma falha ao consultar arquivos aparece como indisponibilidade, separada da lista vazia. Para cadastrar uma ficha nova, o PNCP precisa confirmar os números de item e a contagem total. A ficha F4 admite até 500 itens e 100 documentos ativos. A prévia verifica o limite de itens e uma seleção em ficha existente considera só os novos vínculos para o limite de documentos. A seleção com anexos exige confirmação de identidade da conta Drive e permissão de criar arquivos na raiz F8 antes de cadastrar a ficha. A seleção vazia não usa o Drive.

### Publicação pelo operador

Usar checkout isolado do SHA conferido desta branch, com Git sem conversão de fim de linha, Node 24 e npm. Evitar lançadores antigos de instalação local. Em `tools/extension/pilot/release.mjs` o modo `preparar` seguido do SHA completo executa os testes do piloto, npm ci, build do site e conferência do manifesto. O modo `ativar` seguido do mesmo SHA já inclui toda a preparação e chama o ativador uma única vez. Requer a sessão Wrangler da Lunaris e LICITA_TESTERS no ambiente do processo com a lista JSON autorizada, na ordem original. Não gravar contas, tokens ou backups no Git. O processo não encaminha a lista de testadores ao npm ou ao Wrangler.

Antes de iniciar, fechar edições no site até concluir a comparação das exportações. O ativador confere a proteção do Access antes de alterar o banco. Restaura o backup em memória, testa a M023 e compara a exportação posterior com o resultado ensaiado, inclusive conteúdo e histórico. A hora de aplicação da M023 pode diferir entre as duas bases. Escritas concorrentes, inclusive de uma rotina agendada, podem impedir a publicação. A verificação posterior exige a versão ativa, os parâmetros do piloto, o redirecionamento para o Access e a página pública /privacidade/ com a seção da extensão. Uma interrupção nessa fase pode ocorrer com o novo Worker já ativo. Nunca repetir a publicação para testar a propagação.

### Validação local

Com Node 24 a regressão direcionada passou em 116/116 testes, dos quais 13 são do piloto. Para reproduzir na raiz em Bash, usar `node --test tools/extension/{h0,h1,h2,hml-next,pilot}/*.test.mjs web/tests/hml-prep3.test.mjs web/tests/r164*.test.mjs`. No ensaio simulado, as duas empresas abriram a mesma contratação com oito anexos, e as APIs de licitações e arquivos devolveram os oito registros verificados de cada empresa. O outro usuário não obteve acesso. Uma segunda contratação com 51 itens em duas páginas transferiu apenas o terceiro arquivo. O teste de Compras validou o encaminhamento e a recusa de correspondência divergente.

A simulação local da publicação usou SQLite, npm, Wrangler e rede simulados, com recusa de repetição. A compilação completa do site, o backup e a publicação reais dependem do operador. Permanecem pendentes a instalação pela loja e a confirmação nas duas contas com PNCP, Compras e Drive reais.
