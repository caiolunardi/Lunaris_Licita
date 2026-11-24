# R148: produção direta — diagnóstico de release SEM escrever no Cloudflare.
# Um único Worker de produção, F11 trancada no código por padrão.
# Sem lab, backup, deploy, migration, flags, INSERT, BEGIN ou dados pessoais.
$ErrorActionPreference="Stop"
$phase="LOCAL_PREFLIGHT"
$repo=(Resolve-Path (Join-Path $PSScriptRoot '..')).Path
Push-Location $repo
try {
 $cli=Join-Path $repo "node_modules\.bin\wrangler.cmd"
 $parser=Join-Path $repo "tools\f11-r148-prod-readonly-parser.mjs"
 if(-not(Test-Path -LiteralPath $cli) -or -not(Test-Path -LiteralPath $parser)){
  throw "REQUIRED_TOOLS_MISSING"
 }
 $branch=(git branch --show-current | Out-String).Trim()
 if($LASTEXITCODE -ne 0 -or $branch -ne "feat/f11d-reconciliacao-anexos-20261120"){
  throw "UNEXPECTED_BRANCH"
 }
 $dirty=(& git status --porcelain --untracked-files=no | Out-String).Trim()
 if($LASTEXITCODE -ne 0 -or $dirty){throw "TRACKED_WORKTREE_DIRTY"}
 $conf=Get-Content -LiteralPath (Join-Path $repo "wrangler.jsonc") -Raw | ConvertFrom-Json
 if($conf.name -ne "lunaris-licita" -or $conf.limits.cpu_ms -ne 60000 -or
    $conf.workers_dev -ne $false -or $conf.preview_urls -ne $false -or
    $conf.keep_vars -ne $true -or $conf.d1_databases.Count -ne 1 -or
    $conf.d1_databases[0].database_name -ne "lunaris-licita-prod" -or
    $conf.d1_databases[0].database_id -ne "8f844480-af15-4917-9d48-1a0b40e9f7ec"){
  throw "PROD_CONFIG_UNEXPECTED"
 }
 foreach($key in $conf.vars.PSObject.Properties.Name){
  if($key -match "F11|SINGLE_OPERATOR"){throw "PRODUCTION_F11_FLAG_IN_GIT"}
 }
 $lock=Get-Content -LiteralPath (Join-Path $repo "web\ui\worker\f11-prod-release-gate.mjs") -Raw
 $entry=Get-Content -LiteralPath (Join-Path $repo "web\ui\worker\index.mjs") -Raw
 if(-not $lock.Contains("const F11_PRODUCTION_ROUTES_LOCKED=true;") -or
    -not $entry.Contains("const f11Locked=f11ProdReleaseGate(request);") -or
    -not $entry.Contains("if(f11Locked)return f11Locked;")){
  throw "PRODUCTION_DARK_RELEASE_LOCK_MISSING"
 }
 $testOutput=(& node.exe --test ".\web\tests\f11-prod-release-gate.test.mjs" ".\tools\f11-r148-prod-readonly-parser.test.mjs" 2>&1 | Out-String)
 if($LASTEXITCODE -ne 0){throw "R148_LOCAL_TESTS_FAILED"}
 Write-Host "F11_R148_LOCAL_GATES_PASS: 17 testes de bloqueio F11 e leitura segura"
 function Parse-R148([string]$payload,[string]$mode){
  $report=($payload | & node.exe $parser $mode 2>&1 | Out-String).Trim()
  $exit=$LASTEXITCODE
  $prefix="F11_R148_READONLY_RESULT "
  if($exit -ne 0 -or -not $report.StartsWith($prefix)){throw ("R148_"+$mode.ToUpperInvariant()+"_UNVERIFIED")}
  $x=$report.Substring($prefix.Length) | ConvertFrom-Json
  if($x.ok -ne $true){throw ("R148_"+$mode.ToUpperInvariant()+"_FAILED")}
  return $x
 }
 $phase="PROD_D1_IDENTITY_READ"
 $list=(& $cli "d1" "list" "--json" 2>&1 | Out-String)
 if($LASTEXITCODE -ne 0){throw "D1_LIST_UNAVAILABLE"}
 $i=Parse-R148 $list "inventory"
 if($i.status -ne "PROD_D1_IDENTITY_PASS"){throw "PROD_D1_IDENTITY_MISMATCH"}
 Write-Host "F11_R148_PROD_DB_IDENTITY_PASS: D1 PROD e HML distintos"
 $phase="PROD_SCHEMA_READ"
 $schemaSql="SELECT COUNT(*) AS f11Tables FROM sqlite_master WHERE type='table' AND name IN ('legado_linhas','legado_anexos_pendentes','f11_migracao_jobs','f11_migracao_passos');"
 $raw=(& $cli "d1" "execute" "lunaris-licita-prod" "--remote" "--json" "--command=$schemaSql" 2>&1 | Out-String)
 if($LASTEXITCODE -ne 0){throw "PROD_SCHEMA_QUERY_FAILED"}
 $schema=Parse-R148 $raw "schema"
 Write-Host ("F11_R148_PROD_F11_SCHEMA_READ: tabelas="+$schema.f11Tables+" de 4; status="+$schema.status)
 $phase="PROD_OPERATOR_OCCUPANCY_READ"
 # Only known, existing V1 domain tables; do not refer to the unmigrated F11 tables.
 $tables=@("orgaos","fornecedores","licitacoes","empenhos","compras",
  "envios","notas_fiscais","titulos_pagar","contas_receber","recebimentos",
  "recorrencias","cotacoes_precos","fluxo_receita_regras",
  "fluxo_receita_lancamentos","fluxo_receita_eventos","financeiro_anexos",
  "documentos","notificacoes_envios","notificacoes_preferencias",
  "notificacoes_destinatarios","lotes_migracao","migracao_referencias","migracao_itens")
 $rowParts=@($tables | ForEach-Object {"(SELECT COUNT(*) FROM $_ WHERE empresa_id=t.id)"})
 $sum=$rowParts -join " + "
 $sql="WITH target AS ("+
  "SELECT DISTINCT e.id,e.ativo FROM empresas e "+
  "JOIN usuarios_empresas ue ON ue.empresa_id=e.id AND ue.ativo=1 "+
  "JOIN usuarios u ON u.id=ue.usuario_id AND u.ativo=1 "+
  "WHERE lower(u.email_normalizado)='lunaris.licitacoes@gmail.com'), "+
  "occupancy AS (SELECT t.id,t.ativo,($sum) AS domain_rows FROM target t) "+
  "SELECT COUNT(*) AS companies,"+
  "COALESCE(SUM(CASE WHEN ativo=1 THEN 1 ELSE 0 END),0) AS activeCompanies,"+
  "COALESCE(SUM(CASE WHEN domain_rows>0 THEN 1 ELSE 0 END),0) AS occupiedCompanies,"+
  "COALESCE(SUM(domain_rows),0) AS domainRows FROM occupancy;"
 $raw=(& $cli "d1" "execute" "lunaris-licita-prod" "--remote" "--json" "--command=$sql" 2>&1 | Out-String)
 if($LASTEXITCODE -ne 0){throw "PROD_OCCUPANCY_QUERY_FAILED"}
 $o=Parse-R148 $raw "occupancy"
 Write-Host ("F11_R148_PROD_OPERATOR_OCCUPANCY: empresas="+$o.matchedCompanies+
  " ativas="+$o.activeCompanies+" ocupadas="+$o.occupiedCompanies+
  " registros_operacionais="+$o.domainRows)
 if($o.migrationDestinationReady){
  Write-Host "F11_R148_MIGRATION_DESTINATION_CANDIDATE: exige revisão adicional antes de BEGIN"
 }else{
  Write-Host "F11_R148_MIGRATION_DESTINATION_NOT_READY: nao iniciar BEGIN; revisar tenant sem apagar dados"
 }
 $phase="COMPLETE"
 Write-Host "F11_R148_PRODUCTION_DARK_DEPLOY_ASSESSMENT_READY: primeiro release somente com F11 bloqueada"
 Write-Host "F11_R148_NO_REMOTE_WRITE: apenas d1 list e duas consultas SELECT; nada foi implantado"
}catch{
 # Cloudflare errors may include account IDs, email or other private details.
 Write-Host "F11_R148_HALTED: preflight inconclusivo; nenhuma alteracao remota"
 Write-Host ("F11_R148_PHASE "+$phase)
 exit 21
}finally{
 Pop-Location
}
