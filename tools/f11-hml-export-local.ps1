# R141 — Backup local do D1 HML existente; NUNCA faz SQL, deploy ou D1 restore.
# Execucao real requer -ConfirmHmlExport. Sem flag: apenas explica e sai.
# A exportacao bloqueia temporariamente outras requisicoes ao D1 HML
# (limitação documentada da Cloudflare). Executar fora de uso de HML.
param([switch]$ConfirmHmlExport)
$ErrorActionPreference='Stop'
$repo=(Resolve-Path (Join-Path $PSScriptRoot '..')).Path
Push-Location $repo
try {
  if(-not $ConfirmHmlExport){
    Write-Host 'F11_R141_EXPORT_NOT_AUTHORIZED: nenhuma chamada Cloudflare feita'
    Write-Host 'Se autorizar backup SOMENTE da HML, executar com -ConfirmHmlExport'
    exit 2
  }
  $cli=Join-Path $repo 'node_modules\.bin\wrangler.cmd'
  if(-not(Test-Path $cli)){
    Write-Host 'F11_R141_WRANGLER_MISSING: nenhuma instalacao automatica'
    exit 3
  }
  # Reconfirmar antes da exportacao que a conta possui D1 PROD exato e HML distinto.
  $raw= & $cli 'd1' 'list' '--json' 2>&1 | Out-String
  if($LASTEXITCODE -ne 0){
    Write-Host 'F11_R141_D1_LIST_FAILED: backup nao executado'
    exit 4
  }
  $guard=Join-Path $repo 'tools\f11-h0-d1-list-diagnostic.mjs'
  $status=($raw | & node.exe $guard 2>&1 | Out-String).Trim()
  $code=$LASTEXITCODE
  if($code -ne 0 -or $status -notmatch '"status":"HML_EXISTS_SEPARATE"'){
    Write-Host 'F11_R141_HML_IDENTITY_NOT_CONFIRMED: backup nao executado'
    Write-Host $status
    exit 5
  }
  Write-Host 'F11_R141_HML_ONLY_VERIFIED: UUIDs PROD/HML distintos'
  # Dados potencialmente pessoais; armazenar exclusivamente no perfil local,
  # fora de qualquer diretorio Git, projeto, pasta sincronizada ou Drive.
  if([string]::IsNullOrWhiteSpace($env:LOCALAPPDATA)){
    Write-Host 'F11_R141_LOCALAPPDATA_UNAVAILABLE: nao exportado'
    exit 6
  }
  $root=Join-Path $env:LOCALAPPDATA 'LunarisLicita\HML-Backups'
  if(($root -eq $repo) -or $root.StartsWith($repo+'\',[StringComparison]::OrdinalIgnoreCase)){
    Write-Host 'F11_R141_BACKUP_PATH_UNSAFE: nao exportado'
    exit 6
  }
  if(-not(Test-Path -LiteralPath $root)){
    New-Item -ItemType Directory -Path $root -Force | Out-Null
  }
  $stamp=(Get-Date).ToUniversalTime().ToString('yyyyMMddTHHmmssZ')
  $random=[guid]::NewGuid().ToString('N').Substring(0,8)
  $name='lunaris-licita-hml-'+$stamp+'-'+$random
  $temp=Join-Path $root ($name+'.pending.sql')
  $final=Join-Path $root ($name+'.sql')
  $manifest=Join-Path $root ($name+'.manifest.json')
  if((Test-Path -LiteralPath $temp) -or (Test-Path -LiteralPath $final)){
    Write-Host 'F11_R141_UNEXPECTED_EXISTING_OUTPUT: nao sobrescrever'
    exit 7
  }
  # Comando de LEITURA REMOTA; grava somente arquivo local .sql.
  # Nunca usar --no-data (backup incompleto) nem mudar nome para PROD.
  & $cli 'd1' 'export' 'lunaris-licita-hml' '--remote' "--output=$temp" '--skip-confirmation' 2>&1 | Out-Null
  $exportCode=$LASTEXITCODE
  if($exportCode -ne 0 -or -not(Test-Path -LiteralPath $temp)){
    if(Test-Path -LiteralPath $temp){Remove-Item -LiteralPath $temp -Force}
    Write-Host 'F11_R141_EXPORT_FAILED: sem alteracao remota; arquivo parcial local descartado'
    exit 8
  }
  $f=Get-Item -LiteralPath $temp
  if($f.Length -lt 32){
    Remove-Item -LiteralPath $temp -Force
    Write-Host 'F11_R141_EXPORT_TOO_SMALL: descartado; backup nao aprovado'
    exit 9
  }
  $hash=(Get-FileHash -LiteralPath $temp -Algorithm SHA256).Hash.ToLowerInvariant()
  Move-Item -LiteralPath $temp -Destination $final
  $metadata=[ordered]@{
    source='lunaris-licita-hml'
    kind='remote_d1_export_schema_and_data'
    createdUtc=(Get-Date).ToUniversalTime().ToString('o')
    fileName=[IO.Path]::GetFileName($final)
    bytes=(Get-Item -LiteralPath $final).Length
    sha256=$hash
    restoreTested=$false
    migrationApproved=$false
  }
  $json=ConvertTo-Json -InputObject $metadata -Depth 3
  [IO.File]::WriteAllText($manifest,$json,[Text.UTF8Encoding]::new($false))
  Write-Host 'F11_R141_HML_LOCAL_EXPORT_HASHED_NOT_RESTORED'
  Write-Host ('F11_R141_SHA256 '+$hash)
  Write-Host ('F11_R141_SIZE_BYTES '+$metadata.bytes)
  Write-Host ('F11_R141_EXPORT_DIR '+$root)
  Write-Host 'F11_R141_DATA_PRIVATE: nao publicar SQL/manifest no GitHub nem colar backup no chat'
  Write-Host 'F11_R141_NO_REMOTE_WRITE: D1 export remoto para copia local; nenhuma migration/restore'
} finally {Pop-Location}
