# F11 H0 - inventario remoto read-only (Cloudflare D1 somente listagem).
# NUNCA aplica migration, BEGIN, upload, deploy, flags ou le dados de negocio.
# Windows PowerShell 5.1 / Node >=22; executa somente em CLI ja instalada.
$ErrorActionPreference='Stop'
$repo=(Resolve-Path (Join-Path $PSScriptRoot '..')).Path
Push-Location $repo
try {
  & node.exe --test (Join-Path $repo 'tools\f11-h0-paid-inventory.test.mjs')
  if($LASTEXITCODE -ne 0){throw 'F11_H0_OFFLINE_TESTS_FAILED'}
  & node.exe --test (Join-Path $repo 'tools\f11-h0-d1-list-diagnostic.test.mjs')
  if($LASTEXITCODE -ne 0){throw 'F11_H0_D1_LIST_PARSER_TESTS_FAILED'}
  & node.exe (Join-Path $repo 'tools\f11-h0-paid-inventory.mjs')
  if($LASTEXITCODE -ne 0){throw 'F11_H0_OFFLINE_PRECHECK_FAILED'}
  $cli=Join-Path $repo 'node_modules\.bin\wrangler.cmd'
  if(-not(Test-Path $cli)){
    Write-Host 'F11_H0_WRANGLER_MISSING: nao ha Wrangler local instalado; sem download automatico'
    exit 2
  }
  # Permitida apenas UMA chamada de listagem; sem query SQL, D1 export,
  # backup, deployment, env alterado ou enumeracao de usuarios.
  $response= & $cli 'd1' 'list' '--json' 2>&1 | Out-String
  if($LASTEXITCODE -ne 0){
    Write-Host 'F11_H0_D1_REMOTE_READ_FAILED: acesso nao verificado; nenhuma escrita'
    exit 3
  }
  # Evitar ambiguidade de arrays/nesting do ConvertFrom-Json no PS 5.1.
  # Node recebe o JSON por STDIN e imprime SOMENTE status/booleanos sanitizados.
  # Nenhum UUID, account_id, token ou nome de outros bancos chega ao log.
  $parser=Join-Path $repo 'tools\f11-h0-d1-list-diagnostic.mjs'
  $diagnostic=($response | & node.exe $parser 2>&1)
  $exitCode=$LASTEXITCODE
  $diagnostic | ForEach-Object {Write-Host $_}
  if($exitCode -ne 0) {
    Write-Host 'F11_H0_REMOTE_READ_INCONCLUSIVE: parser separou formato, ausencia ou UUID; nao mudar conta automaticamente'
    exit $exitCode
  }
  Write-Host 'F11_H0_REMOTE_D1_INVENTORY_PASS: producao encontrada por UUID; listagem somente-leitura'
  Write-Host 'F11_H0_CPU_EFFECTIVE_UNVERIFIED: conferir Workers Paid e 60s no dashboard sem alterar configuracao'
  Write-Host 'F11_H0_NO_REMOTE_WRITE: apenas wrangler d1 list --json'

} finally {Pop-Location}
