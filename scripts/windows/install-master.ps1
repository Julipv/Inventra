#Requires -Version 5.1
<#
.SYNOPSIS
Instala o actualiza la caja principal (Master) de Inventra: PostgreSQL, Node.js, backend,
tarea programada y regla de firewall. Se puede ejecutar varias veces; nunca borra datos.

.EXAMPLE
powershell -ExecutionPolicy Bypass -File scripts\windows\install-master.ps1 -DryRun
#>
[CmdletBinding()]
param(
    [switch]$DryRun,
    [string]$InstallDir,
    [ValidateRange(1, 65535)][int]$Port = 3000,
    # Only needed when PostgreSQL was installed beforehand and backend\.env does not exist yet.
    [string]$PgSuperPassword
)

$ErrorActionPreference = 'Stop'
# PowerShell 5.1 leaves $PSScriptRoot empty inside param defaults.
if (-not $InstallDir) { $InstallDir = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path }
$Name = 'Inventra Backend'
$StateDir = Join-Path $env:ProgramData 'Inventra'
$SuperPasswordFile = Join-Path $StateDir 'postgres-superuser.txt'
$BackendDir = Join-Path $InstallDir 'backend'
$EnvFile = Join-Path $BackendDir '.env'

function Invoke-Step([string]$Description, [scriptblock]$Action) {
    if ($DryRun) {
        Write-Host "[DryRun] $Description"
        return
    }
    Write-Host "-> $Description"
    & $Action
}

function Invoke-Native([string]$FilePath, [string[]]$Arguments) {
    & $FilePath @Arguments
    if ($LASTEXITCODE -ne 0) { throw "$FilePath termino con codigo $LASTEXITCODE" }
}

function Install-WingetPackage([string]$Id, [string[]]$Extra = @()) {
    Invoke-Native winget.exe (@('install', '--id', $Id, '--exact', '--silent', '--accept-package-agreements', '--accept-source-agreements') + $Extra)
}

function New-RandomHex([int]$Bytes) {
    $buffer = New-Object byte[] $Bytes
    [Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($buffer)
    -join ($buffer | ForEach-Object { $_.ToString('x2') })
}

# SIDs instead of names so it works on Spanish Windows ("Administradores").
function Set-AdminOnlyAcl([string]$Path) {
    $inherit = if (Test-Path $Path -PathType Container) { '(OI)(CI)' } else { '' }
    Invoke-Native icacls.exe @($Path, '/inheritance:r', '/grant:r', "*S-1-5-32-544:${inherit}F", "*S-1-5-18:${inherit}F") | Out-Null
}

function Invoke-Psql([string]$Sql) {
    $psql = Get-ChildItem "$env:ProgramFiles\PostgreSQL\*\bin\psql.exe" -ErrorAction SilentlyContinue |
        Sort-Object FullName -Descending | Select-Object -First 1 -ExpandProperty FullName
    if (-not $psql) { throw "No se encontro psql.exe en $env:ProgramFiles\PostgreSQL" }
    Invoke-Native $psql @('-h', 'localhost', '-U', 'postgres', '-d', 'postgres', '-v', 'ON_ERROR_STOP=1', '-tAc', $Sql)
}

$isAdmin = ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
if (-not $isAdmin -and -not $DryRun) { throw 'Abre PowerShell como administrador y vuelve a ejecutar el script.' }
if (-not (Test-Path (Join-Path $BackendDir 'package.json'))) { throw "No se encontro el backend en $BackendDir" }
if ($DryRun) { Write-Host 'Simulacion: no se instalara ni se cambiara nada.' }

Write-Host '== Node.js'
$nodeMajor = 0
if (Get-Command node -ErrorAction SilentlyContinue) { $nodeMajor = [int]((& node -v).TrimStart('v').Split('.')[0]) }
if ($nodeMajor -ge 22) {
    Write-Host "Node.js $(& node -v) ya instalado"
} else {
    Invoke-Step 'Instalar Node.js LTS con winget' {
        Install-WingetPackage 'OpenJS.NodeJS.LTS'
        $env:Path = [Environment]::GetEnvironmentVariable('Path', 'Machine') + ';' + [Environment]::GetEnvironmentVariable('Path', 'User')
    }
}

Write-Host '== PostgreSQL'
$pgService = Get-Service -Name 'postgresql*' -ErrorAction SilentlyContinue | Select-Object -First 1
if ($pgService) {
    Write-Host "Servicio $($pgService.Name) ya instalado"
} else {
    Invoke-Step "Instalar PostgreSQL 16 con winget (contrasena del superusuario en $SuperPasswordFile, solo administradores)" {
        New-Item -ItemType Directory -Force -Path $StateDir | Out-Null
        Set-AdminOnlyAcl $StateDir
        $script:PgSuperPassword = New-RandomHex 24
        Set-Content -Path $SuperPasswordFile -Value $script:PgSuperPassword -Encoding ASCII
        Install-WingetPackage 'PostgreSQL.PostgreSQL.16' @('--override', "--mode unattended --unattendedmodeui none --superpassword $script:PgSuperPassword")
    }
}

Write-Host '== Base de datos y backend\.env'
if (Test-Path $EnvFile) {
    Write-Host "$EnvFile ya existe: se conserva"
    if (-not $pgService) { Write-Warning 'PostgreSQL se instala en esta ejecucion: revisa que DATABASE_URL en backend\.env apunte a el.' }
} else {
    if ($pgService -and -not $PgSuperPassword -and -not (Test-Path $SuperPasswordFile)) {
        $missing = 'PostgreSQL ya estaba instalado: se necesita -PgSuperPassword <contrasena del usuario postgres>'
        if (-not $DryRun) { throw $missing }
        Write-Host "[DryRun] $missing"
    }
    $dbPassword = New-RandomHex 24
    Invoke-Step "Crear el usuario y la base 'inventra' si faltan" {
        if (-not $PgSuperPassword) { $PgSuperPassword = (Get-Content $SuperPasswordFile -Raw).Trim() }
        $env:PGPASSWORD = $PgSuperPassword
        try {
            # Without backend\.env nothing knows the old password, so an existing role gets a new one.
            $roleVerb = if (Invoke-Psql "SELECT 1 FROM pg_roles WHERE rolname = 'inventra'") { 'ALTER' } else { 'CREATE' }
            Invoke-Psql "$roleVerb ROLE inventra LOGIN PASSWORD '$dbPassword'" | Out-Null
            if (-not (Invoke-Psql "SELECT 1 FROM pg_database WHERE datname = 'inventra'")) {
                Invoke-Psql 'CREATE DATABASE inventra OWNER inventra' | Out-Null
            }
        } finally {
            Remove-Item Env:PGPASSWORD
        }
    }
    Invoke-Step "Escribir $EnvFile (solo administradores)" {
        [IO.File]::WriteAllLines($EnvFile, [string[]]@(
            'NODE_ENV=production'
            'HOST=0.0.0.0'
            "PORT=$Port"
            "DATABASE_URL=`"postgresql://inventra:$dbPassword@localhost:5432/inventra?schema=public`""
            "JWT_SECRET=$(New-RandomHex 32)"
            'JWT_EXPIRES_IN=12h'
            'CORS_ORIGIN=http://tauri.localhost,tauri://localhost'
            'LOG_LEVEL=info'
            'REPORT_TZ=America/Bogota'
            'ENABLE_SWAGGER=false'
        ))
        Set-AdminOnlyAcl $EnvFile
    }
}

Write-Host '== Backend'
$task = Get-ScheduledTask -TaskName $Name -ErrorAction SilentlyContinue
if ($task -and $task.State -eq 'Running') {
    Invoke-Step "Detener la tarea '$Name' para actualizar el backend" { Stop-ScheduledTask -TaskName $Name }
}
Invoke-Step 'Instalar dependencias (npm ci --omit=dev) y aplicar migraciones (prisma migrate deploy)' {
    Push-Location $BackendDir
    try {
        Invoke-Native npm.cmd @('ci', '--omit=dev')
        Invoke-Native npx.cmd @('prisma', 'migrate', 'deploy')
    } finally {
        Pop-Location
    }
}

Write-Host '== Arranque automatico'
if ($task) {
    Write-Host "La tarea '$Name' ya existe"
} else {
    # SYSTEM starts at boot without anyone logging in and needs no stored password.
    Invoke-Step "Registrar la tarea '$Name' (al iniciar Windows, como SYSTEM, reinicio si falla)" {
        $action = New-ScheduledTaskAction -Execute 'powershell.exe' -Argument "-NoProfile -ExecutionPolicy Bypass -File `"$InstallDir\scripts\windows\start-backend.ps1`""
        $principal = New-ScheduledTaskPrincipal -UserId 'SYSTEM' -LogonType ServiceAccount -RunLevel Highest
        $settings = New-ScheduledTaskSettingsSet -RestartCount 999 -RestartInterval (New-TimeSpan -Minutes 1) -ExecutionTimeLimit ([TimeSpan]::Zero) -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -StartWhenAvailable
        Register-ScheduledTask -TaskName $Name -Action $action -Trigger (New-ScheduledTaskTrigger -AtStartup) -Principal $principal -Settings $settings | Out-Null
    }
}
Invoke-Step "Iniciar la tarea '$Name' (registro en backend\logs\backend.log)" { Start-ScheduledTask -TaskName $Name }

Write-Host '== Firewall'
if (Get-NetFirewallRule -DisplayName $Name -ErrorAction SilentlyContinue) {
    Write-Host "La regla '$Name' ya existe"
} else {
    Invoke-Step "Permitir el puerto TCP $Port en redes privadas" {
        New-NetFirewallRule -DisplayName $Name -Direction Inbound -Protocol TCP -LocalPort $Port -Profile Private -Action Allow | Out-Null
    }
}

$ips = Get-NetIPConfiguration |
    Where-Object { $_.IPv4DefaultGateway -and $_.NetAdapter.Status -eq 'Up' -and $_.InterfaceAlias -notmatch 'vEthernet|VirtualBox|VMware|WSL' } |
    ForEach-Object { $_.IPv4Address.IPAddress }

Write-Host ''
Write-Host 'Proximos pasos:'
if ($ips) {
    foreach ($ip in $ips) { Write-Host "  Direccion del servidor para las cajas: http://${ip}:$Port" }
} else {
    Write-Warning 'No se encontro una IP de red local; revisa que el equipo este conectado a la red.'
}
Write-Host "  1. En este equipo abre http://localhost:$Port/health; debe mostrar {`"status`":`"ok`",`"database`":`"connected`"}"
Write-Host '  2. Instala la app Inventra en este equipo y elige "Caja principal".'
Write-Host '  3. Registra cada caja en Red -> Registrar caja y conectala con la direccion de arriba y su token.'
Write-Host '  Guia completa: docs\instalacion.md'
