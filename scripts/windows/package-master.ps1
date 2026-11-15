# Builds dist\inventra-master.zip: backend with production dependencies and Prisma client,
# installer scripts and guide. The store PC only unzips it and double-clicks the .cmd.
#Requires -Version 5.1
$ErrorActionPreference = 'Stop'

$Root = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
$Dist = Join-Path $Root 'dist'
$Stage = Join-Path $Dist 'inventra-master'
$Zip = Join-Path $Dist 'inventra-master.zip'

if (Test-Path $Stage) { Remove-Item $Stage -Recurse -Force }
if (Test-Path $Zip) { Remove-Item $Zip -Force }
New-Item -ItemType Directory -Path (Join-Path $Stage 'backend') -Force | Out-Null
New-Item -ItemType Directory -Path (Join-Path $Stage 'scripts\windows') -Force | Out-Null

foreach ($item in 'src', 'prisma', 'package.json', 'package-lock.json') {
    Copy-Item (Join-Path $Root "backend\$item") (Join-Path $Stage 'backend') -Recurse
}
Copy-Item (Join-Path $Root 'backend\.env.example') (Join-Path $Stage 'backend')

Push-Location (Join-Path $Stage 'backend')
try {
    & npm.cmd ci --omit=dev
    if ($LASTEXITCODE -ne 0) { throw 'npm ci fallo' }
    & npx.cmd prisma generate
    if ($LASTEXITCODE -ne 0) { throw 'prisma generate fallo' }
} finally {
    Pop-Location
}
Set-Content -Path (Join-Path $Stage 'backend\.packaged') -Value 'node_modules incluidos' -Encoding Ascii

foreach ($file in 'install-master.ps1', 'start-backend.ps1') {
    Copy-Item (Join-Path $Root "scripts\windows\$file") (Join-Path $Stage 'scripts\windows')
}
Copy-Item (Join-Path $Root 'scripts\windows\Instalar Inventra Master.cmd') $Stage
Copy-Item (Join-Path $Root 'docs\instalacion.md') $Stage
Copy-Item (Join-Path $Root 'LICENSE') $Stage

Compress-Archive -Path (Join-Path $Stage '*') -DestinationPath $Zip
Write-Host "Paquete listo: $Zip"
