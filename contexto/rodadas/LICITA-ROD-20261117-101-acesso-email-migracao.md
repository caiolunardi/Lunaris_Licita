> **ATENÇÃO — decisão atual prevalece sobre os parágrafos históricos abaixo:** somente Cloudflare Access Google; sem convites/cadastro próprio/migration 0015. O mecanismo antigo de convites foi REMOVIDO do head atual da PR #51. Para o fluxo vigente consulte o aditivo 101-B e o runbook reescrito.

# Rodada LICITA-ROD-20261117-101 — retomar operação real

- **ID:** LICITA-ROD-20261117-101
- **Estado:** EM IMPLEMENTACAO, NAO HOMOLOGADO
- **PR:** #51 draft, stacked sobre PR #50
- **Branch:** feat/operacao-esposa-migracao-email-20261117
- **Data:** 17/11/2026

Decisão do gestor: prioridade acesso próprio de operadora pela conta Google, migração integral de planilha viva para empresa correspondente e avisos por email reais/configuráveis no menu Configurações. **Gabi/Gemini congelada**. Não exigir PowerShell repetitivo, não ativar produção enquanto faltam gates.

Candidato implementado: migration 0015 para convite por empresa, Worker JWT + token de uso único/7 dias, telas Equipe/Identidade; F9 gate PROD separado, Cloudflare Email Service e cron de 5 min com D1 outbox RESERVADO/INCERTO/ENVIADO sem retries, painel de avisos em Configurações; launcher e rota Worker da Gabi removidos; scanner de 21 abas/350 campos com quarentena/hashes; saúde F1 adaptada para migrations aditivas.

Inventário fonte real em leitura: 466 linhas (39 boletos; 296 envios históricos), 17 referências de anexos. Planilha ativa e não congelada. Não escrever snapshots/dados privados no Git. Ver docs/migration/F11_INVENTARIO_FONTE_VIVA_20261117.md.

**Não feito:** migração real no D1, importador transacional, Access para operadora, ligação Cloudflare Email Service, cron real, aplicação de 0015, deploy, testes completos ou um email enviado. PR #51 continua draft, sem alterações remotas em PROD. F8 Drive PR #50 segue pendente de integração.

## Snapshot exportado e validado independentemente — 17/11/2026

Export **somente leitura** da planilha nativa Google `Boletos` em XLSX para área privada de trabalho, seguida de validação local por `artifact_tool`, JSON canônico e arquivo ZIP privado entregue ao operador. **Nunca adicionar XLSX/JSON/ZIP com dados reais ao GitHub.**

- Acesso Google Drive da origem confirmado: `lunaris.licitacoes@gmail.com` possui permissão `writer`; o proprietário da planilha é outra conta operacional. Não é necessário transferir propriedade para iniciar a migração.
- Snapshot: **21 abas, 350 campos, 466 linhas com conteúdo e 17 referências a anexos**; verificação de campos de ID estável em todas as abas: **0 IDs ausentes e 0 duplicados**. Atenção: isso não substitui conferência monetária/FK ou prova de que 17 anexos são distintos/acessíveis.
- SHA-256 export XLSX: `c1647ff5f2208742a93d9a7a82392cba321a45143963d1734e94c953b8db4714`.
- SHA-256 do manifesto das linhas canônicas: `e37fb44e7ec6087cd28079321dea6ce0be94a1de21d627aee76d69ab3055fb5e`.
- ZIP privado verificado (conteúdo `fonte/Boletos.xlsx`, `snapshot/rows.json`, `snapshot/manifest.json`, aviso de privacidade), 258.732 bytes, SHA-256 `955965325ed794c2b69894e50a273db9a119b16b35881958054714c5e3a50a39`; entregue ao usuário como anexo nesta conversa, **não versionado**.
- Metadados do manifesto: `targetCompanyId=null`, `migrationExecuted=false`, `writeToD1Authorized=false`. Nenhuma escrita em Cloudflare, nenhum usuário criado e nenhum e-mail enviado.
- O Google Sheets continua editável; export é um ponto no tempo. Exigir verificação de alterações/delta antes do corte definitivo do Apps Script.

**Próximo bloqueio operacional:** ferramenta atual não administra Cloudflare Zero Trust/D1. Para ativar a conta `lunaris.licitacoes@gmail.com`, incluir essa identidade na política `Allow` restrita da aplicação de produção Cloudflare Access e completar aceite autenticado do convite F11 quando o backend estiver testado e publicado. Também confirmar o `empresa_id` correto. Não criar um `usuarios` manual com `access_subject` fictício.

## Atualização 101-B — identidade simplificada (17/11/2026)

**Decisão atual do gestor:** o produto, nesta fase, é de uso da esposa e terá **somente autenticação Google por Cloudflare Access**, sem sistema de cadastro por e-mail/senha, convites, recuperação de senha ou planos SaaS. Comercialização multiusuário somente em futuro projeto distinto.

- PR #51: excluídos `migrations/0015_f11_convites_empresa.sql`, `f11-invitations.mjs` e testes antigos; removidas telas de criação/aceite de convites e roteamento de convites. As tabelas básicas `usuarios` e `usuarios_empresas` permanecem **internas** para autorização por empresa, integridade referencial e trilha de auditoria; **não constituem uma segunda conta de login**.
- Novo `web/ui/worker/f11-single-operator.mjs` prepara vínculo interno automático na **primeira consulta GET /api/v1/me**, depois de JWT Cloudflare Access RS256 válido, desde que todos os gates produtivos estejam configurados. Registra auditoria. Não aceita identidade fornecida pela UI, nem concede papel por e-mail recebido sem JWT.
- Gate explícito **desligado por padrão**: `LICITA_SINGLE_OPERATOR_ACCESS_ENABLED=single_google_operator_only`, `LICITA_SINGLE_OPERATOR_EMAIL=lunaris.licitacoes@gmail.com` e `LICITA_SINGLE_OPERATOR_COMPANY_ID` com o identificador real da empresa de destino. Aplicar apenas na conta Cloudflare/Worker PROD corretos, após confirmar empresa, política Access restrita e regressões. Apenas o e-mail exato já validado pelo Access pode receber vínculo ADMIN nessa empresa.
- Se houver identidade com mesmo e-mail e subject diferente, empresa inexistente, associação revogada ou conta inativa, negar sem ativar outra identidade nem reverter revogação. Cadastro existente não sofre elevação de privilégio automática.
- **Sem migração remota ainda:** dados exportados localmente em pacote privado, não enviados ao GitHub; importador D1 real e provas continuam pendentes. Google Drive OAuth F8 0014 e provedor de emails ainda não estão ativados; Gabi continua congelada.
- A primeira ativação ainda exige ação humana no Cloudflare: permitir `lunaris.licitacoes@gmail.com` na política Access da aplicação produtiva e informar/configurar a empresa correta. **Não usar política Everyone**, não compartilhar tokens, não inserir subject inventado.
