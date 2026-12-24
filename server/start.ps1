param(
    [int]$Port = 3080,
    [string]$HostAddr = "0.0.0.0"
)

Write-Host "=== Goodz-Web3D Static Server ===" -ForegroundColor Cyan
Write-Host "HOST: $HostAddr"
Write-Host "PORT: $Port"
Write-Host ""

Write-Host "Installing server dependencies..." -ForegroundColor Yellow
npm install --omit=dev

Write-Host "Starting server..." -ForegroundColor Green
node --import tsx index.ts --host $HostAddr --port $Port
