$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot
if (-not (Test-Path .env)) { throw 'Create .env from .env.example and paste SUPABASE_SECRET_KEY.' }
if (-not (Test-Path node_modules)) { npm install }
node --env-file=.env social-interaction-service.js
exit $LASTEXITCODE
