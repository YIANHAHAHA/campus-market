<#
    release.ps1 - Build frontend, pack, upload. Does NOT extract;
    the server-side release.sh does unpack + publish.

    Usage (from project root):
        powershell -ExecutionPolicy Bypass -File .\deploy\release.ps1 -Server 182.92.99.63
        powershell -ExecutionPolicy Bypass -File .\deploy\release.ps1 -Server 182.92.99.63 -SkipBuild
        powershell -ExecutionPolicy Bypass -File .\deploy\release.ps1 -Server 182.92.99.63 -User ubuntu
#>

param(
    [Parameter(Mandatory = $true)][string]$Server,
    [string]$User = "root",
    [switch]$SkipBuild,
    [string]$RemoteDir = "/srv/campus-market"
)

$ErrorActionPreference = "Stop"

# this script lives in <root>/deploy
$deployDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$root      = Split-Path -Parent $deployDir
$fe        = Join-Path $root "campus-market-frontend"
$pkg       = Join-Path $deployDir "campus-market.tar.gz"
$target    = "$User@$Server"

Write-Host ""
Write-Host "== project root: $root"

if (-not $SkipBuild) {
    Write-Host "== [1/4] building frontend ..."
    Push-Location $fe
    npm run build
    if ($LASTEXITCODE -ne 0) { Pop-Location; throw "npm run build failed" }
    Pop-Location
} else {
    Write-Host "== [1/4] build skipped (-SkipBuild)"
}

Write-Host "== [2/4] packing ..."
if (Test-Path $pkg) { Remove-Item $pkg -Force }
Push-Location $root
tar -czf $pkg `
    --exclude="backend/.env" `
    --exclude="backend/*.sqlite3*" `
    --exclude="backend/*.log" `
    --exclude="__pycache__" `
    --exclude="*.pyc" `
    --exclude=".venv" `
    backend/app backend/sql backend/scripts backend/requirements.txt backend/README.md `
    campus-market-frontend/dist
if ($LASTEXITCODE -ne 0) { Pop-Location; throw "tar failed" }
Pop-Location

$hash = (Get-FileHash $pkg -Algorithm SHA256).Hash.ToLower()
$size = [math]::Round((Get-Item $pkg).Length / 1MB, 2)
Write-Host "   package: $pkg  ($size MB)"
Write-Host "   sha256 : $hash"

Write-Host "== [3/4] checking ssh to $target ..."
ssh -o ConnectTimeout=15 $target "mkdir -p $RemoteDir"
if ($LASTEXITCODE -ne 0) { throw "ssh failed: check IP, user and key" }

Write-Host "== [4/4] uploading ..."
scp $pkg "$target`:/tmp/campus-market.tar.gz"
if ($LASTEXITCODE -ne 0) { throw "scp failed" }

ssh $target "sha256sum /tmp/campus-market.tar.gz && ls -lh /tmp/campus-market.tar.gz"
if ($LASTEXITCODE -ne 0) { throw "remote verify failed" }

Write-Host ""
Write-Host "UPLOAD OK. Expected sha256: $hash"
Write-Host ""
Write-Host "Next, on the server:"
Write-Host "   bash $RemoteDir/release.sh            # frontend only"
Write-Host "   bash $RemoteDir/release.sh --api      # also restart backend"
Write-Host "   bash $RemoteDir/release.sh --pip      # also reinstall python deps"
