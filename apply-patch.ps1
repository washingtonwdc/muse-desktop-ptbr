param(
  [ValidateSet('', 'pt-BR', 'en', 'zh-CN')]
  [string]$Locale = ''
)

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

  $exclude = @('.git', '.github', '.gitignore', 'README.md', 'CONTRIBUTING.md', 'LICENSE', 'apply-patch.ps1', 'node_modules', 'scripts', 'dist', 'build')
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

  $srcIco = Join-Path $repoRoot 'assets\icon.ico'
  $dstIco = Join-Path $museDir 'muse_desktop_icon_v2.ico'
  if (Test-Path $srcIco) {
    Copy-Item -Path $srcIco -Destination $dstIco -Force
    Copy-Item -Path $srcIco -Destination (Join-Path $museDir 'muse_custom.ico') -Force
    try {
      $ws = New-Object -ComObject WScript.Shell
      $desktopDir = [Environment]::GetFolderPath('Desktop')
      $oneDriveDesktop = Join-Path $env:USERPROFILE 'OneDrive\Desktop'
      $shortcuts = @(
        (Join-Path $desktopDir 'Muse.lnk'),
        (Join-Path $oneDriveDesktop 'Muse.lnk'),
        (Join-Path $env:APPDATA 'Microsoft\Windows\Start Menu\Programs\Muse.lnk')
      ) | Select-Object -Unique
      foreach ($lnk in $shortcuts) {
        if ($lnk -and (Test-Path $lnk)) {
          $sc = $ws.CreateShortcut($lnk)
          $sc.IconLocation = "$dstIco,0"
          $sc.Save()
        }
      }
      Start-Process 'ie4uinit.exe' -ArgumentList '-show' -NoNewWindow -Wait -ErrorAction SilentlyContinue
    } catch {}
  }

  $stateFile = Join-Path $env:APPDATA 'Muse\app-state.json'
  if (Test-Path $stateFile) {
    $json = Get-Content -Path $stateFile -Raw -Encoding UTF8 | ConvertFrom-Json
    $currentLoc = if ($json.PSObject.Properties['locale']) { [string]$json.locale } else { '' }
    $targetLocale = if ($Locale) { $Locale } elseif (@('pt-BR', 'en', 'zh-CN') -contains $currentLoc) { $currentLoc } else { 'pt-BR' }
    if ($currentLoc -ne $targetLocale) {
      $json | Add-Member -NotePropertyName 'locale' -NotePropertyValue $targetLocale -Force
      $json | ConvertTo-Json -Depth 20 | Set-Content -Path $stateFile -Encoding UTF8
      Write-Host "Idioma definido para $targetLocale em app-state.json"
    }
  }

  if (Test-Path $museExe) {
    Start-Process -FilePath $museExe
    Write-Host "Muse iniciado com sucesso!"
  }
} finally {
  if (Test-Path $staging) { Remove-Item -Path $staging -Recurse -Force -ErrorAction SilentlyContinue }
  if (Test-Path $packedAsar) { Remove-Item -Path $packedAsar -Force -ErrorAction SilentlyContinue }
}
