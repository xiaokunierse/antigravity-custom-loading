$ErrorActionPreference = 'Stop'

$agyDir = Join-Path $env:LOCALAPPDATA 'Programs\antigravity'
$agyExe = Join-Path $agyDir 'Antigravity.exe'
$asarPath = Join-Path $agyDir 'resources\app.asar'
$backupPath = Join-Path $agyDir 'resources\app.asar.bak'

Write-Host '================================================' -ForegroundColor Cyan
Write-Host '  Restore Original Antigravity Loading Screen' -ForegroundColor Cyan
Write-Host '================================================' -ForegroundColor Cyan
Write-Host ''

if (-not (Test-Path $backupPath)) {
    Write-Host "[ERROR] Backup file not found: $backupPath" -ForegroundColor Red
    Read-Host 'Press Enter to exit'
    exit 1
}

Write-Host '[1/3] Closing Antigravity...' -ForegroundColor Yellow
$procs = Get-Process -Name 'Antigravity' -ErrorAction SilentlyContinue
if ($procs) {
    $procs | ForEach-Object { try { $_.CloseMainWindow() | Out-Null } catch {} }
    Start-Sleep -Seconds 2
    if (Get-Process -Name 'Antigravity' -ErrorAction SilentlyContinue) {
        Stop-Process -Name 'Antigravity' -Force -ErrorAction SilentlyContinue
    }
}

$unlocked = $false
for ($i = 0; $i -lt 20; $i++) {
    try {
        $fs = [System.IO.File]::Open($asarPath, 'Open', 'ReadWrite', 'None')
        $fs.Close()
        $unlocked = $true
        break
    } catch {
        Start-Sleep -Milliseconds 500
    }
}
if (-not $unlocked) {
    Write-Host '[ERROR] app.asar is still locked. Please quit Antigravity completely and try again.' -ForegroundColor Red
    Read-Host 'Press Enter to exit'
    exit 1
}

Write-Host '[2/3] Restoring original app.asar from backup...' -ForegroundColor Yellow
Copy-Item -Path $backupPath -Destination $asarPath -Force
Write-Host '[OK]  Original loading screen restored!' -ForegroundColor Green

Write-Host '[3/3] Relaunching Antigravity...' -ForegroundColor Yellow
if (Test-Path $agyExe) {
    Start-Process -FilePath $agyExe
}
Start-Sleep -Seconds 2
