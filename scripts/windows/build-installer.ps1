# Arma el instalador de Inventra: descarga (con caché y verificación) Node, PostgreSQL y WinSW,
# prepara el servidor en frontend\src-tauri\resources\server y ejecuta "tauri build".
# Uso: powershell -ExecutionPolicy Bypass -File scripts\windows\build-installer.ps1 [-SkipTauri]
#Requires -Version 5.1
param([switch]$SkipTauri)
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'

$Root = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
$LockFile = Join-Path $PSScriptRoot 'runtime.lock.json'
$Lock = Get-Content $LockFile -Raw | ConvertFrom-Json
$Cache = Join-Path $Root '.cache\runtime'
$Out = Join-Path $Root 'frontend\src-tauri\resources\server'
New-Item -ItemType Directory -Force -Path $Cache | Out-Null

# Descarga una vez y verifica el hash. Si el lock aún no tiene hash, lo fija (confianza en el primer uso).
function Get-Runtime([string]$Name) {
    $entry = $Lock.$Name
    $file = Join-Path $Cache ([IO.Path]::GetFileName($entry.url))
    if (-not (Test-Path $file)) {
        Write-Host "Descargando $Name $($entry.version)..."
        Invoke-WebRequest -Uri $entry.url -OutFile "$file.part" -UseBasicParsing
        Move-Item "$file.part" $file -Force
    }
    $hash = (Get-FileHash $file -Algorithm SHA256).Hash.ToLower()
    if (-not $entry.sha256) {
        $entry.sha256 = $hash
        $Lock | ConvertTo-Json -Depth 5 | Set-Content $LockFile -Encoding UTF8
        Write-Warning "$Name sin hash fijado: se fijó $hash en runtime.lock.json (revísalo y haz commit)."
    } elseif ($hash -ne $entry.sha256) {
        Remove-Item $file -Force
        throw "El archivo de $Name no coincide con el hash esperado: se borró, vuelve a ejecutar."
    }
    return $file
}

if (Test-Path $Out) { Remove-Item $Out -Recurse -Force }
New-Item -ItemType Directory -Force -Path $Out | Out-Null
$tmp = Join-Path $Cache 'extract'
if (Test-Path $tmp) { Remove-Item $tmp -Recurse -Force }

# Node: solo node.exe.
Expand-Archive (Get-Runtime 'node') -DestinationPath $tmp
New-Item -ItemType Directory -Force -Path "$Out\node" | Out-Null
Copy-Item (Get-ChildItem $tmp -Recurse -Filter node.exe | Select-Object -First 1).FullName "$Out\node\node.exe"
Remove-Item $tmp -Recurse -Force

# PostgreSQL: bin, lib y share; sin pgAdmin, documentación ni cabeceras.
Expand-Archive (Get-Runtime 'postgres') -DestinationPath $tmp
foreach ($dir in 'bin', 'lib', 'share') {
    Copy-Item (Join-Path $tmp "pgsql\$dir") (Join-Path $Out "pgsql\$dir") -Recurse
}
Remove-Item $tmp -Recurse -Force
# Interfaz gráfica de StackBuilder: no se usa.
Get-ChildItem "$Out\pgsql\bin" -File | Where-Object Name -match '^(wx|stackbuilder)' | Remove-Item -Force

# WinSW: ejecuta el servidor como servicio de Windows.
New-Item -ItemType Directory -Force -Path "$Out\winsw" | Out-Null
Copy-Item (Get-Runtime 'winsw') "$Out\winsw\InventraServer.exe"

# Servidor: código, migraciones, dependencias de producción y Prisma (CLI + motores para migrar).
$app = Join-Path $Out 'app'
New-Item -ItemType Directory -Force -Path $app | Out-Null
foreach ($item in 'src', 'prisma', 'package.json', 'package-lock.json') {
    Copy-Item (Join-Path $Root "backend\$item") $app -Recurse
}
Get-ChildItem (Join-Path $app 'prisma') -Filter 'seed*.js' | Remove-Item
Push-Location $app
try {
    & npm.cmd ci --omit=dev --no-audit --no-fund
    if ($LASTEXITCODE -ne 0) { throw 'npm ci falló' }
    $prismaVersion = (Get-Content (Join-Path $Root 'backend\node_modules\prisma\package.json') -Raw | ConvertFrom-Json).version
    & npm.cmd install --no-save --no-audit --no-fund "prisma@$prismaVersion"
    if ($LASTEXITCODE -ne 0) { throw 'instalar prisma falló' }
    & npx.cmd prisma generate
    if ($LASTEXITCODE -ne 0) { throw 'prisma generate falló' }
} finally {
    Pop-Location
}
# Caché de descargas de Prisma: duplica los motores ya instalados.
Remove-Item (Join-Path $app 'node_modules\.cache') -Recurse -Force -ErrorAction SilentlyContinue
Copy-Item (Join-Path $PSScriptRoot 'provision-master.ps1') $Out
(Get-Content (Join-Path $Root 'frontend\src-tauri\tauri.conf.json') -Raw | ConvertFrom-Json).version |
    Set-Content (Join-Path $Out 'VERSION') -Encoding Ascii -NoNewline

$size = [math]::Round(((Get-ChildItem $Out -Recurse -File | Measure-Object Length -Sum).Sum / 1MB), 1)
Write-Host "Servidor listo en $Out ($size MB)"

if (-not $SkipTauri) {
    Push-Location (Join-Path $Root 'frontend')
    try {
        & npm.cmd run tauri build
        if ($LASTEXITCODE -ne 0) { throw 'tauri build falló' }
        # Firma para el actualizador, aparte: dentro de "tauri build" se queda esperando una contraseña.
        $version = (Get-Content 'src-tauri\tauri.conf.json' -Raw | ConvertFrom-Json).version
        $setup = "src-tauri\target\release\bundle\nsis\Inventra_${version}_x64-setup.exe"
        & npx.cmd tauri signer sign -f "$env:USERPROFILE\.tauri\inventra-updater.key" -p '""' $setup
        if ($LASTEXITCODE -ne 0) { throw 'firmar el instalador falló' }
    } finally {
        Pop-Location
    }
    Write-Host 'Instalador y su firma (.sig) en frontend\src-tauri\target\release\bundle\nsis'
}
