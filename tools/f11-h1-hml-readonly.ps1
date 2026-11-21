# F11 H1 PRECHECK: somente leitura do SQLITE_MASTER no D1 HML ja existente.
# NUNCA escreve no D1, executa migration, DEPLOY, BEGIN ou atualiza flags.
# Evita D1 PROD: verifica novamente listagem por nome/UUID conhecido e HML separado.
$ErrorActionPreference='Stop'
$repo=(Resolve-Path (Join-Path $PSScriptRoot '..')).Path
Push-Location $repo
try {
  # Apenas os oito testes novos; 17 H0 + 37 F11D ja aprovados no Windows.
  & node.exe --test (Join-Path $repo 'tools\f11-h1-hml-schema-diagnostic.test.mjs')
  if($LASTEXITCODE -ne 0){throw 'F11_H1_SCHEMA_PARSER_TESTS_FAILED'}
  $cli=Join-Path $repo 'node_modules\.bin\wrangler.cmd'
  if(-not(Test-Path $cli)){
    Write-Host 'F11_H1_WRANGLER_NOT_INSTALLED: nenhum download efetuado'
    exit 2
  }
  # Trava previa: nao abrir o D1 se a conta/banco mudou desde o H0.
  $raw= & $cli 'd1' 'list' '--json' 2>&1 | Out-String
  if($LASTEXITCODE -ne 0){
    Write-Host 'F11_H1_D1_LIST_FAILED: nenhuma consulta SQL enviada'
    exit 3
  }
  $validator=Join-Path $repo 'tools\f11-h0-d1-list-diagnostic.mjs'
  $status=($raw | & node.exe $validator 2>&1 | Out-String).Trim()
  $code=$LASTEXITCODE
  if($code -ne 0 -or $status -notmatch '"status":"HML_EXISTS_SEPARATE"'){
    Write-Host 'F11_H1_HML_ISOLATION_NOT_CONFIRMED: consulta abortada, nao tocou banco'
    # Emitir apenas diagnostico redigido, nunca o JSON com UUIDs.
    Write-Host $status
    exit 4
  }
  Write-Host 'F11_H1_HML_D1_SEPARATE_VERIFIED: consulta HML sqlite_master liberada'
  # SQL CONSTANTE, estritamente read-only; nao acessa nenhuma tabela de negocios.
  # Conta apenas estrutura via sqlite_master (nomes internos nao sao exibidos).
  $sql="SELECT "+
   "SUM(CASE WHEN type='table' AND substr(name,1,7)<>'sqlite_' "+
   "AND substr(name,1,4)<>'_cf_' THEN 1 ELSE 0 END) AS appTables, "+
   "SUM(CASE WHEN type='table' AND name IN "+
   "('legado_linhas','legado_anexos_pendentes','f11_migracao_jobs',"+
   "'f11_migracao_passos') THEN 1 ELSE 0 END) AS f11Tables, "+
   "SUM(CASE WHEN type='table' AND name='empresas' THEN 1 ELSE 0 END) AS hasEmpresas, "+
   "SUM(CASE WHEN type='table' AND name='operacoes' THEN 1 ELSE 0 END) AS hasOperacoes, "+
   "SUM(CASE WHEN type='trigger' THEN 1 ELSE 0 END) AS triggers "+
   "FROM sqlite_master;"
  $out= & $cli 'd1' 'execute' 'lunaris-licita-hml' '--remote' '--json' "--command=$sql" 2>&1 | Out-String
  if($LASTEXITCODE -ne 0){
    Write-Host 'F11_H1_HML_SELECT_FAILED: D1 HML read-only nao confirmada'
    exit 5
  }
  $parser=Join-Path $repo 'tools\f11-h1-hml-schema-diagnostic.mjs'
  $report=($out | & node.exe $parser 2>&1 | Out-String).Trim()
  $exitCode=$LASTEXITCODE
  Write-Host $report
  if($exitCode -ne 0){
    Write-Host 'F11_H1_HML_SCHEMA_RESULT_UNEXPECTED: manter gates bloqueados'
    exit 6
  }
  Write-Host 'F11_H1_HML_SCHEMA_READ_ONLY_PASS: apenas sqlite_master de HML consultado'
  Write-Host 'F11_H1_NO_REMOTE_WRITE: nenhuma migration, D1 PROD ou arquivo real tocado'
  Write-Host 'F11_H1_CPU_AND_HML_DATA_UNVERIFIED: CPU 60s e ocupacao de dados ainda nao foram verificados'
} finally {Pop-Location}
