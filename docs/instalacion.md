# Guía de instalación de Inventra

Inventra funciona con **una caja principal (Master)** y, si quieres, **varias cajas secundarias**
en la misma red del local (el mismo router o Wi-Fi).

- **Caja principal (Master):** guarda toda la información (productos, stock, ventas, usuarios).
  Tiene el servidor y la base de datos. Debe estar encendida mientras se trabaja.
- **Caja secundaria:** solo tiene la app. Vende conectada a la Master y, si se cae la red,
  sigue vendiendo y envía las ventas cuando vuelve la conexión.

Necesitas dos archivos:

| Archivo | Para qué |
|---|---|
| `inventra-master.zip` | Instalar el servidor en la caja principal (solo una vez). |
| `Inventra_1.1.0_x64-setup.exe` | La app de Inventra, en **todas** las cajas (principal y secundarias). |

Requisitos de cada PC: Windows 10 u 11 de 64 bits. La Master necesita internet **solo durante la
instalación** (para descargar PostgreSQL y Node).

---

## Parte 1 — Instalar la caja principal (Master)

### 1.1 Antes de empezar
- Elige el PC que hará de Master: el más estable, que no se apague durante el día.
- **Recomendado:** en el router, reserva una **IP fija** para ese PC (se llama "reserva DHCP").
  Así las cajas no pierden la conexión si la IP cambia. Si no sabes hacerlo, pídeselo a quien
  instaló el internet.

### 1.2 Instalar el servidor
1. Copia `inventra-master.zip` al PC y **descomprímelo en una carpeta fija**, por ejemplo
   `C:\Inventra`. No muevas ni borres esa carpeta después.
2. Abre la carpeta y haz **doble clic en `Instalar Inventra Master.cmd`**.
3. Windows pregunta si permites que haga cambios: elige **Sí** (necesita permisos de administrador).
4. Espera. El instalador hace todo solo:
   - instala PostgreSQL 16 y Node si faltan;
   - crea la base de datos `inventra` con contraseñas generadas al azar;
   - crea la configuración del servidor (`backend\.env`);
   - prepara la base de datos (migraciones);
   - deja el servidor **arrancando solo cada vez que se enciende el PC**;
   - abre el puerto 3000 en el firewall **solo para la red privada** del local.
5. Al final verás un resumen con la **IP de la Master** (por ejemplo `192.168.1.4`).
   **Anótala**: la necesitas para conectar las cajas secundarias.
6. Pulsa una tecla para cerrar la ventana.

> La contraseña del administrador de PostgreSQL queda guardada en
> `C:\ProgramData\Inventra\postgres-superuser.txt` (solo la pueden leer los administradores).
> Guárdala en un lugar seguro por si algún día necesitas soporte técnico.

### 1.3 Comprobar que el servidor funciona
Abre el navegador en la Master y entra a: `http://localhost:3000/health`
Debe mostrar: `{"status":"ok","database":"connected"}`

### 1.4 Instalar la app en la Master
1. Ejecuta `Inventra_1.1.0_x64-setup.exe` y sigue el asistente.
2. Abre **Inventra**. En el asistente inicial elige **Caja principal**.
3. Llena **Nombre de la empresa**, **Tu nombre (administrador)**, **Correo**,
   **Contraseña** y **Confirmar contraseña**.
4. Lee y marca la casilla de aceptación de los **Términos y condiciones** y la
   **Política de tratamiento de datos** (obligatoria).
5. Termina el asistente e inicia sesión con el correo y la contraseña que creaste.

> Si la empresa ya existía (por ejemplo, reinstalaste la app), el asistente te ofrece
> **Conectar a la empresa existente**: úsalo y luego inicia sesión.

### 1.5 Dejar lista la empresa
Como administrador, antes de vender:
1. **Empresa:** completa NIT, dirección y teléfono (salen en el comprobante) y define si eres
   **Responsable de IVA** (desactívalo si tu negocio no cobra IVA).
2. **Productos:** crea o revisa los productos, su precio (con IVA incluido) y su tarifa de IVA.
3. **Inventario:** registra las compras para cargar el stock inicial.
4. **Usuarios:** crea los usuarios de los cajeros y supervisores.

### 1.6 Vender en la Master
- El cajero entra al **POS**. La primera vez en el turno pulsa **Abrir caja** e indica el efectivo
  inicial.
- Al terminar el turno: **Cerrar caja**, cuenta el efectivo y la app muestra cuánto debería haber
  y la diferencia.

---

## Parte 2 — Instalar una caja secundaria

### 2.1 En la Master: registrar la caja (lo hace el administrador)
1. En la app de la Master entra a **Red** → **Registrar caja**.
2. Ponle un nombre (por ejemplo "Caja 2") y guarda.
3. La app muestra el **token de la caja** (empieza por `nsk_`). **Solo se muestra una vez**:
   cópialo y tenlo a mano. Si se pierde, en **Red** usa **Nuevo token** para esa caja.

### 2.2 En la caja secundaria
1. Conecta el PC a **la misma red** que la Master (mismo router o Wi-Fi).
2. Comprueba que ve a la Master: abre el navegador y entra a `http://IP-DE-LA-MASTER:3000/health`
   (por ejemplo `http://192.168.1.4:3000/health`). Debe mostrar
   `{"status":"ok","database":"connected"}`. Si no carga, revisa la sección de problemas.
3. Ejecuta `Inventra_1.1.0_x64-setup.exe` y sigue el asistente.
4. Abre **Inventra** y elige **Caja secundaria**.
5. En **Dirección de la caja principal** escribe `http://IP-DE-LA-MASTER:3000`
   (por ejemplo `http://192.168.1.4:3000`).
6. En **Token de la caja** pega el token que copiaste en el paso 2.1.
7. Pulsa **Conectar a la caja principal**. La app valida la dirección y el token.
8. Inicia sesión con un usuario de cajero creado en la Master.

### 2.3 Cómo trabaja la caja secundaria
- Vende igual que la Master.
- **Si se cae la red:** sigue vendiendo. Las ventas quedan guardadas en la caja
  (**Ventas guardadas en esta caja**) y se envían solas cada 30 segundos cuando vuelve la conexión.
- Si alguna venta no se puede aplicar (por ejemplo, ya no hay stock), aparece en **Red** para
  **reintentarla** o **descartarla**.
- Para abrir la app e iniciar sesión, la caja **sí necesita conexión** con la Master.
- Por ahora las ventas de las cajas secundarias **no entran al arqueo de caja**.

---

## Problemas frecuentes

**La caja secundaria no se conecta / "No se puede conectar con la Master"**
- Verifica que la Master esté encendida y que `http://IP-DE-LA-MASTER:3000/health` cargue desde la
  caja secundaria.
- Las dos deben estar en la misma red. La red de Windows de la Master debe estar como **Privada**
  (Configuración → Red e Internet → tu red → Tipo de perfil de red → Privada).
- Algún antivirus puede bloquear el puerto 3000: permite `node.exe` o el puerto 3000.

**Cambió la IP de la Master**
- En la caja secundaria, en la pantalla de arranque pulsa **Cambiar servidor** y escribe la nueva
  dirección (`http://NUEVA-IP:3000`).
- Para que no vuelva a pasar, reserva una IP fija para la Master en el router.

**El servidor no arranca después de reiniciar la Master**
- Revisa el archivo `C:\Inventra\backend\logs\backend.log` (usa la carpeta donde descomprimiste).
- Vuelve a ejecutar `Instalar Inventra Master.cmd`: se puede repetir sin perder datos.

**"La ejecución de scripts está deshabilitada" en PowerShell**
- No pasa con `Instalar Inventra Master.cmd`. Si ejecutas comandos a mano, usa `npm.cmd` en vez de
  `npm`, o ejecuta una vez `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned`.

**Necesito otro puerto**
- Ejecuta el instalador con `-Port 3100` (desde PowerShell como administrador:
  `scripts\windows\install-master.ps1 -Port 3100`) y usa `http://IP:3100` en las cajas.

---

## Copias de seguridad
Haz copias periódicas de la base de datos de la Master (por ejemplo, cada noche):

```powershell
& "C:\Program Files\PostgreSQL\16\bin\pg_dump.exe" -U postgres -d inventra -F c -f "D:\respaldo-inventra.dump"
```

Guarda las copias en otro disco o en la nube. Sin copias, si el PC se daña se pierde la información.

---

## Para quien desarrolla
- Generar el paquete de la Master: `powershell -ExecutionPolicy Bypass -File scripts\windows\package-master.ps1`
  → crea `dist\inventra-master.zip`.
- Generar la app de escritorio: en `frontend`, `npm run tauri build` → instaladores en
  `frontend\src-tauri\target\release\bundle\nsis\` y `...\bundle\msi\`.
- Probar el instalador sin cambiar nada: `scripts\windows\install-master.ps1 -DryRun`.
