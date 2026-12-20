$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
if (-not (Test-Path "$root\.venv\Scripts\python.exe")) { python -m venv "$root\.venv" }
& "$root\.venv\Scripts\python.exe" -m pip install -r "$root\requirements.txt"
Start-Process powershell -ArgumentList '-NoExit','-Command',"Set-Location '$root\Backend\neighborhoodly_api'; & '$root\.venv\Scripts\python.exe' run.py" -WindowStyle Hidden
Start-Process powershell -ArgumentList '-NoExit','-Command',"Set-Location '$root\Frontend'; & '$root\.venv\Scripts\python.exe' -m http.server 5500" -WindowStyle Hidden
$ready = $false
for ($attempt = 0; $attempt -lt 30; $attempt++) {
    try { Invoke-RestMethod 'http://127.0.0.1:8000/api/health' | Out-Null; $ready = $true; break }
    catch { Start-Sleep -Seconds 1 }
}
if (-not $ready) { Write-Warning 'API did not become ready. Check the backend window and Python dependencies.' }
Start-Process 'http://127.0.0.1:5500'

