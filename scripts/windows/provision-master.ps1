# Deja lista (o actualiza) la caja principal de Ivystock. Idempotente y aislado:
# usa su propio PostgreSQL y Node, puertos libres y datos en C:\ProgramData\Ivystock.
# Nunca toca otras instalaciones de PostgreSQL/Node del equipo ni borra datos.
#
#   provision-master.ps1 -ResourceDir <...\resources\server>          instala o actualiza
#   provision-master.ps1 -ResourceDir <...> -DataDir <tmp> -NoServices  prueba sin servicios
#   provision-master.ps1 -ResourceDir <...> -NewApiPort 47310 -NewPgPort 47440  cambia los puertos
#Requires -Version 5.1
param(
    [Parameter(Mandatory)][string]$ResourceDir,
    [string]$DataDir = (Join-Path $env:ProgramData 'Ivystock'),
    [switch]$NoServices,
    # Puertos elegidos a mano en "Cambiar puerto" (0 = sin cambio). Nombres distintos de $apiPort/$pgPort:
    # en PowerShell las variables no distinguen mayúsculas.
    [int]$NewApiPort = 0,
    [int]$NewPgPort = 0,
    # Carpeta de la instalación con el nombre anterior del programa: se copia aquí una sola vez.
    [string]$OldDataDir = (Join-Path $env:ProgramData 'Inventra')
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

# Puertos que Ivystock nunca toma (lista única, compartida con el servidor y la app).
$PortRules = Get-Content (Join-Path $ResourceDir 'app\src\core\network\reserved-ports.json') -Raw -Encoding UTF8 | ConvertFrom-Json
# Rangos que Windows reserva (Hyper-V, WSL, Docker): no se pueden usar aunque parezcan libres.
$WindowsExcluded = @(& netsh.exe int ipv4 show excludedportrange protocol=tcp 2>$null |
    ForEach-Object { if ($_ -match '^\s*(\d+)\s+(\d+)') { [pscustomobject]@{ from = [int]$Matches[1]; to = [int]$Matches[2] } } })

# Quién usa ese puerto según la lista, o $null si Ivystock puede tomarlo.
function Get-PortReservation([int]$Port) {
    foreach ($r in $PortRules.reserved) { if ($Port -ge $r.from -and $Port -le $r.to) { return $r.use } }
    foreach ($r in $WindowsExcluded) { if ($Port -ge $r.from -and $Port -le $r.to) { return 'Reservado por Windows' } }
    $null
}

# Primer puerto libre desde $Start que no esté en la lista ni reservado.
function Get-FreePort([int]$Start) {
    foreach ($port in $Start..($Start + 100)) {
        if (-not (Get-PortReservation $port) -and -not (Test-PortInUse $port)) { return $port }
    }
    throw "No hay puertos libres desde $Start"
}

# Siguiente puerto para mover uno ocupado: desde el de Ivystock por defecto, o después del actual.
function Get-NextPort([int]$Current, [int]$Default) {
    Get-FreePort ($(if ($Current -ge $Default) { $Current + 1 } else { $Default }))
}

# Puerto elegido a mano en "Cambiar puerto": se rechaza con un mensaje claro si no se puede usar.
function Assert-ChosenPort([int]$Port, [string]$What) {
    if ($Port -lt 1024 -or $Port -gt 65535) { throw "El puerto $Port no es válido para $What (usa uno entre 1024 y 65535)." }
    $use = Get-PortReservation $Port
    if ($use) { throw "El puerto $Port no se puede usar para ${What}: está reservado ($use)." }
    if (Test-PortInUse $Port) { throw "El puerto $Port ya lo está usando otro programa en esta PC." }
}

function Set-EnvLine([string]$File, [string]$Key, [string]$Value) {
    $lines = @(Get-Content $File | Where-Object { $_ -notmatch "^$Key=" }) + "$Key=$Value"
    Set-Content $File $lines -Encoding Ascii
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

$envFile = Join-Path $Paths.Secrets 'server.env'

# ---------- 0. Instalación con el nombre anterior (Inventra) ----------
# Si esta PC era la caja principal antes del cambio de nombre, sus datos, secretos y puertos se copian aquí.
# La carpeta vieja nunca se modifica: si algo falla, se quitan los servicios nuevos y el programa anterior
# vuelve a arrancar con sus datos como estaban.
$OldState = Join-Path $OldDataDir 'master.json'
$Migrating = (-not (Test-Path $Paths.State)) -and (Test-Path $OldState)

function Undo-Migration {
    Write-Warning 'Se deshace el paso de datos: el programa anterior queda como estaba.'
    try {
        if ($NoServices) {
            if ($script:serverProcess) { Stop-Process $script:serverProcess -Force -ErrorAction SilentlyContinue }
            if (Test-Path (Join-Path $Paths.Db 'postmaster.pid')) { & (Join-Path $Paths.Pg 'bin\pg_ctl.exe') stop -D $Paths.Db -m fast -w }
        } else {
            foreach ($s in 'IvystockServer', 'IvystockDB') {
                if (Get-Service $s -ErrorAction SilentlyContinue) { Stop-Service $s -Force -ErrorAction SilentlyContinue; & sc.exe delete $s | Out-Null }
            }
            foreach ($s in 'InventraDB', 'InventraServer') { Start-Service $s -ErrorAction SilentlyContinue }
        }
        # La copia a medias se aparta (no se borra) para que el próximo intento empiece de cero.
        if (Test-Path $Paths.Db) { Rename-Item $Paths.Db ('db-fallido-' + (Get-Date -Format 'yyyyMMdd-HHmmss')) }
    } catch { Write-Warning "No se pudo deshacer del todo: $_" }
}
trap { if ($Migrating) { Undo-Migration }; break }

if ($Migrating) {
    Step "Pasando los datos de $OldDataDir a $DataDir (la carpeta anterior no se toca)"
    if (-not $NoServices) {
        foreach ($s in 'InventraServer', 'InventraDB') {
            if (Get-Service $s -ErrorAction SilentlyContinue) { Stop-Service $s -Force }
        }
    }
    if (Test-Path (Join-Path $Paths.Db 'PG_VERSION')) { throw "Ya hay una base de datos en $($Paths.Db): no se sobrescribe." }
    # Base, secretos y respaldos. El servidor, PostgreSQL y el servicio se instalan nuevos; los registros
    # viejos se quedan en su carpeta; master.json se escribe al final, solo si todo salió bien.
    & robocopy.exe $OldDataDir $DataDir /E /R:2 /W:1 /NP /NFL /NDL /NJH /NJS `
        /XD (Join-Path $OldDataDir 'server') (Join-Path $OldDataDir 'service') (Join-Path $OldDataDir 'pgsql') (Join-Path $OldDataDir 'logs') `
        /XF $OldState (Join-Path $OldDataDir 'db\postmaster.pid')
    if ($LASTEXITCODE -ge 8) { throw "No se pudieron copiar los datos de $OldDataDir (robocopy $LASTEXITCODE)" }
    # Usuario y base pasan a llamarse ivystock (se renombran en el paso 1); la carpeta de datos es la nueva.
    (Get-Content $envFile) | Where-Object { $_ -notmatch '^INVENTRA_HOME=' } |
        ForEach-Object { $_ -creplace '://inventra:', '://ivystock:' -creplace '/inventra\?', '/ivystock?' } |
        Set-Content $envFile -Encoding Ascii
}

# Se revisan los dos puertos elegidos antes de tocar nada.
if ($NewApiPort -and $NewApiPort -eq $NewPgPort) { throw 'El servidor y la base de datos necesitan puertos distintos.' }
# Un puerto que no cambia no se revisa: ya lo usa la propia Ivystock.
$confFile = Join-Path $Paths.Db 'postgresql.conf'
$currentApi = if (Test-Path $envFile) { [int](Read-Env $envFile).PORT } else { 0 }
$currentPg = if (Test-Path $confFile) { [int]((Select-String $confFile -Pattern '^port = (\d+)' | Select-Object -Last 1).Matches[0].Groups[1].Value) } else { 0 }
if ($NewApiPort -and $NewApiPort -ne $currentApi) { Assert-ChosenPort $NewApiPort 'el servidor' }
if ($NewPgPort -and $NewPgPort -ne $currentPg) { Assert-ChosenPort $NewPgPort 'la base de datos' }

$pgBin = Join-Path $Paths.Pg 'bin'
$state = if (Test-Path $Paths.State) { Get-Content $Paths.State -Raw | ConvertFrom-Json } elseif ($Migrating) { Get-Content $OldState -Raw | ConvertFrom-Json } else { $null }

# ---------- 1. PostgreSQL propio ----------
if (-not (Test-Path (Join-Path $pgBin 'postgres.exe'))) {
    Step 'Copiando PostgreSQL de Ivystock'
    Copy-Item (Join-Path $ResourceDir 'pgsql') $Paths.Pg -Recurse -Force
}

if (-not (Test-Path (Join-Path $Paths.Db 'PG_VERSION'))) {
    Step 'Creando la base de datos'
    $pgPort = Get-FreePort $PortRules.defaults.db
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

$pgService = Get-Service IvystockDB -ErrorAction SilentlyContinue
& (Join-Path $pgBin 'pg_isready.exe') -h 127.0.0.1 -p $pgPort -q
$pgRunning = $LASTEXITCODE -eq 0
$oldPgPort = $pgPort
if ($NewPgPort -and $NewPgPort -ne $pgPort) {
    $pgPort = $NewPgPort
} elseif (-not $pgRunning -and (Test-PortInUse $pgPort)) {
    # Otro programa tomó el puerto de la base mientras estaba apagada: se usa el siguiente libre.
    $pgPort = Get-NextPort $pgPort $PortRules.defaults.db
    Write-Warning "El puerto $oldPgPort de la base de datos está ocupado: se usa el $pgPort"
}
if ($pgPort -ne $oldPgPort) {
    if (-not $NoServices) {
        if (Get-Service IvystockServer -ErrorAction SilentlyContinue) { Stop-Service IvystockServer -Force }
        if ($pgService -and $pgService.Status -eq 'Running') { Stop-Service IvystockDB -Force }
    } elseif ($pgRunning) {
        Invoke-Checked (Join-Path $pgBin 'pg_ctl.exe') @('stop', '-D', $Paths.Db, '-w')
    }
    Step "La base de datos pasa al puerto $pgPort"
    Add-Content (Join-Path $Paths.Db 'postgresql.conf') "`nport = $pgPort`n"
    $pgRunning = $false
}
if ($NoServices) {
    if (-not $pgRunning) {
        Step "Arrancando PostgreSQL en el puerto $pgPort (sin servicio)"
        Invoke-Checked (Join-Path $pgBin 'pg_ctl.exe') @('start', '-D', $Paths.Db, '-l', (Join-Path $Paths.Logs 'postgres.log'), '-w')
    }
} else {
    if (-not $pgService) {
        Step 'Registrando el servicio IvystockDB'
        Invoke-Checked icacls.exe @($DataDir, '/grant', '*S-1-5-20:(OI)(CI)M') | Out-Null
        Invoke-Checked (Join-Path $pgBin 'pg_ctl.exe') @('register', '-N', 'IvystockDB', '-D', $Paths.Db, '-S', 'auto', '-U', 'NT AUTHORITY\NetworkService')
    }
    if ((Get-Service IvystockDB).Status -ne 'Running') { Start-Service IvystockDB }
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

if ($Migrating) {
    Step 'La base de datos y su usuario pasan a llamarse ivystock'
    if (Invoke-Psql "SELECT 1 FROM pg_database WHERE datname = 'inventra'") { Invoke-Psql 'ALTER DATABASE inventra RENAME TO ivystock' | Out-Null }
    if (Invoke-Psql "SELECT 1 FROM pg_roles WHERE rolname = 'inventra'") { Invoke-Psql 'ALTER ROLE inventra RENAME TO ivystock' | Out-Null }
    # Se vuelve a fijar la misma clave: renombrar un usuario puede invalidar su clave guardada.
    $dbPass = [regex]::Match((Read-Env $envFile).DATABASE_URL, '^postgresql://[^:]+:([^@]+)@').Groups[1].Value
    if (-not $dbPass) { throw 'No se encontró la clave de la base de datos en server.env' }
    Invoke-Psql "ALTER ROLE ivystock PASSWORD '$dbPass'" | Out-Null
}

# ---------- 2. Configuración del servidor (una sola vez) ----------
if (-not (Test-Path $envFile)) {
    Step 'Creando usuario de base de datos y configuración'
    $dbPass = New-Secret
    if (-not (Invoke-Psql "SELECT 1 FROM pg_roles WHERE rolname = 'ivystock'")) {
        Invoke-Psql "CREATE ROLE ivystock LOGIN PASSWORD '$dbPass'" | Out-Null
    } else {
        Invoke-Psql "ALTER ROLE ivystock PASSWORD '$dbPass'" | Out-Null
    }
    if (-not (Invoke-Psql "SELECT 1 FROM pg_database WHERE datname = 'ivystock'")) {
        Invoke-Psql 'CREATE DATABASE ivystock OWNER ivystock' | Out-Null
    }
    $apiPort = if ($state) { $state.apiPort } else { Get-FreePort $PortRules.defaults.api }
    @(
        "DATABASE_URL=`"postgresql://ivystock:$dbPass@127.0.0.1:$pgPort/ivystock?schema=public`""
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
# El servidor usa esta carpeta para guardar un puerto nuevo si el suyo queda ocupado (ports.js).
if (-not (Select-String -Path $envFile -Pattern '^IVYSTOCK_HOME=' -Quiet)) {
    Add-Content $envFile "IVYSTOCK_HOME=`"$DataDir`"" -Encoding Ascii
}
$envVars = Read-Env $envFile
if ($envVars.DATABASE_URL -notmatch "@127\.0\.0\.1:$pgPort/") {
    Set-EnvLine $envFile 'DATABASE_URL' ('"' + ($envVars.DATABASE_URL -replace '@127\.0\.0\.1:\d+/', "@127.0.0.1:$pgPort/") + '"')
}
if ($NewApiPort -and $NewApiPort -ne [int]$envVars.PORT) {
    Set-EnvLine $envFile 'PORT' $NewApiPort
    Step "El servidor pasa al puerto $NewApiPort"
}
$envVars = Read-Env $envFile
$apiPort = [int]$envVars.PORT

# ---------- 3. Versión del servidor ----------
# Al pasar del nombre anterior no hay versión previa a la cual volver aquí: la vuelta atrás es la carpeta vieja.
$current = if ($state -and -not $Migrating) { $state.version } else { $null }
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
$serviceExe = Join-Path $Paths.Service 'IvystockServer.exe'
function Set-ServerVersion([string]$Dir) {
    Copy-Item (Join-Path $ResourceDir 'winsw\IvystockServer.exe') $serviceExe -Force -ErrorAction SilentlyContinue
    @"
<service>
  <id>IvystockServer</id>
  <name>Ivystock Servidor</name>
  <description>Servidor de Ivystock para las cajas del local.</description>
  <executable>$Dir\node\node.exe</executable>
  <arguments>src\server.js</arguments>
  <workingdirectory>$Dir\app</workingdirectory>
  <startmode>Automatic</startmode>
  <onfailure action="restart" delay="5 sec"/>
  <resetfailure>1 hour</resetfailure>
  <logpath>$($Paths.Logs)</logpath>
  <log mode="roll-by-size"><sizeThreshold>10240</sizeThreshold><keepFiles>5</keepFiles></log>
</service>
"@ | Set-Content (Join-Path $Paths.Service 'IvystockServer.xml') -Encoding UTF8
}

function Start-Server([string]$Dir) {
    if ($NoServices) {
        $script:serverProcess = Start-Process (Join-Path $Dir 'node\node.exe') -ArgumentList 'src\server.js' -WorkingDirectory (Join-Path $Dir 'app') -PassThru -WindowStyle Hidden
        return
    }
    Set-ServerVersion $Dir
    if (-not (Get-Service IvystockServer -ErrorAction SilentlyContinue)) { Invoke-Checked $serviceExe @('install') }
    Start-Service IvystockServer
}

function Stop-Server {
    if ($NoServices) { if ($script:serverProcess) { Stop-Process $script:serverProcess -Force -ErrorAction SilentlyContinue }; return }
    if (Get-Service IvystockServer -ErrorAction SilentlyContinue) { Stop-Service IvystockServer -Force }
}

$backup = $null
if ($current -and $current -ne $Version) {
    Step "Respaldando la base de datos antes de actualizar de $current a $Version"
    $backup = Join-Path $Paths.Backups ("antes-de-$Version-" + (Get-Date -Format 'yyyyMMdd-HHmmss') + '.dump')
    Invoke-DbTool $pgDump @('-d', 'ivystock', '-F', 'c', '-f', $backup)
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
    Invoke-DbTool $pgRestore @('-d', 'ivystock', '--clean', '--if-exists', '--single-transaction', $backup)
    Start-Server (Join-Path $Paths.Servers $current)
    $alive = if (Test-Health) { 'funcionando' } else { 'SIN RESPONDER: revisa los registros' }
    throw "Actualización revertida a $current ($alive). Respaldo: $backup. Detalle: $failure"
}

if (-not $NoServices) {
    # La regla es para el programa del servidor y no para un puerto: si el servidor cambia de puerto
    # porque el suyo quedó ocupado, las cajas lo siguen encontrando sin tocar el firewall.
    Step 'Permitiendo el servidor en el firewall (redes privadas)'
    & netsh.exe advfirewall firewall delete rule name="Ivystock Servidor" | Out-Null
    Invoke-Checked netsh.exe @('advfirewall', 'firewall', 'add', 'rule', 'name=Ivystock Servidor', 'dir=in', 'action=allow', 'protocol=TCP', "program=$node", 'profile=private,domain') | Out-Null
}

# Se conservan la versión actual y la anterior, y los 5 respaldos de actualización más recientes
# (los que se hacen desde la app se manejan allí).
Get-ChildItem $Paths.Servers -Directory | Where-Object { $_.Name -notin @($Version, $current) } | Remove-Item -Recurse -Force
Get-ChildItem $Paths.Backups -Filter 'antes-de-*.dump' | Where-Object Name -notlike 'antes-de-restaurar-*' | Sort-Object LastWriteTime -Descending | Select-Object -Skip 5 | Remove-Item -Force

[ordered]@{ version = $Version; previousVersion = $current; apiPort = $apiPort; pgPort = $pgPort; updatedAt = (Get-Date).ToString('o') } |
    ConvertTo-Json | Set-Content $Paths.State -Encoding UTF8

if ($Migrating) {
    $Migrating = $false
    if (-not $NoServices) {
        # Ya funciona con el nombre nuevo: se quitan los servicios y reglas del nombre anterior.
        # Sus datos quedan en la carpeta vieja como respaldo.
        foreach ($s in 'InventraServer', 'InventraDB') { if (Get-Service $s -ErrorAction SilentlyContinue) { & sc.exe delete $s | Out-Null } }
        foreach ($rule in 'Inventra Servidor', 'Inventra Descubrimiento', 'Inventra App') {
            & netsh.exe advfirewall firewall delete rule name="$rule" | Out-Null
        }
    }
    Step "Datos anteriores copiados. La carpeta $OldDataDir queda como respaldo."
}
Step "Listo: Ivystock $Version escuchando en el puerto $apiPort"
Stop-Transcript | Out-Null
# Éxito explícito: el código de salida no debe depender del último comando externo (p. ej. netsh).
exit 0
