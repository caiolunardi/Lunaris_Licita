# LICITA-ROD-20261118-107 — F8: callback OAuth Google com issuer

## Situação confirmada pelo operador
- D1 PROD exportado e validado localmente (SQLite integrity_check=ok; 51 tabelas). Migration 0014 aplicada em produção com sucesso, 8 comandos SQL; SELECT confirmou `f8_drive_conexoes` e `f8_drive_oauth_pending`.
- Variáveis Google OAuth, Picker e `LICITA_DRIVE_CONNECT_ENABLED=f8_drive_connect_v1` cadastradas no Worker PROD. Upload documental `LICITA_PROD_F8_DRIVE_ENABLED` continua desligado. F9 envio externo e F10 Gemini não ativados.
- Cliente OAuth recebeu redirect de produção e fluxo Google alcançou etapa de consentimento. Administrador do Lunaris Licita usa login Cloudflare Access; conta de licitações autoriza armazenamento Google Drive, independentemente.
- O Google redirecionou para `/api/v1/drive/oauth/callback` com `state`, `iss=https://accounts.google.com`, `code`. Handler rejeitou `iss` como chave desconhecida, respondendo HTTP 400 `drive_oauth_invalid`.

## PR #59 (candidato; testes e deploy não comprovados)
- Corrige `web/ui/worker/f8-drive-storage.mjs`: permite `iss` exclusivamente como valor único `https://accounts.google.com`, preserva bloqueio de chaves desconhecidas, state/code duplicados e inválidos. Handler reutiliza apenas parâmetros validados.
- Adiciona regressão em `web/tests/f8-drive-service.test.mjs` para callback legítimo e negativos de spoofing/duplicação.
- Não altera D1, secrets, bindings, políticas Access ou flags de upload.

## Continuidade operacional
1. Executar teste Node do PR #59 e `npm --prefix web/ui run check`; revisar resultados antes do merge.
2. Publicar Worker após merge por deploy controlado e conferir versão ativa.
3. Recomeçar OAuth em Configurações com administrador, escolhendo a conta Google depositária; NÃO reutilizar callback anterior nem expor seus códigos.
4. Verificar conexão e pasta no aplicativo antes de liberar uploads (flag F8 documentos separada).
5. Criar posteriormente cadastro/vínculo da operadora no D1; login do aplicativo não equivale a autorização do Drive.
6. Restringir/rotacionar chave Google Picker que apareceu em captura.

## Limites
O consentimento do Google não comprova conexão persistida. O retorno anterior foi rejeitado no Worker. Nenhum teste real de upload ou e-mail externo foi confirmado. Não declarar F8 homologada sem prova.
