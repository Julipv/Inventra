# Soporte y mantenimiento

Todo lo de la caja principal (Master) está en `C:\ProgramData\Ivystock`:

| Qué | Dónde |
|---|---|
| Puertos (API y base de datos) | `master.json` (`apiPort`, `pgPort`) |
| Contraseñas generadas | `secrets\` (solo administradores de Windows) |
| Base de datos | `db\` (servicio `IvystockDB`) |
| Servidor | `server\<versión>\` (servicio `IvystockServer`) |
| Respaldos (hechos en la app y antes de actualizar) | `backups\` |
| Registros | `logs\` (`provision.log` = instalación y actualizaciones) |

## Respaldos (desde la app)

En **Administración → Respaldo** (solo administradores), sin PowerShell:

- **Hacer respaldo ahora:** guarda una copia de toda la base en `backups\`. Se puede con el sistema encendido.
- **Guardar copia en…** (en la caja principal): copia un respaldo a otra carpeta o a una memoria USB. Hazlo seguido:
  si el equipo se daña, esa copia es la que salva la información.
- **Restaurar:** pide escribir RESTAURAR para confirmar. Antes guarda solo un respaldo del estado actual
  ("Antes de restaurar"); la restauración es en una sola transacción, así que si falla, los datos quedan como estaban.

**Respaldo automático:** desactivado por defecto; se puede poner cada semana, cada 15 días o cada mes, guardando los
últimos N (4 por defecto, se borra el automático más viejo). Lo hace el servidor de la caja principal, que revisa al
arrancar y cada 3 horas. La configuración queda en `backupsutomatico.json`. Además, el instalador hace uno antes de
cada actualización (guarda los 5 últimos). Los hechos con el botón nunca se borran solos.
Al entrar, administradores y supervisores ven en el inicio un aviso con la opción elegida y la fecha del último
respaldo; si está desactivado, el aviso sale en amarillo y no se puede cerrar.

### Restaurar un archivo traído de otro PC (técnico)

Para cambiar la Master de PC: copia el `.dump` a `C:\ProgramData\Ivystockackups` del PC nuevo y restáuralo
desde la app. Si la app no abre, en PowerShell **como administrador** (reemplaza todos los datos actuales):

```powershell
$port = (Get-Content C:\ProgramData\Ivystock\master.json | ConvertFrom-Json).pgPort
$env:PGPASSWORD = Get-Content C:\ProgramData\Ivystock\secrets\postgres.pw
Stop-Service IvystockServer
& "C:\ProgramData\Ivystock\pgsqlin\pg_restore.exe" -h 127.0.0.1 -p $port -U postgres -d ivystock --clean --if-exists --single-transaction respaldo.dump
Start-Service IvystockServer
```

## Actualizar, desinstalar, cambiar de equipo

- **Actualizar:** cierra Ivystock y ejecuta el instalador nuevo, primero en la Master. Respalda solo y, si algo
  falla, vuelve a la versión anterior con los datos intactos.
- **Desinstalar:** quita la app, los servicios y las reglas de firewall. **Los datos quedan** en
  `C:\ProgramData\Ivystock`; reinstalar los vuelve a usar.
- **Cambiar la Master de PC:** saca un respaldo, instala Ivystock en el PC nuevo como *Caja principal* con los
  mismos datos de empresa, restaura el respaldo y vuelve a conectar las cajas secundarias.

## Recuperar un administrador

Si ningún administrador puede entrar. Se hace **en la caja principal**, con PowerShell **como administrador de
Windows** (sin ese permiso no funciona, y así nadie más puede usarlo):

```powershell
& "C:\Program Files\Ivystock\resources\server\reset-admin.ps1"
```

Muestra los administradores, pide el usuario y la contraseña nueva (de 8 a 72 caracteres). La cuenta queda activa
y se cierran sus sesiones abiertas.

## Puertos

La caja principal usa tres puertos:

| Puerto | Para qué |
|---|---|
| 47300 (TCP) | Servidor: las cajas se conectan a él |
| 47432 (TCP) | Base de datos: solo dentro del mismo equipo |
| 41234 (UDP) | Búsqueda de cajas en la red local |

Las instalaciones anteriores conservan los suyos (por ejemplo 3000 y 5433). Los puertos en uso se ven en **Red › Esta caja**.

**Si otro programa ocupa el puerto.** Al arrancar, si el puerto del servidor o de la base de datos está ocupado,
Ivystock toma el siguiente libre, lo guarda (`master.json`, `secrets\server.env`, `db\postgresql.conf`) y avisa
en **Red › Esta caja**. No se queda reintentando el puerto ocupado. Las cajas secundarias lo encuentran solas; una
caja configurada a mano necesita la dirección nueva. La regla del firewall es para el programa del servidor, así
que no hay que cambiarla.

**Cambiar puerto a mano.** Un administrador puede hacerlo en **Red › Esta caja › Cambiar puerto**. Pide permiso de
administrador de Windows, revisa que el puerto esté libre y permitido, y reinicia los servicios (unos segundos sin
conexión). Solo hace falta si otro programa necesita justo esos puertos.

**Puertos que Ivystock nunca toma** (ni al elegir uno libre ni a mano). La lista está en
`backend/src/core/network/reserved-ports.json`; la usan el servidor, el instalador y la app. Además se saltan los
rangos que Windows reserva (Hyper-V, WSL, Docker), que muestra `netsh int ipv4 show excludedportrange protocol=tcp`.

| Puertos | Los usa |
|---|---|
| 0–1023 | Puertos del sistema |
| 1433–1434 | SQL Server |
| 1521 | Oracle |
| 2375–2376 | Docker |
| 3000–3010 | Node, React, Rails (desarrollo) |
| 3306 | MySQL / MariaDB |
| 3389 | Escritorio remoto de Windows |
| 4200 | Angular |
| 4369 | Erlang |
| 5000–5001 | Flask, .NET, AirPlay |
| 5037 | Android adb |
| 5173–5174 | Vite |
| 5353 | mDNS |
| 5355 | LLMNR |
| 5432–5440 | PostgreSQL |
| 5500–5501 | Live Server |
| 5601 | Kibana |
| 5672 | RabbitMQ |
| 5900–5910 | VNC |
| 5984 | CouchDB |
| 6379 | Redis |
| 6443 | Kubernetes |
| 7000–7001 | AirPlay, Cassandra, WebLogic |
| 8000–8100 | Proxys y servidores de desarrollo (8080, 8081, 8088...) |
| 8443 | HTTPS alterno |
| 8888 | Jupyter |
| 9000–9100 | PHP-FPM, Portainer, SonarQube, Prometheus (9090) |
| 9200 | Elasticsearch |
| 9229 | Depurador de Node |
| 9300 | Elasticsearch |
| 9418 | git |
| 11211 | Memcached |
| 15672 | RabbitMQ |
| 19000–19002 | Expo |
| 27017–27019 | MongoDB |
| 41234 | Ivystock: descubrimiento de cajas |
| 49152–65535 | Rango dinámico de Windows |

**La búsqueda de cajas no funciona** ("el puerto 41234 está bloqueado"): otro programa lo tiene sin compartir.
Escribe la dirección de la caja principal a mano (se ve en **Red › Esta caja** de la caja principal, por ejemplo
`http://192.168.1.10:47300`).

## Problemas frecuentes

| Problema | Qué hacer |
|---|---|
| Aviso "Tu red está como Pública" | Windows bloquea la conexión entre cajas en redes públicas. En la Master y en cada caja: Configuración → Red e Internet → Wi-Fi (o Ethernet) → tu red → Tipo de perfil de red → **Privada** |
| La caja secundaria no encuentra la Master | Primero revisa que la red no esté como "Pública" (fila de arriba). Revisa que la Master esté encendida y en la misma red. Si el WiFi tiene "aislamiento de clientes", usa **Opciones avanzadas** (dirección + token desde Red → Registro manual) o conecta por cable |
| "Código inválido o vencido" | El código dura 10 minutos y sirve una vez. Genera otro en Red → Conectar caja |
| "Windows protegió su PC" al instalar | **Más información → Ejecutar de todas formas** (el instalador no tiene firma de código) |
| "Abre la caja antes de vender" | Abre la caja en Punto de venta |
| La caja dice "Sin conexión" | Sigue vendiendo. Revisa cable/WiFi y que la Master esté encendida; las ventas se envían solas |
| Ventas sin conexión en conflicto | Un supervisor las revisa en la caja (reintentar o descartar). Suele ser un usuario desactivado o un producto borrado |
| "Diferencias por revisar" en Red | Ventas sin conexión que dejaron stock negativo, precio anterior o producto desactivado. Corrige el inventario y márcalas como revisadas |
| No se pudo preparar la caja principal | Acepta el permiso de administrador. Mira el detalle en `logs\provision.log` |
| "Actualización revertida" | Los datos están intactos en la versión anterior. Envía `logs\provision.log` a soporte |
| Un usuario olvidó su contraseña | El administrador la restablece en **Usuarios** |
| El administrador olvidó su contraseña | Si hay otro administrador, que la restablezca. Si no, ver *Recuperar un administrador* abajo |
| El comprobante no sale en la impresora | Revisa que sea la impresora predeterminada de Windows y que tenga su driver. En el diálogo de impresión elige el tamaño de papel de la impresora |
| La app no abre en un Windows 10 viejo | Vuelve a ejecutar el instalador: trae WebView2 y lo instala si falta |
