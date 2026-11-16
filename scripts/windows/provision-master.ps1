# Deja lista (o actualiza) la caja principal de Inventra. Idempotente y aislado:
# usa su propio PostgreSQL y Node, puertos libres y datos en C:\ProgramData\Inventra.
# Nunca toca otras instalaciones de PostgreSQL/Node del equipo ni borra datos.
#
#   provision-master.ps1 -ResourceDir <...\resources\server>          instala o actualiza
#   provision-master.ps1 -ResourceDir <...> -DataDir <tmp> -NoServices  prueba sin servicios
#Requires -Version 5.1
param(
    [Parameter(Mandatory)][string]$ResourceDir,
    [string]$DataDir = (Join-Path $env:ProgramData 'Inventra'),
    [switch]$NoServices
)
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'

# Rutas "\\?\C:\..." (así las entrega Tauri): Get-Content/Join-Path de PowerShell 5.1 fallan con ellas.
$ResourceDir = $ResourceDir -replace '^\\\\\?\\', ''
$Version = (Get-Content (Join-Path $ResourceDir 'VERSION') -Raw).Trim()
$Paths = @{
    Pg       = Join-Path $DataDir 'pgsql'
    Db       = Join-Path $DataDir 'db'
    Servers  = Join-Path $DataDir 'server'
    Service  = Join-Path $DataDir 'service'
    Backups  = Join-Path $DataDir 'backups'
    Logs     = Join-Path $DataDir 'logs'
    Secrets  = Join-Path $DataDir 'secrets'
    State    = Join-Path $DataDir 'master.json'
}
foreach ($p in 'Servers', 'Service', 'Backups', 'Logs', 'Secrets') { New-Item -ItemType Directory -Force -Path $Paths[$p] | Out-Null }
Start-Transcript -Path (Join-Path $Paths.Logs 'provision.log') -Append | Out-Null

function Step([string]$Text) { Write-Host "==> $Text" }

function Invoke-Checked([string]$Exe, [string[]]$Arguments) {
    & $Exe @Arguments
    if ($LASTEXITCODE -ne 0) { throw "$([IO.Path]::GetFileName($Exe)) terminó con código $LASTEXITCODE" }
}

function New-Secret([int]$Bytes = 24) {
    $buf = New-Object byte[] $Bytes
    [Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($buf)
    -join ($buf | ForEach-Object { $_.ToString('x2') })
}

# ¿Alguien responde en ese puerto (IPv4 o IPv6)? Docker u otro PostgreSQL pueden ocuparlo solo en IPv6.
function Test-PortInUse([int]$Port) {
    foreach ($address in [Net.IPAddress]::Loopback, [Net.IPAddress]::IPv6Loopback) {
        $client = [Net.Sockets.TcpClient]::new($address.AddressFamily)
        try { if ($client.ConnectAsync($address, $Port).Wait(300)) { return $true } } catch { } finally { $client.Dispose() }
    }
    foreach ($address in [Net.IPAddress]::Any, [Net.IPAddress]::IPv6Any) {
        $listener = [Net.Sockets.TcpListener]::new($address, $Port)
        try { $listener.Start() } catch { return $true } finally { $listener.Stop() }
    }
    $false
}

# Primer puerto libre desde $Start: si el 5432 o el 3000 están ocupados por otra app, se usa otro.
function Get-FreePort([int]$Start) {
    foreach ($port in $Start..($Start + 100)) { if (-not (Test-PortInUse $port)) { return $port } }
    throw "No hay puertos libres desde $Start"
}

# Solo Administradores y SYSTEM pueden leer secretos.
function Protect-Path([string]$Path) {
    if ($NoServices) { return } # Prueba sin administrador: no se restringen permisos.
    $inherit = if (Test-Path $Path -PathType Container) { '(OI)(CI)' } else { '' }
    Invoke-Checked icacls.exe @($Path, '/inheritance:r', '/grant:r', "*S-1-5-32-544:${inherit}F", "*S-1-5-18:${inherit}F") | Out-Null
}

function Read-Env([string]$File) {
    $vars = @{}
    foreach ($line in Get-Content $File) {
        if ($line -match '^\s*([A-Z_]+)\s*=\s*"?(.*?)"?\s*$') { $vars[$Matches[1]] = $Matches[2] }
    }
    $vars
}

$pgBin = Join-Path $Paths.Pg 'bin'
$state = if (Test-Path $Paths.State) { Get-Content $Paths.State -Raw | ConvertFrom-Json } else { $null }
$envFile = Join-Path $Paths.Secrets 'server.env'

# ---------- 1. PostgreSQL propio ----------
if (-not (Test-Path (Join-Path $pgBin 'postgres.exe'))) {
    Step 'Copiando PostgreSQL de Inventra'
    Copy-Item (Join-Path $ResourceDir 'pgsql') $Paths.Pg -Recurse -Force
}

if (-not (Test-Path (Join-Path $Paths.Db 'PG_VERSION'))) {
    Step 'Creando la base de datos'
    $pgPort = Get-FreePort 5433
    $superPass = New-Secret
    $pwFile = Join-Path $Paths.Secrets 'initdb.pw'
    Set-Content $pwFile $superPass -Encoding Ascii -NoNewline
    try {
        Invoke-Checked (Join-Path $pgBin 'initdb.exe') @('-D', $Paths.Db, '-U', 'postgres', '-A', 'scram-sha-256', '-E', 'UTF8', '--locale=C', "--pwfile=$pwFile")
    } finally {
        Remove-Item $pwFile -Force
    }
    Add-Content (Join-Path $Paths.Db 'postgresql.conf') "`nport = $pgPort`nlisten_addresses = '127.0.0.1'`n"
    Set-Content (Join-Path $Paths.Secrets 'postgres.pw') $superPass -Encoding Ascii -NoNewline
} else {
    $pgPort = [int]((Select-String (Join-Path $Paths.Db 'postgresql.conf') -Pattern '^port = (\d+)' | Select-Object -Last 1).Matches[0].Groups[1].Value)
    $superPass = (Get-Content (Join-Path $Paths.Secrets 'postgres.pw') -Raw).Trim()
}

$pgService = Get-Service InventraDB -ErrorAction SilentlyContinue
& (Join-Path $pgBin 'pg_isready.exe') -h 127.0.0.1 -p $pgPort -q
$pgRunning = $LASTEXITCODE -eq 0
if ($NoServices) {
    if (-not $pgRunning) {
        Step "Arrancando PostgreSQL en el puerto $pgPort (sin servicio)"
        Invoke-Checked (Join-Path $pgBin 'pg_ctl.exe') @('start', '-D', $Paths.Db, '-l', (Join-Path $Paths.Logs 'postgres.log'), '-w')
    }
} else {
    if (-not $pgService) {
        Step 'Registrando el servicio InventraDB'
        Invoke-Checked icacls.exe @($DataDir, '/grant', '*S-1-5-20:(OI)(CI)M') | Out-Null
        Invoke-Checked (Join-Path $pgBin 'pg_ctl.exe') @('register', '-N', 'InventraDB', '-D', $Paths.Db, '-S', 'auto', '-U', 'NT AUTHORITY\NetworkService')
    }
    if ((Get-Service InventraDB).Status -ne 'Running') { Start-Service InventraDB }
}
foreach ($i in 1..30) {
    & (Join-Path $pgBin 'pg_isready.exe') -h 127.0.0.1 -p $pgPort -q
    if ($LASTEXITCODE -eq 0) { break }
    Start-Sleep -Seconds 1
}
Protect-Path $Paths.Secrets

function Invoke-Psql([string]$Sql) {
    $env:PGPASSWORD = $superPass
    try {
        $out = & (Join-Path $pgBin 'psql.exe') -h 127.0.0.1 -p $pgPort -U postgres -d postgres -v ON_ERROR_STOP=1 -tAc $Sql
        if ($LASTEXITCODE -ne 0) { throw "La base de datos rechazó la orden (código $LASTEXITCODE)" }
        $out
    } finally { Remove-Item Env:PGPASSWORD }
}

# ---------- 2. Configuración del servidor (una sola vez) ----------
if (-not (Test-Path $envFile)) {
    Step 'Creando usuario de base de datos y configuración'
    $dbPass = New-Secret
    if (-not (Invoke-Psql "SELECT 1 FROM pg_roles WHERE rolname = 'inventra'")) {
        Invoke-Psql "CREATE ROLE inventra LOGIN PASSWORD '$dbPass'" | Out-Null
    } else {
        Invoke-Psql "ALTER ROLE inventra PASSWORD '$dbPass'" | Out-Null
    }
    if (-not (Invoke-Psql "SELECT 1 FROM pg_database WHERE datname = 'inventra'")) {
        Invoke-Psql 'CREATE DATABASE inventra OWNER inventra' | Out-Null
    }
    $apiPort = if ($state) { $state.apiPort } else { Get-FreePort 3000 }
    @(
        "DATABASE_URL=`"postgresql://inventra:$dbPass@127.0.0.1:$pgPort/inventra?schema=public`""
        "JWT_SECRET=`"$(New-Secret 48)`""
        "PORT=$apiPort"
        'HOST=0.0.0.0'
        'NODE_ENV=production'
    ) | Set-Content $envFile -Encoding Ascii
}
# La app de escritorio (esta caja y las secundarias) llama al servidor desde el origen de Tauri.
# Se asegura en cada ejecución para que también lo reciban instalaciones anteriores.
if (-not (Select-String -Path $envFile -Pattern '^CORS_ORIGIN=' -Quiet)) {
    Add-Content $envFile 'CORS_ORIGIN="http://tauri.localhost,https://tauri.localhost,tauri://localhost"' -Encoding Ascii
}
$envVars = Read-Env $envFile
$apiPort = [int]$envVars.PORT

# ---------- 3. Versión del servidor ----------
$current = if ($state) { $state.version } else { $null }
$target = Join-Path $Paths.Servers $Version
if (-not (Test-Path (Join-Path $target 'app\src\server.js'))) {
    Step "Copiando el servidor $Version"
    New-Item -ItemType Directory -Force -Path $target | Out-Null
    foreach ($dir in 'node', 'app') { Copy-Item (Join-Path $ResourceDir $dir) $target -Recurse -Force }
}
Copy-Item $envFile (Join-Path $target 'app\.env') -Force
Protect-Path (Join-Path $target 'app\.env')

$node = Join-Path $target 'node\node.exe'
function Invoke-Migrate {
    Step 'Aplicando migraciones'
    Push-Location (Join-Path $target 'app')
    try {
        $env:DATABASE_URL = $envVars.DATABASE_URL
        Invoke-Checked $node @('node_modules\prisma\build\index.js', 'migrate', 'deploy')
    } finally {
        Remove-Item Env:DATABASE_URL -ErrorAction SilentlyContinue
        Pop-Location
    }
}

function Test-Health {
    foreach ($i in 1..45) {
        try {
            $res = Invoke-WebRequest "http://127.0.0.1:$apiPort/health" -UseBasicParsing -TimeoutSec 2
            if ($res.StatusCode -eq 200) { return $true }
        } catch { }
        Start-Sleep -Seconds 1
    }
    $false
}

$pgDump = Join-Path $pgBin 'pg_dump.exe'
$pgRestore = Join-Path $pgBin 'pg_restore.exe'
function Invoke-DbTool([string]$Exe, [string[]]$Arguments) {
    $env:PGPASSWORD = $superPass
    try { Invoke-Checked $Exe (@('-h', '127.0.0.1', '-p', "$pgPort", '-U', 'postgres') + $Arguments) }
    finally { Remove-Item Env:PGPASSWORD }
}

# ---------- 4. Servicio del servidor (WinSW) ----------
$serviceExe = Join-Path $Paths.Service 'InventraServer.exe'
function Set-ServerVersion([string]$Dir) {
    Copy-Item (Join-Path $ResourceDir 'winsw\InventraServer.exe') $serviceExe -Force -ErrorAction SilentlyContinue
    @"
<service>
  <id>InventraServer</id>
  <name>Inventra Servidor</name>
  <description>Servidor de Inventra para las cajas del local.</description>
  <executable>$Dir\node\node.exe</executable>
  <arguments>src\server.js</arguments>
  <workingdirectory>$Dir\app</workingdirectory>
  <startmode>Automatic</startmode>
  <depend>InventraDB</depend>
  <onfailure action="restart" delay="5 sec"/>
  <resetfailure>1 hour</resetfailure>
  <logpath>$($Paths.Logs)</logpath>
  <log mode="roll-by-size"><sizeThreshold>10240</sizeThreshold><keepFiles>5</keepFiles></log>
</service>
"@ | Set-Content (Join-Path $Paths.Service 'InventraServer.xml') -Encoding UTF8
}

function Start-Server([string]$Dir) {
    if ($NoServices) {
        $script:serverProcess = Start-Process (Join-Path $Dir 'node\node.exe') -ArgumentList 'src\server.js' -WorkingDirectory (Join-Path $Dir 'app') -PassThru -WindowStyle Hidden
        return
    }
    Set-ServerVersion $Dir
    if (-not (Get-Service InventraServer -ErrorAction SilentlyContinue)) { Invoke-Checked $serviceExe @('install') }
    Start-Service InventraServer
}

function Stop-Server {
    if ($NoServices) { if ($script:serverProcess) { Stop-Process $script:serverProcess -Force -ErrorAction SilentlyContinue }; return }
    if (Get-Service InventraServer -ErrorAction SilentlyContinue) { Stop-Service InventraServer -Force }
}

$backup = $null
if ($current -and $current -ne $Version) {
    Step "Respaldando la base de datos antes de actualizar de $current a $Version"
    $backup = Join-Path $Paths.Backups ("antes-de-$Version-" + (Get-Date -Format 'yyyyMMdd-HHmmss') + '.dump')
    Invoke-DbTool $pgDump @('-d', 'inventra', '-F', 'c', '-f', $backup)
}

Stop-Server
try {
    Invoke-Migrate
    Start-Server $target
    if (-not (Test-Health)) { throw 'El servidor nuevo no respondió' }
} catch {
    $failure = $_
    if (-not $backup) { throw }
    Write-Warning "La actualización falló ($failure). Restaurando la versión $current y sus datos."
    Stop-Server
    Invoke-DbTool $pgRestore @('-d', 'inventra', '--clean', '--if-exists', '--single-transaction', $backup)
    Start-Server (Join-Path $Paths.Servers $current)
    $alive = if (Test-Health) { 'funcionando' } else { 'SIN RESPONDER: revisa los registros' }
    throw "Actualización revertida a $current ($alive). Respaldo: $backup. Detalle: $failure"
}

if (-not $NoServices) {
    Step 'Abriendo el puerto del servidor en el firewall (redes privadas)'
    & netsh.exe advfirewall firewall delete rule name="Inventra Servidor" | Out-Null
    Invoke-Checked netsh.exe @('advfirewall', 'firewall', 'add', 'rule', 'name=Inventra Servidor', 'dir=in', 'action=allow', 'protocol=TCP', "localport=$apiPort", 'profile=private,domain') | Out-Null
}

# Se conservan la versión actual y la anterior, y los 5 respaldos más recientes.
Get-ChildItem $Paths.Servers -Directory | Where-Object { $_.Name -notin @($Version, $current) } | Remove-Item -Recurse -Force
Get-ChildItem $Paths.Backups -Filter *.dump | Sort-Object LastWriteTime -Descending | Select-Object -Skip 5 | Remove-Item -Force

[ordered]@{ version = $Version; previousVersion = $current; apiPort = $apiPort; pgPort = $pgPort; updatedAt = (Get-Date).ToString('o') } |
    ConvertTo-Json | Set-Content $Paths.State -Encoding UTF8
Step "Listo: Inventra $Version escuchando en el puerto $apiPort"
Stop-Transcript | Out-Null
# Éxito explícito: el código de salida no debe depender del último comando externo (p. ej. netsh).
exit 0
