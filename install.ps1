param(
    [ValidateSet('', 'xiaokun', 'amara', 'antigravity')]
    [string]$Preset = ''
)

$ErrorActionPreference = 'Stop'

$repoDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$agyDir = Join-Path $env:LOCALAPPDATA 'Programs\antigravity'
$agyExe = Join-Path $agyDir 'Antigravity.exe'
$asarPath = Join-Path $agyDir 'resources\app.asar'
$backupPath = Join-Path $agyDir 'resources\app.asar.bak'
$patchScript = Join-Path $repoDir 'scripts\patch_asar.py'
$overlayJs = Join-Path $repoDir 'src\loadingOverlay.js'
$tempPatched = Join-Path $repoDir 'app.asar.patched'

Write-Host '================================================' -ForegroundColor Cyan
Write-Host '  Antigravity Custom Loading Screen Installer' -ForegroundColor Cyan
Write-Host '================================================' -ForegroundColor Cyan
Write-Host ''

if (-not $Preset) {
    Write-Host 'Select greeting preset / 选择欢迎语预设:' -ForegroundColor White
    Write-Host '  [1] Welcome Xiaokun (Default / 默认)' -ForegroundColor Green
    Write-Host '  [2] Welcome Amara' -ForegroundColor Magenta
    Write-Host '  [3] Welcome Antigravity' -ForegroundColor Cyan
    $choice = Read-Host 'Enter 1, 2 or 3 (press Enter for default: 1)'
    if ($choice -eq '2' -or $choice -ieq 'amara') {
        $Preset = 'amara'
    } elseif ($choice -eq '3' -or $choice -ieq 'antigravity') {
        $Preset = 'antigravity'
    } else {
        $Preset = 'xiaokun'
    }
    Write-Host ''
}

Write-Host "Selected preset: $Preset" -ForegroundColor Cyan

if (-not (Test-Path $asarPath)) {
    Write-Host "[ERROR] Antigravity app.asar not found at: $asarPath" -ForegroundColor Red
    Read-Host 'Press Enter to exit'
    exit 1
}

$pythonCmd = Get-Command python -ErrorAction SilentlyContinue
if (-not $pythonCmd) {
    Write-Host '[ERROR] Python 3 is required to patch app.asar.' -ForegroundColor Red
    Read-Host 'Press Enter to exit'
    exit 1
}

Write-Host '[1/4] Building patched app.asar from your installed version...' -ForegroundColor Yellow
& python $patchScript --asar $asarPath --overlay $overlayJs --out $tempPatched --preset $Preset
if ($LASTEXITCODE -ne 0) {
    Write-Host '[ERROR] Failed to patch app.asar.' -ForegroundColor Red
    Read-Host 'Press Enter to exit'
    exit 1
}

Write-Host '[2/4] Closing running Antigravity processes...' -ForegroundColor Yellow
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

Write-Host '[3/4] Backing up original app.asar and installing...' -ForegroundColor Yellow
$isAlreadyPatched = $false
try {
    $bytes = [System.IO.File]::ReadAllBytes($asarPath)
    if ([System.Text.Encoding]::UTF8.GetString($bytes).Contains('__agyHubReady')) {
        $isAlreadyPatched = $true
    }
} catch {}

if (-not $isAlreadyPatched) {
    Copy-Item -Path $asarPath -Destination $backupPath -Force
    Write-Host "      Original backup saved to: $backupPath" -ForegroundColor DarkGray
} else {
    Write-Host "      Preserving existing original backup: $backupPath" -ForegroundColor DarkGray
}

Copy-Item -Path $tempPatched -Destination $asarPath -Force
Remove-Item -Path $tempPatched -Force -ErrorAction SilentlyContinue
Write-Host "[OK]  Custom loading screen installed ($Preset)!" -ForegroundColor Green

Write-Host '[4/4] Relaunching Antigravity...' -ForegroundColor Yellow
if (Test-Path $agyExe) {
    Start-Process -FilePath $agyExe
}
Write-Host ''
Write-Host 'Done!' -ForegroundColor Green
Start-Sleep -Seconds 2
