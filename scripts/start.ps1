# Inicializador do Amaral Whats AI (arquivo em ASCII para o PowerShell 5.1)
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
Set-Location $root
function Fail($text) { Write-Host "ERRO: $text" -ForegroundColor Red; exit 1 }

if (-not (Get-Command node -ErrorAction SilentlyContinue)) { Fail 'Instale o Node.js 22.13 ou superior (LTS).' }
if (-not (Get-Command npm.cmd -ErrorAction SilentlyContinue)) { Fail 'npm nao encontrado. Reinstale o Node.js.' }
$v = [version]((node -v).TrimStart('v'))
if ($v -lt [version]'22.13.0') { Fail "Node $v e antigo. Instale 22.13 ou superior." }
Write-Host "Node $v / npm $(npm.cmd -v)"

if (-not (Test-Path .env)) { Copy-Item .env.example .env }
$port = 3210
$line = Select-String -Path .env -Pattern '^\s*PORT\s*=\s*(\d+)' | Select-Object -First 1
if ($line) { $port = [int]$line.Matches[0].Groups[1].Value }
$url = "http://127.0.0.1:$port"

$listener = Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue
if ($listener) {
  try { $health = Invoke-RestMethod "$url/api/health" -TimeoutSec 3 } catch { $health = $null }
  if ($health.service -eq 'amaral-whats-ai') { Write-Host "Ja em execucao (v$($health.version))."; Start-Process $url; exit 0 }
  Fail "A porta $port esta em uso por outro programa (PID $($listener[0].OwningProcess))."
}

# Encerra SOMENTE navegadores que usam a sessao deste projeto (sobras de uma queda).
$session = Join-Path $root '.wwebjs_auth_v2\session'
Get-CimInstance Win32_Process -Filter "Name='chrome.exe' OR Name='msedge.exe'" |
  Where-Object { $_.CommandLine -and $_.CommandLine.IndexOf($session, [StringComparison]::OrdinalIgnoreCase) -ge 0 } |
  ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }

$browsers = @("$env:ProgramFiles\Google\Chrome\Application\chrome.exe",
  "${env:ProgramFiles(x86)}\Google\Chrome\Application\chrome.exe",
  "$env:LOCALAPPDATA\Google\Chrome\Application\chrome.exe",
  "${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe", $env:PUPPETEER_EXECUTABLE_PATH)
if (-not ($browsers | Where-Object { $_ -and (Test-Path $_) })) { Fail 'Instale o Google Chrome.' }

try {
  $tags = Invoke-RestMethod 'http://127.0.0.1:11434/api/tags' -TimeoutSec 3
  if (-not ($tags.models.name -contains 'qwen3:8b')) { Write-Host 'AVISO: execute "ollama pull qwen3:8b".' -ForegroundColor Yellow }
} catch { Write-Host 'AVISO: Ollama nao respondeu. O painel abre, mas sem IA.' -ForegroundColor Yellow }

# Reinstala se faltar algo ou se o package-lock mudou.
$stamp = 'node_modules\.amaral-lock'
$hash = (Get-FileHash package-lock.json).Hash
if (-not (Test-Path $stamp) -or (Get-Content $stamp) -ne $hash -or -not (Test-Path node_modules\whatsapp-web.js\package.json)) {
  Write-Host 'Instalando dependencias...'
  npm.cmd ci --no-audit --no-fund
  if ($LASTEXITCODE -ne 0) { Fail 'npm ci falhou. Veja as mensagens acima.' }
  Set-Content $stamp $hash
}

$node = Start-Process node -ArgumentList 'server.js' -NoNewWindow -PassThru
for ($i = 0; $i -lt 60 -and -not $node.HasExited; $i++) {
  Start-Sleep -Milliseconds 500
  try { if ((Invoke-RestMethod "$url/api/health" -TimeoutSec 2).ok) { Start-Process $url; break } } catch {}
}
if ($node.HasExited) { Fail 'O servidor encerrou. Veja data\diagnostico.log.' }
Wait-Process -Id $node.Id
