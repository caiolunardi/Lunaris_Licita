# F11C — preflight PROD somente-leitura, sem backups/DDL/INSERT/deploy.
# Executar em Windows PowerShell 5.1 com Wrangler ja autenticado.
# Envia apenas SELECTs ao D1 explicito 'lunaris-licita-prod'.
$ErrorActionPreference='Stop'
$repo='D:\Projetos\Lunaris_Licita'
if(-not(Test-Path $repo)){throw 'Repositorio local nao encontrado'}
Set-Location $repo
$database='lunaris-licita-prod'
$schemaQuery="SELECT name AS f11_table FROM sqlite_master WHERE type='table' AND name IN ('legado_linhas','legado_anexos_pendentes','f11_migracao_jobs','f11_migracao_passos') ORDER BY name;"
Write-Host 'F11_PREFLIGHT_READ_ONLY: M016/M017 (pode retornar zero linhas)' -ForegroundColor Cyan
& npx wrangler d1 execute $database --remote "--command=$schemaQuery"
if($LASTEXITCODE -ne 0){throw 'Falha lendo estrutura da D1. Nada foi alterado.'}
$tables=@(
 'orgaos','fornecedores','licitacoes','empenhos','compras','envios',
 'notas_fiscais','titulos_pagar','contas_receber','recebimentos',
 'recorrencias','cotacoes_precos','fluxo_receita_regras',
 'fluxo_receita_lancamentos','fluxo_receita_eventos','financeiro_anexos',
 'documentos','notificacoes_envios','notificacoes_preferencias',
 'notificacoes_destinatarios','lotes_migracao','migracao_referencias',
 'migracao_itens'
)
$columns=@(
 'e.id AS empresa_id','e.nome AS empresa','e.ativo AS empresa_ativa',
 'u.email_normalizado AS operador','ue.papel'
)
foreach($table in $tables){
 $columns+="(SELECT COUNT(*) FROM $table WHERE empresa_id=e.id) AS $table"
}
$sql="SELECT "+($columns -join ', ')+" FROM empresas e "+
 "JOIN usuarios_empresas ue ON ue.empresa_id=e.id AND ue.ativo=1 "+
 "JOIN usuarios u ON u.id=ue.usuario_id AND u.ativo=1 "+
 "WHERE lower(u.email_normalizado)='lunaris.licitacoes@gmail.com' ORDER BY e.nome;"
Write-Host 'F11_PREFLIGHT_READ_ONLY: ocupacao dos tenants da operadora' -ForegroundColor Cyan
& npx wrangler d1 execute $database --remote "--command=$sql"
if($LASTEXITCODE -ne 0){throw 'Falha lendo ocupacao da D1. Nada foi alterado.'}
Write-Host 'F11_PREFLIGHT_READ_ONLY_PASS: apenas SELECT; nenhuma escrita' -ForegroundColor Green
