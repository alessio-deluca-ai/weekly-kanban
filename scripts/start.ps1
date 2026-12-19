Set-Location "$PSScriptRoot/.."

docker build -t pm .
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

docker rm -f pm 2>$null | Out-Null

docker run -d --rm --name pm -p 127.0.0.1:8000:8000 -v pm-data:/data --env-file .env pm
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

Write-Host "Running at http://localhost:8000"
