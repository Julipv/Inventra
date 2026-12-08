# Recupera el acceso de un administrador de Ivystock en la caja principal.
# Ejecutar en PowerShell como administrador de Windows:
#   & "C:\Program Files\Ivystock\resources\server\reset-admin.ps1"
#Requires -Version 5.1
$ErrorActionPreference = 'Stop'
$data = Join-Path $env:ProgramData 'Ivystock'
$state = Join-Path $data 'master.json'
if (-not (Test-Path $state)) { throw 'Este equipo no es la caja principal de Ivystock.' }
$version = (Get-Content $state -Raw | ConvertFrom-Json).version
$server = Join-Path $data "server\$version"
$node = Join-Path $server 'node\node.exe'
$cli = Join-Path $server 'app\src\cli\reset-admin.js'
if (-not (Test-Path $cli)) { throw "Esta versión ($version) no trae la recuperación de administrador. Actualiza Ivystock." }

Push-Location (Join-Path $server 'app')
try {
    Write-Host 'Administradores:'
    & $node $cli
    if ($LASTEXITCODE) { throw 'No se pudo leer la base de datos. ¿Abriste PowerShell como administrador?' }
    $user = Read-Host 'Usuario a recuperar'
    $secure = Read-Host 'Contraseña nueva (8 a 72 caracteres)' -AsSecureString
    # Va por variable de entorno, no como argumento, para que no quede en la lista de procesos.
    $env:IVYSTOCK_NEW_PASSWORD = [Runtime.InteropServices.Marshal]::PtrToStringAuto([Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure))
    & $node $cli $user
    if ($LASTEXITCODE) { throw 'No se cambió la contraseña.' }
} finally {
    Remove-Item Env:IVYSTOCK_NEW_PASSWORD -ErrorAction SilentlyContinue
    Pop-Location
}
