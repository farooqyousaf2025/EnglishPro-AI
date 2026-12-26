#Requires -Version 5.1
<#
.SYNOPSIS
  Installs Ollama (if missing), starts the local server, pulls base models
  and builds the EnglishPro AI custom models.

.DESCRIPTION
  Everything stays local. Downloads:
    - Ollama runtime (if missing)
    - qwen2.5:0.5b  (~400 MB) -> custom model englishpro-ai       (fast profile)
    - qwen2.5:1.5b  (~1 GB)   -> custom model englishpro-ai-1.5b  (quality profile, only with -Quality)

.EXAMPLE
  powershell -ExecutionPolicy Bypass -File scripts\setup-ollama.ps1
  powershell -ExecutionPolicy Bypass -File scripts\setup-ollama.ps1 -Quality
  powershell -ExecutionPolicy Bypass -File scripts\setup-ollama.ps1 -Quality -Portable

.NOTES
  -Portable skips winget and unpacks the official ollama-windows-amd64.zip into
  tools\ollama (SHA-256 verified against the release's sha256sum.txt). It is
  also used automatically if winget does not produce an Ollama binary.
#>
param(
  [switch]$SkipInstall,
  [switch]$SkipPull,
  [switch]$Quality,
  [switch]$Portable,
  [string]$OllamaVersion = 'latest'
)

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$config = Get-Content (Join-Path $root 'config\app.config.json') -Raw | ConvertFrom-Json
$ollamaUrl = $config.ollama.url
$fastProfile = $config.ollama.profiles.fast

function Find-PortableOllama {
  $portableDir = Join-Path $root 'tools\ollama'
  if (-not (Test-Path $portableDir)) { return $null }
  $found = Get-ChildItem -Path $portableDir -Recurse -Filter 'ollama.exe' -ErrorAction SilentlyContinue | Select-Object -First 1
  if ($found) { return $found.FullName }
  return $null
}

function Find-Ollama {
  $cmd = Get-Command ollama -ErrorAction SilentlyContinue
  if ($cmd) { return $cmd.Source }
  $candidates = @(
    (Join-Path $env:LOCALAPPDATA 'Programs\Ollama\ollama.exe'),
    (Join-Path $env:ProgramFiles 'Ollama\ollama.exe')
  )
  foreach ($c in $candidates) { if (Test-Path $c) { return $c } }
  return (Find-PortableOllama)
}

function Test-OllamaApi {
  try {
    Invoke-RestMethod -Uri "$ollamaUrl/api/tags" -TimeoutSec 3 | Out-Null
    return $true
  } catch { return $false }
}

function Install-PortableOllama {
  $downloads = Join-Path $root 'downloads'
  $toolsDir = Join-Path $root 'tools\ollama'
  New-Item -ItemType Directory -Force -Path $downloads | Out-Null
  New-Item -ItemType Directory -Force -Path $toolsDir | Out-Null

  # Preferred path: scripts\download-ollama.js downloads in parallel chunks,
  # verifies SHA-256, extracts the zip and resumes after interruptions.
  $node = Get-Command node -ErrorAction SilentlyContinue
  $helper = Join-Path $PSScriptRoot 'download-ollama.js'
  if ($node -and (Test-Path $helper)) {
    Write-Host "[install] Running scripts\download-ollama.js (release: $OllamaVersion)..."
    & $node.Source $helper --version $OllamaVersion
    if ($LASTEXITCODE -ne 0) { throw "Portable Ollama download failed (download-ollama.js exit $LASTEXITCODE). Re-run setup to resume." }
    $exe = Find-PortableOllama
    if (-not $exe) { throw 'Portable Ollama was extracted but ollama.exe was not found under tools\ollama.' }
    return $exe
  }

  # Fallback when Node.js is not on PATH: single-stream download + verify.
  $headers = @{ 'User-Agent' = 'EnglishPro-AI' }
  Write-Host '[install] Resolving Ollama Windows portable zip from GitHub...'
  $apiUrl = if ($OllamaVersion -eq 'latest') { 'https://api.github.com/repos/ollama/ollama/releases/latest' } else { "https://api.github.com/repos/ollama/ollama/releases/tags/$OllamaVersion" }
  $release = Invoke-RestMethod -Uri $apiUrl -Headers $headers -TimeoutSec 30
  $zipAsset = $release.assets | Where-Object { $_.name -eq 'ollama-windows-amd64.zip' } | Select-Object -First 1
  $sumsAsset = $release.assets | Where-Object { $_.name -eq 'sha256sum.txt' } | Select-Object -First 1
  if (-not $zipAsset -or -not $sumsAsset) { throw 'Could not find Ollama portable assets on GitHub.' }
  $zipPath = Join-Path $downloads $zipAsset.name
  Write-Host "[download] $($zipAsset.name) ($([math]::Round($zipAsset.size / 1MB)) MB) from release $($release.tag_name)..."
  $curl = Get-Command curl.exe -ErrorAction SilentlyContinue
  if ($curl) {
    & $curl.Source -L --retry 5 --retry-delay 3 -sS -o $zipPath $zipAsset.browser_download_url
    if ($LASTEXITCODE -ne 0) { throw "curl failed to download $($zipAsset.name) (exit $LASTEXITCODE)" }
  } else {
    $oldProgress = $ProgressPreference
    $ProgressPreference = 'SilentlyContinue'
    Invoke-WebRequest -Uri $zipAsset.browser_download_url -OutFile $zipPath -UseBasicParsing -TimeoutSec 3600
    $ProgressPreference = $oldProgress
  }
  Write-Host '[verify] Checking SHA-256 against the release sha256sum.txt...'
  $sums = Invoke-WebRequest -Uri $sumsAsset.browser_download_url -UseBasicParsing -TimeoutSec 60 -UseDefaultCredentials
  $sumsText = if ($sums.Content -is [byte[]]) { [System.Text.Encoding]::UTF8.GetString($sums.Content) } else { [string]$sums.Content }
  $expected = $null
  foreach ($line in ($sumsText -split "`n")) {
    if ($line -match '^\s*([0-9a-fA-F]{64})\s+\.?/?(\S+)\s*$' -and $Matches[2] -eq $zipAsset.name) { $expected = $Matches[1].ToLower() }
  }
  if (-not $expected) { throw "No checksum found for $($zipAsset.name) in sha256sum.txt" }
  $actual = (Get-FileHash -Path $zipPath -Algorithm SHA256).Hash.ToLower()
  if ($actual -ne $expected) { throw "Checksum mismatch for $zipPath (expected $expected, got $actual). The download is corrupted: delete that file and run setup again." }
  Write-Host '[extract] Extracting portable Ollama into tools\ollama...'
  $tar = Get-Command tar.exe -ErrorAction SilentlyContinue
  if ($tar) {
    & $tar.Source -xf $zipPath -C $toolsDir
    if ($LASTEXITCODE -ne 0) { throw "Failed to extract $zipPath with tar.exe (exit $LASTEXITCODE)" }
  } else {
    Expand-Archive -Path $zipPath -DestinationPath $toolsDir -Force
  }
  $exe = Find-PortableOllama
  if (-not $exe) { throw 'Portable Ollama was extracted but ollama.exe was not found under tools\ollama.' }
  return $exe
}

Write-Host '=== EnglishPro AI - Ollama setup ==='
$freeGB = [math]::Round((Get-PSDrive C).Free / 1GB, 1)
Write-Host "[check] Free disk space on C: $freeGB GB"
if ($freeGB -lt 2) { throw 'Not enough free disk space (need at least 2 GB).' }

$ollamaExe = Find-Ollama
if (-not $ollamaExe) {
  if ($SkipInstall) { throw 'Ollama is not installed and -SkipInstall was given.' }
  if (-not $Portable) {
    Write-Host '[install] Ollama not found. Installing with winget...'
    $winget = Get-Command winget -ErrorAction SilentlyContinue
    if ($winget) {
      try {
        & winget install -e --id Ollama.Ollama --accept-source-agreements --accept-package-agreements
      } catch {
        Write-Warning "winget install failed: $($_.Exception.Message)"
      }
      $ollamaExe = Find-Ollama
    } else {
      Write-Warning 'winget is not available; falling back to the portable Ollama zip.'
    }
  }
  if (-not $ollamaExe) {
    Write-Host '[install] Installing portable Ollama (no admin required, verified download)...'
    $ollamaExe = Install-PortableOllama
  }
}
Write-Host "[ok] Ollama binary: $ollamaExe"

if (-not (Test-OllamaApi)) {
  Write-Host '[start] Starting Ollama server...'
  Start-Process -FilePath $ollamaExe -ArgumentList 'serve' -WindowStyle Hidden | Out-Null
  $ready = $false
  for ($i = 0; $i -lt 25; $i++) {
    Start-Sleep -Seconds 1
    if (Test-OllamaApi) { $ready = $true; break }
  }
  if (-not $ready) { throw "Ollama server did not start at $ollamaUrl" }
}
Write-Host "[ok] Ollama server is running at $ollamaUrl"

if (-not $SkipPull) {
  $installed = & $ollamaExe list
  $baseShort = $fastProfile.baseModel.Split(':')[0]
  if ($installed | Select-String -SimpleMatch $baseShort) {
    Write-Host "[ok] Base model $($fastProfile.baseModel) is already installed."
  } else {
    Write-Host "[pull] Downloading $($fastProfile.baseModel) (~400 MB)..."
    & $ollamaExe pull $fastProfile.baseModel
    if ($LASTEXITCODE -ne 0) { throw "Failed to pull $($fastProfile.baseModel)" }
  }
}

if ($Quality) {
  & (Join-Path $PSScriptRoot 'build-model.ps1') -Profile all
} else {
  & (Join-Path $PSScriptRoot 'build-model.ps1') -Profile fast
}

Write-Host '[verify] Installed models:'
$finalList = & $ollamaExe list
$finalList

if ($finalList | Select-String -SimpleMatch $fastProfile.model) {
  Write-Host "[ok] $($fastProfile.model) is ready. Start the app with: node server.js"
} else {
  throw "Model $($fastProfile.model) was not created."
}
if ($Quality) {
  $q = $config.ollama.profiles.quality
  if ($finalList | Select-String -SimpleMatch $q.model) {
    Write-Host "[ok] Optional quality model $($q.model) is ready."
  } else {
    throw "Quality model $($q.model) was not created."
  }
}
