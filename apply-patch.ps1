$ErrorActionPreference = 'Stop'

$repoRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
$museDir = Join-Path $env:LOCALAPPDATA 'Programs\Muse'
$targetAsar = Join-Path $museDir 'resources\app.asar'
$backupAsar = Join-Path $museDir 'resources\app.asar.bak'
$museExe = Join-Path $museDir 'Muse.exe'

if (-not (Test-Path $targetAsar)) {
  throw "Instalação do Muse não encontrada em: $targetAsar"
}

if (-not (Test-Path $backupAsar)) {
  Copy-Item -Path $targetAsar -Destination $backupAsar
  Write-Host "Backup original salvo em: $backupAsar"
}

$staging = Join-Path $env:TEMP ("muse-pack-" + [Guid]::NewGuid().ToString('N').Substring(0, 8))
$packedAsar = Join-Path $env:TEMP ("muse-app-" + [Guid]::NewGuid().ToString('N').Substring(0, 8) + ".asar")

try {
  New-Item -ItemType Directory -Force -Path $staging | Out-Null

  $exclude = @('.git', '.gitignore', 'README.md', 'apply-patch.ps1', 'node_modules')
  Get-ChildItem -Path $repoRoot -Force | Where-Object { $exclude -notcontains $_.Name } | ForEach-Object {
    Copy-Item -Path $_.FullName -Destination $staging -Recurse -Force
  }

  Push-Location $staging
  try {
    npm install --omit=dev --no-audit --no-fund
    if ($LASTEXITCODE -ne 0) { throw "npm install falhou (código $LASTEXITCODE)" }
  } finally {
    Pop-Location
  }

  npx --yes @electron/asar pack $staging $packedAsar
  if ($LASTEXITCODE -ne 0) { throw "asar pack falhou (código $LASTEXITCODE)" }

  $procs = Get-Process -Name 'Muse' -ErrorAction SilentlyContinue
  if ($procs) {
    Write-Host "Encerrando Muse em execução..."
    $procs | Stop-Process -Force
    Start-Sleep -Milliseconds 1200
  }

  Copy-Item -Path $packedAsar -Destination $targetAsar -Force
  Write-Host "Novo app.asar aplicado em: $targetAsar"

  $stateFile = Join-Path $env:APPDATA 'Muse\app-state.json'
  if (Test-Path $stateFile) {
    $json = Get-Content -Path $stateFile -Raw -Encoding UTF8 | ConvertFrom-Json
    $json.locale = 'pt-BR'
    $json | ConvertTo-Json -Depth 20 | Set-Content -Path $stateFile -Encoding UTF8
    Write-Host "Idioma definido para pt-BR em app-state.json"
  }

  if (Test-Path $museExe) {
    Start-Process -FilePath $museExe
    Write-Host "Muse iniciado com sucesso!"
  }
} finally {
  if (Test-Path $staging) { Remove-Item -Path $staging -Recurse -Force -ErrorAction SilentlyContinue }
  if (Test-Path $packedAsar) { Remove-Item -Path $packedAsar -Force -ErrorAction SilentlyContinue }
}
