# F11 H1 — amostragem de ocupacao do D1 HML com SELECT COUNT, sem escritas.
# Exige identificacao de D1 PROD+HML DISTINTOS antes de executar qualquer SQL.
$ErrorActionPreference='Stop'
$repo=(Resolve-Path (Join-Path $PSScriptRoot '..')).Path
Push-Location $repo
try {
  & node.exe --test (Join-Path $repo 'tools\f11-h1-hml-occupancy-diagnostic.test.mjs')
  if($LASTEXITCODE -ne 0){throw 'F11_H1_OCCUPANCY_PARSER_TESTS_FAILED'}
  $cli=Join-Path $repo 'node_modules\.bin\wrangler.cmd'
  if(-not(Test-Path $cli)){
    Write-Host 'F11_H1_WRANGLER_NOT_INSTALLED: nenhuma instalacao iniciada'
    exit 2
  }
  $raw= & $cli 'd1' 'list' '--json' 2>&1 | Out-String
  if($LASTEXITCODE -ne 0){
    Write-Host 'F11_H1_D1_LIST_FAILED: consulta de ocupacao abortada'
    exit 3
  }
  $validator=Join-Path $repo 'tools\f11-h0-d1-list-diagnostic.mjs'
  $status=($raw | & node.exe $validator 2>&1 | Out-String).Trim()
  $code=$LASTEXITCODE
  if($code -ne 0 -or $status -notmatch '"status":"HML_EXISTS_SEPARATE"'){
    Write-Host 'F11_H1_HML_ISOLATION_NOT_CONFIRMED: nenhum SQL enviado'
    Write-Host $status
    exit 4
  }
  Write-Host 'F11_H1_HML_D1_SEPARATE_VERIFIED: acesso read-only a HML'
  # 6 tabelas garantidas no schema HML E5 historico. Nao expor linhas.
  # Resultado representa amostragem, NAO comprova banco inteiro vazio.
  $sql="SELECT "+
   "(SELECT COUNT(*) FROM empresas) AS empresas,"+
   "(SELECT COUNT(*) FROM usuarios) AS usuarios,"+
   "(SELECT COUNT(*) FROM usuarios_empresas) AS vinculos,"+
   "(SELECT COUNT(*) FROM operacoes) AS operacoes,"+
   "(SELECT COUNT(*) FROM documentos) AS documentos,"+
   "(SELECT COUNT(*) FROM titulos_pagar) AS titulos;"
  $out= & $cli 'd1' 'execute' 'lunaris-licita-hml' '--remote' '--json' "--command=$sql" 2>&1 | Out-String
  if($LASTEXITCODE -ne 0){
    Write-Host 'F11_H1_HML_OCCUPANCY_SELECT_FAILED: schema pode diferir; nenhuma escrita'
    exit 5
  }
  $parser=Join-Path $repo 'tools\f11-h1-hml-occupancy-diagnostic.mjs'
  $result=($out | & node.exe $parser 2>&1 | Out-String).Trim()
  $code=$LASTEXITCODE
  Write-Host $result
  if($code -ne 0){
    Write-Host 'F11_H1_HML_OCCUPANCY_INCONCLUSIVE: nao assumir banco vazio'
    exit 6
  }
  Write-Host 'F11_H1_HML_OCCUPANCY_SAMPLE_PASS: somente seis contagens, sem dados pessoais'
  Write-Host 'F11_H1_NO_REMOTE_WRITE: PROD, schema, migrations, worker e Drive intocados'
  Write-Host 'F11_H1_FULL_EMPTY_AND_CPU_UNVERIFIED: nao executar BEGIN nem migrations'
} finally {Pop-Location}
