# ---------------------------------------------------------------
# Upload the release package to an existing Linux server.
#   Usage:  powershell -ExecutionPolicy Bypass -File .\upload.ps1 -Server 1.2.3.4
#           powershell -ExecutionPolicy Bypass -File .\upload.ps1 -Server 1.2.3.4 -User ubuntu
# Requires: Windows built-in OpenSSH client (ssh / scp).
# ---------------------------------------------------------------
param(
    [Parameter(Mandatory = $true)][string]$Server,
    [string]$User = "root",
    [string]$RemoteDir = "/srv/campus-market"
)

$ErrorActionPreference = "Stop"
$pkg = Join-Path $PSScriptRoot "campus-market.tar.gz"

if (-not (Test-Path $pkg)) {
    Write-Host "Package not found: $pkg" -ForegroundColor Red
    exit 1
}

$target = "$User@$Server"
Write-Host "[1/3] Testing SSH connection to $target ..."
ssh -o ConnectTimeout=10 $target "echo ok"
if ($LASTEXITCODE -ne 0) { Write-Host "SSH failed. Check IP, user and key." -ForegroundColor Red; exit 1 }
ssh $target "sudo mkdir -p $RemoteDir && sudo chown -R `$(whoami):`$(whoami) $RemoteDir"

Write-Host "[2/3] Uploading $( (Get-Item $pkg).Length / 1MB ) MB ..."
scp $pkg "${target}:$RemoteDir/"

Write-Host "[3/3] Extracting on the server ..."
ssh $target "cd $RemoteDir && tar -xzf campus-market.tar.gz && rm -f campus-market.tar.gz && echo '--- top ---' && ls -1 && echo '--- backend ---' && ls -1 backend && echo '--- dist ---' && ls -1 campus-market-frontend/dist"

Write-Host "Done. Next: create backend/.env and initialize MySQL." -ForegroundColor Green
