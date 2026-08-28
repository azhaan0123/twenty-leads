Write-Host "====================================================" -ForegroundColor Cyan
Write-Host "Starting Twenty-Leads Custom CRM Workspace" -ForegroundColor Green
Write-Host "====================================================" -ForegroundColor Cyan

$backendPath = Join-Path $PSScriptRoot "backend"
$frontendPath = Join-Path $PSScriptRoot "frontend"

Start-Process powershell -ArgumentList "-NoExit", "-Command", "Set-Location '$backendPath'; npm run dev"
Start-Process powershell -ArgumentList "-NoExit", "-Command", "Set-Location '$frontendPath'; npm run dev"

Write-Host "`nAll services launched!" -ForegroundColor Green
Write-Host "Access the CRM at: http://localhost:5173" -ForegroundColor Yellow
Write-Host "Backend API at:    http://localhost:4000/api" -ForegroundColor Yellow
