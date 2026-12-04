param(
  [string]$ElectronDist = '',
  [string]$OutDir = '',
  [string]$BuilderBin = ''
)

$ErrorActionPreference = 'Stop'
$repoRoot = Split-Path -Parent (Split-Path -Parent $MyInvocation.MyCommand.Path)
if (-not $OutDir) { $OutDir = Join-Path $repoRoot 'dist' }

Push-Location $repoRoot
try {
  node scripts/verify-all.js
  if ($LASTEXITCODE -ne 0) { throw "verify-all.js failed" }
} finally {
  Pop-Location
}

$pkg = Get-Content (Join-Path $repoRoot 'package.json') -Raw -Encoding UTF8 | ConvertFrom-Json
$ver = [string]$pkg.version

if (Test-Path $OutDir) { Remove-Item -LiteralPath $OutDir -Recurse -Force }
New-Item -ItemType Directory -Path $OutDir -Force | Out-Null

$stage = Join-Path $env:TEMP ("muse-eb-stage-" + [Guid]::NewGuid().ToString('N').Substring(0, 8))
$distTmp = $null

try {
  New-Item -ItemType Directory -Path $stage -Force | Out-Null
  $exclude = @('.git', '.github', '.gitignore', 'README.md', 'CONTRIBUTING.md', 'LICENSE', 'apply-patch.ps1', 'node_modules', 'scripts', 'dist', 'build')
  Get-ChildItem -Path $repoRoot -Force | Where-Object { $exclude -notcontains $_.Name } | ForEach-Object {
    Copy-Item -Path $_.FullName -Destination $stage -Recurse -Force
  }

  Push-Location $stage
  try {
    npm install --omit=dev --no-audit --no-fund
    if ($LASTEXITCODE -ne 0) { throw "npm install failed" }
  } finally {
    Pop-Location
  }

  if (-not $ElectronDist) {
    $museDir = Join-Path $env:LOCALAPPDATA 'Programs\Muse'
    if (Test-Path (Join-Path $museDir 'Muse.exe')) {
      $distTmp = Join-Path $env:TEMP ("muse-edist-" + [Guid]::NewGuid().ToString('N').Substring(0, 8))
      New-Item -ItemType Directory -Path "$distTmp\resources" -Force | Out-Null
      Get-ChildItem $museDir | Where-Object { $_.Name -notin @('resources', 'Uninstall Muse.exe', 'muse_custom.ico', 'muse_custom.png', 'muse_desktop_icon_v2.ico', 'Muse.exe') } | ForEach-Object {
        Copy-Item -LiteralPath $_.FullName -Destination $distTmp -Recurse -Force
      }
      Copy-Item -LiteralPath (Join-Path $museDir 'Muse.exe') -Destination (Join-Path $distTmp 'electron.exe') -Force
      $ElectronDist = $distTmp
    }
  }

  $ebConfig = @{
    appId = 'ai.muse.desktop'
    productName = 'Muse'
    copyright = 'Community PT-BR Localization & Adaptive UI Patch'
    asar = $true
    asarUnpack = @('bin/**')
    directories = @{
      output = $OutDir
      app = $stage
    }
    electronVersion = '44.7.2'
    win = @{
      icon = (Join-Path $stage 'assets\icon.ico')
      artifactName = 'Muse-${version}-PTBR-win-${arch}.${ext}'
      target = @(
        @{ target = 'nsis'; arch = @('x64') },
        @{ target = 'portable'; arch = @('x64') },
        @{ target = 'zip'; arch = @('x64') }
      )
    }
    nsis = @{
      oneClick = $false
      perMachine = $false
      allowToChangeInstallationDirectory = $true
      createDesktopShortcut = $true
      createStartMenuShortcut = $true
      shortcutName = 'Muse'
      installerIcon = (Join-Path $stage 'assets\icon.ico')
      uninstallerIcon = (Join-Path $stage 'assets\icon.ico')
      artifactName = 'Muse-Setup-${version}-PTBR.${ext}'
    }
    portable = @{
      artifactName = 'Muse-Portable-${version}-PTBR.${ext}'
    }
  }
  if ($ElectronDist) {
    $ebConfig.electronDist = $ElectronDist
  }

  $cfgPath = Join-Path $stage 'electron-builder.json'
  $ebConfig | ConvertTo-Json -Depth 10 | Set-Content -Path $cfgPath -Encoding UTF8

  $env:CSC_IDENTITY_AUTO_DISCOVERY = 'false'
  if ($BuilderBin -and (Test-Path $BuilderBin)) {
    & $BuilderBin --win --x64 --config $cfgPath
  } else {
    npx.cmd --yes electron-builder@26.18.0 --win --x64 --config $cfgPath
  }
  if ($LASTEXITCODE -ne 0) { throw "electron-builder failed with code $LASTEXITCODE" }

  # Create lightweight patcher ZIP archive
  $patchStage = Join-Path $stage 'patch-bundle'
  New-Item -ItemType Directory -Path $patchStage -Force | Out-Null
  $patchExclude = @('.git', 'node_modules', 'dist', 'build')
  Get-ChildItem -Path $repoRoot -Force | Where-Object { $patchExclude -notcontains $_.Name } | ForEach-Object {
    Copy-Item -Path $_.FullName -Destination $patchStage -Recurse -Force
  }
  $patchZip = Join-Path $OutDir ("Muse-Patch-${ver}-PTBR.zip")
  Compress-Archive -Path (Join-Path $patchStage '*') -DestinationPath $patchZip -Force

  # Generate SHA256SUMS.txt for release artifacts
  $artifacts = Get-ChildItem -Path $OutDir -File | Where-Object { $_.Extension -in @('.exe', '.zip') } | Sort-Object Name
  $sums = foreach ($a in $artifacts) {
    $h = (Get-FileHash -LiteralPath $a.FullName -Algorithm SHA256).Hash.ToLowerInvariant()
    "$h  $($a.Name)"
  }
  $sums | Set-Content -Path (Join-Path $OutDir 'SHA256SUMS.txt') -Encoding UTF8

  Write-Host "BUILD_INSTALLERS_OK:"
  $artifacts | Select-Object Name, @{Name='SizeMB';Expression={[Math]::Round($_.Length / 1MB, 2)}} | Format-Table -AutoSize
} finally {
  if (Test-Path $stage) { Remove-Item -LiteralPath $stage -Recurse -Force -ErrorAction SilentlyContinue }
  if ($distTmp -and (Test-Path $distTmp)) { Remove-Item -LiteralPath $distTmp -Recurse -Force -ErrorAction SilentlyContinue }
}
