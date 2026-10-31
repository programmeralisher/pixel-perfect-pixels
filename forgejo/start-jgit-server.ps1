# Starts the J-GIT server on this laptop: Forgejo (Docker) + public ngrok tunnel.
# Keep this window open. Close it (or shut the laptop) and J-GIT goes offline.
Set-Location $PSScriptRoot
if (-not (Test-Path .env)) { Write-Host "Create forgejo\.env first (copy .env.example)"; exit 1 }
docker compose up -d
$domain = ((Get-Content .env | Where-Object { $_ -match '^FORGEJO_DOMAIN=' }) -replace 'FORGEJO_DOMAIN=', '').Trim()
Write-Host "Forgejo is running. Public address: https://$domain"
& C:\ngrok.exe http --url=$domain 3000
