# Omubala Studio — full trailer regeneration
# Run from the video/ directory: ./regenerate.ps1
# Requires: ELEVENLABS_API_KEY set, ffmpeg on PATH, npm run build done.

$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot

# 1. Voice-over (skips cached files)
Write-Host "`n=== Generating voice-over ===" -ForegroundColor Cyan
node vo.mjs
if ($LASTEXITCODE -ne 0) { Write-Error "vo.mjs failed"; exit 1 }

# 2. Screen captures (skips cached clips)
Write-Host "`n=== Capturing scenes ===" -ForegroundColor Cyan
node scenes.mjs
if ($LASTEXITCODE -ne 0) { Write-Error "scenes.mjs failed"; exit 1 }

# 3. Compose
Write-Host "`n=== Compositing trailer ===" -ForegroundColor Cyan
node compose.mjs
if ($LASTEXITCODE -ne 0) { Write-Error "compose.mjs failed"; exit 1 }

$out = Resolve-Path "../dist-media/OmubalaStudio_trailer.mp4"
Write-Host "`nDone: $out" -ForegroundColor Green
Write-Host "Review it, then upload to YouTube (public) and update the Devpost submission." -ForegroundColor Yellow
