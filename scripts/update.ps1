# Atualizacao explicita com teste previo, backup e rollback. Uso: update.ps1 [-Rollback]
param([switch]$Rollback)
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
Set-Location $root
$repo = 'AmaralNumber23/amaral-whats-ai'
$branch = 'v1.7-ai-safety'
$keep = '.env', 'data', '.wwebjs_auth', '.wwebjs_auth_v2', '.wwebjs_cache', 'node_modules', 'backups'
if (Test-Path .git) { throw 'Pasta e um clone Git: use git pull.' }
if (Get-NetTCPConnection -LocalPort 3210 -State Listen -ErrorAction SilentlyContinue) { throw 'Feche o Amaral Whats AI antes.' }

function Copy-Code($from, $to) {
  New-Item -ItemType Directory -Force $to | Out-Null
  Get-ChildItem -Force $from | Where-Object { $keep -notcontains $_.Name } |
    ForEach-Object { Copy-Item $_.FullName $to -Recurse -Force }
}
function Set-Code($from) {
  Get-ChildItem -Force $root | Where-Object { $keep -notcontains $_.Name } | Remove-Item -Recurse -Force
  Copy-Code $from $root
  npm.cmd ci --no-audit --no-fund
  if ($LASTEXITCODE -ne 0) { throw 'npm ci falhou. Execute voltar-versao.bat.' }
}

if ($Rollback) {
  $last = Get-ChildItem backups -Directory -ErrorAction SilentlyContinue | Sort-Object Name | Select-Object -Last 1
  if (-not $last) { throw 'Nao ha backup.' }
  Set-Code $last.FullName
  Write-Host "Restaurado: $($last.Name)"
  exit 0
}

[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
$sha = (Invoke-RestMethod "https://api.github.com/repos/$repo/commits/$branch" -Headers @{ 'User-Agent' = 'amaral'; 'Cache-Control' = 'no-cache' }).sha
if ($sha -notmatch '^[0-9a-f]{40}$') { throw 'Resposta invalida do GitHub.' }
if (Test-Path .installed-commit) { $current = (Get-Content .installed-commit).Trim() }
else { $current = (Get-Content build-info.json -Raw | ConvertFrom-Json).base }
Write-Host "Instalada: $current`nDisponivel: $sha"
if ($sha -eq $current) { Write-Host 'Nada a atualizar.'; exit 0 }
if ((Read-Host 'Instalar a versao disponivel? (s/n)') -ne 's') { exit 0 }

$temp = Join-Path ([IO.Path]::GetTempPath()) "amaral-$sha"
if (Test-Path $temp) { Remove-Item $temp -Recurse -Force }
New-Item -ItemType Directory $temp | Out-Null
# Download pelo SHA exato: nao sofre com cache de branch.
Invoke-WebRequest "https://codeload.github.com/$repo/zip/$sha" -OutFile "$temp\a.zip" -UseBasicParsing
Expand-Archive "$temp\a.zip" $temp
$new = (Get-ChildItem $temp -Directory | Select-Object -First 1).FullName
Push-Location $new
npm.cmd ci --no-audit --no-fund
if ($LASTEXITCODE -ne 0) { Pop-Location; throw 'Dependencias falharam; versao atual mantida.' }
npm.cmd test
if ($LASTEXITCODE -ne 0) { Pop-Location; throw 'Testes falharam; versao atual mantida.' }
Pop-Location
Remove-Item (Join-Path $new 'node_modules') -Recurse -Force

Copy-Code $root (Join-Path $root ("backups\" + (Get-Date -Format 'yyyyMMdd-HHmmss')))
Set-Code $new
Set-Content .installed-commit $sha
Remove-Item $temp -Recurse -Force
Write-Host "Atualizado para $sha" -ForegroundColor Green
