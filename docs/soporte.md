# Soporte y mantenimiento

Todo lo de la caja principal (Master) está en `C:\ProgramData\Inventra`:

| Qué | Dónde |
|---|---|
| Puertos (API y base de datos) | `master.json` (`apiPort`, `pgPort`) |
| Contraseñas generadas | `secrets\` (solo administradores de Windows) |
| Base de datos | `db\` (servicio `InventraDB`) |
| Servidor | `server\<versión>\` (servicio `InventraServer`) |
| Respaldos automáticos (los 5 últimos) | `backups\` |
| Registros | `logs\` (`provision.log` = instalación y actualizaciones) |

## Respaldo manual

En la Master, PowerShell **como administrador**:

```powershell
$port = (Get-Content C:\ProgramData\Inventra\master.json | ConvertFrom-Json).pgPort
$env:PGPASSWORD = Get-Content C:\ProgramData\Inventra\secrets\postgres.pw
& "C:\ProgramData\Inventra\pgsql\bin\pg_dump.exe" -h 127.0.0.1 -p $port -U postgres -d inventra -F c -f respaldo.dump
```

Se puede hacer con el sistema encendido. Guarda `respaldo.dump` fuera del equipo (USB, nube privada).
Recomendado: uno al cierre de cada día.

## Restaurar un respaldo

**Reemplaza todos los datos actuales** por los del archivo. Las cajas secundarias deben estar cerradas.

```powershell
$port = (Get-Content C:\ProgramData\Inventra\master.json | ConvertFrom-Json).pgPort
$env:PGPASSWORD = Get-Content C:\ProgramData\Inventra\secrets\postgres.pw
Stop-Service InventraServer
& "C:\ProgramData\Inventra\pgsql\bin\pg_restore.exe" -h 127.0.0.1 -p $port -U postgres -d inventra --clean --if-exists --single-transaction respaldo.dump
Start-Service InventraServer
```

## Actualizar, desinstalar, cambiar de equipo

- **Actualizar:** cierra Inventra y ejecuta el instalador nuevo, primero en la Master. Respalda solo y, si algo
  falla, vuelve a la versión anterior con los datos intactos.
- **Desinstalar:** quita la app, los servicios y las reglas de firewall. **Los datos quedan** en
  `C:\ProgramData\Inventra`; reinstalar los vuelve a usar.
- **Cambiar la Master de PC:** saca un respaldo, instala Inventra en el PC nuevo como *Caja principal* con los
  mismos datos de empresa, restaura el respaldo y vuelve a conectar las cajas secundarias.

## Recuperar un administrador

Si ningún administrador puede entrar. Se hace **en la caja principal**, con PowerShell **como administrador de
Windows** (sin ese permiso no funciona, y así nadie más puede usarlo):

```powershell
& "C:\Program Files\Inventra\resources\server\reset-admin.ps1"
```

Muestra los administradores, pide el usuario y la contraseña nueva (de 8 a 72 caracteres). La cuenta queda activa
y se cierran sus sesiones abiertas.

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
