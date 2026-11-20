# F11C — preflight PROD somente-leitura, sem backups/DDL/INSERT/deploy.
# Executar em Windows PowerShell 5.1 com Wrangler ja autenticado.
# Envia apenas SELECTs ao D1 explicito 'lunaris-licita-prod'.
$ErrorActionPreference='Stop'
$repo='D:\Projetos\Lunaris_Licita'
if(-not(Test-Path $repo)){throw 'Repositorio local nao encontrado'}
Set-Location $repo
$database='lunaris-licita-prod'
$schemaQuery="SELECT COUNT(*) AS tabelas_encontradas, CASE WHEN COUNT(*)=4 THEN 'F11_SCHEMA_READY' ELSE 'F11_SCHEMA_MISSING' END AS estado_f11 FROM sqlite_master WHERE type='table' AND name IN ('legado_linhas','legado_anexos_pendentes','f11_migracao_jobs','f11_migracao_passos');"
Write-Host 'F11_PREFLIGHT_READ_ONLY: estado explicito M016/M017 (4 tabelas obrigatorias)' -ForegroundColor Cyan
$schemaOutput = & npx wrangler d1 execute $database --remote "--command=$schemaQuery" 2>&1
if($LASTEXITCODE -ne 0){throw 'Falha lendo estrutura da D1. Nada foi alterado.'}
$schemaText = ($schemaOutput | Out-String)
Write-Host $schemaText
if($schemaText -match 'F11_SCHEMA_MISSING'){$schemaReady=$false}
elseif($schemaText -match 'F11_SCHEMA_READY'){$schemaReady=$true}
else{throw 'Saida D1 sem resultado explicito de schema; nenhuma escrita efetuada.'}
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
Write-Host 'F11_PREFLIGHT_READ_ONLY_FINISHED: consultas SELECT executadas; nenhuma escrita' -ForegroundColor Green
if(-not $schemaReady){
 Write-Host 'F11_PROD_NOT_READY_M016_M017: faltam tabelas do importador. Nao rodar BEGIN.' -ForegroundColor Yellow
 exit 3
}
Write-Host 'F11_PROD_SCHEMA_READY: 4 tabelas M016/M017 encontradas (nao implica autorizacao de BEGIN)' -ForegroundColor Green
