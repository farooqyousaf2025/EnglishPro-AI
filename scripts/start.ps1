#Requires -Version 5.1
<#
.SYNOPSIS
  Starts EnglishPro AI at http://127.0.0.1:3000 (and local Ollama if it is not running).
.DESCRIPTION
  Offline features (Daily Practice, Word of the Day, Vocabulary, History) work
  even without Ollama. If a local Ollama binary is found, the script starts
  `ollama serve` in the background and waits for it before launching the app.
#>
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
Set-Location $root
if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
  throw 'Node.js is required. Install it from https://nodejs.org (LTS).'
}

$config = Get-Content (Join-Path $root 'config\app.config.json') -Raw | ConvertFrom-Json
$ollamaUrl = $config.ollama.url

function Test-OllamaApi {
  try {
    Invoke-RestMethod -Uri "$ollamaUrl/api/tags" -TimeoutSec 2 | Out-Null
    return $true
  } catch { return $false }
}

function Find-Ollama {
  $cmd = Get-Command ollama -ErrorAction SilentlyContinue
  if ($cmd) { return $cmd.Source }
  $candidates = @(
    (Join-Path $env:LOCALAPPDATA 'Programs\Ollama\ollama.exe'),
    (Join-Path $env:ProgramFiles 'Ollama\ollama.exe')
  )
  foreach ($c in $candidates) { if (Test-Path $c) { return $c } }
  $portableDir = Join-Path $root 'tools\ollama'
  if (Test-Path $portableDir) {
    $found = Get-ChildItem -Path $portableDir -Recurse -Filter 'ollama.exe' -ErrorAction SilentlyContinue | Select-Object -First 1
    if ($found) { return $found.FullName }
  }
  return $null
}

if (-not (Test-OllamaApi)) {
  $ollamaExe = Find-Ollama
  if ($ollamaExe) {
    Write-Host "[start] Starting Ollama ($ollamaExe) in the background..."
    Start-Process -FilePath $ollamaExe -ArgumentList 'serve' -WindowStyle Hidden | Out-Null
    $ready = $false
    for ($i = 0; $i -lt 20; $i++) {
      Start-Sleep -Seconds 1
      if (Test-OllamaApi) { $ready = $true; break }
    }
    if ($ready) { Write-Host "[ok] Ollama is running at $ollamaUrl" }
    else { Write-Warning "Ollama did not answer at $ollamaUrl yet. AI features may show 'Ollama offline' until it starts." }
  } else {
    Write-Warning 'Ollama was not found. Offline features still work; run scripts\setup-ollama.ps1 to install it.'
  }
}

Write-Host '[start] Starting EnglishPro AI at http://127.0.0.1:3000 ...'
node server.js
