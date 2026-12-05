param(
  [int]$Port = 9880,
  [ValidateSet("gentle", "cute")]
  [string]$Style = "gentle",
  [string]$BindHost = "127.0.0.1"
)

$scriptWin = Join-Path $PSScriptRoot "feiyu_tts_server.py"
$scriptWsl = (wsl wslpath -a $scriptWin).Trim()
Write-Host "Starting Feiyu CosyVoice3 local TTS on http://${BindHost}:$Port (initial style: $Style)..."
wsl bash -lc "LD_LIBRARY_PATH=/home/bcx/feiyu-tts-preview/python/cpython-3.11.17-linux-x86_64-gnu/lib /home/bcx/feiyu-tts-preview/tts/venv/bin/python '$scriptWsl' --host '$BindHost' --port $Port --style $Style"
