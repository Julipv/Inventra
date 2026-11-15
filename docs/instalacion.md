# Guía de instalación de Inventra

Inventra funciona con un equipo principal y, si quieres, varias cajas más en la misma red:

- **Caja principal (Master):** guarda todos los datos. Aquí se instalan la base de datos
  (PostgreSQL) y el servidor de Inventra. Debe estar encendida mientras se vende.
- **Cajas secundarias:** otros computadores de la tienda que se conectan a la principal por
  la red local (Wi-Fi o cable).

Todo lo que sigue es para Windows 10 u 11.

---

## Instalación rápida de la Master (recomendada)

1. Copia `inventra-master.zip` al PC que será la Master y descomprímelo en una carpeta fija, por ejemplo `C:\Inventra` (no lo muevas después).
2. Haz doble clic en **`Instalar Inventra Master.cmd`** y acepta el permiso de administrador.
3. Espera a que termine: al final muestra la IP de la Master para conectar las cajas.
4. Instala la app (`Inventra_1.1.0_x64-setup.exe`) y en el primer arranque elige **Caja principal**.

Para generar el paquete (solo quien desarrolla): `powershell -ExecutionPolicy Bypass -File scripts\windows\package-master.ps1` crea `dist\inventra-master.zip`.

## 1. Instalar la caja principal

1. Copia la carpeta de Inventra en el equipo principal, por ejemplo en `C:\Inventra`.
   Si después la mueves, vuelve a ejecutar el instalador desde la nueva ubicación.
2. Abre PowerShell como administrador: menú Inicio, escribe `PowerShell`, clic derecho en
   **Windows PowerShell** y elige **Ejecutar como administrador**.
3. Entra a la carpeta:

   ```powershell
   cd C:\Inventra
   ```

4. (Opcional) Haz una simulación. Muestra lo que haría sin instalar ni cambiar nada:

   ```powershell
   powershell -ExecutionPolicy Bypass -File scripts\windows\install-master.ps1 -DryRun
   ```

5. Instala:

   ```powershell
   powershell -ExecutionPolicy Bypass -File scripts\windows\install-master.ps1
   ```

El instalador hace esto, y se salta lo que ya esté hecho:

- Instala Node.js y PostgreSQL 16 si faltan.
- Crea el usuario y la base de datos `inventra` con una contraseña al azar.
- Crea el archivo de configuración `backend\.env`. Si ya existe, no lo toca.
- Prepara el servidor y su base de datos (nunca borra datos).
- Hace que el servidor arranque solo cada vez que se enciende Windows, aunque nadie inicie
  sesión, y que vuelva a arrancar si se detiene por un error.
- Abre el puerto 3000 en el firewall, solo para redes privadas.
- Al final muestra la **dirección del servidor**, por ejemplo `http://192.168.1.10:3000`.
  Anótala: la necesitan las cajas secundarias.

Puedes volver a ejecutarlo cuantas veces quieras (por ejemplo, después de actualizar
Inventra); no borra ventas, productos ni configuración.

**Contraseña de PostgreSQL.** Si el instalador instala PostgreSQL, guarda la contraseña del
usuario `postgres` en `C:\ProgramData\Inventra\postgres-superuser.txt`, que solo pueden abrir
los administradores. Sirve para respaldos y soporte; no la compartas.

**Si PostgreSQL ya estaba instalado**, el instalador pide su contraseña:

```powershell
powershell -ExecutionPolicy Bypass -File scripts\windows\install-master.ps1 -PgSuperPassword "la-contraseña-de-postgres"
```

**Comprobar que funciona:** en el equipo principal abre en el navegador
`http://localhost:3000/health`. Debe aparecer:

```json
{"status":"ok","database":"connected"}
```

**Red privada.** Windows solo deja pasar a las cajas si la red está marcada como privada:
Configuración > Red e Internet > Wi-Fi (o Ethernet) > tu red > **Tipo de perfil de red: Privada**.

**Consejo:** pide en el router (o a quien te instaló internet) que la caja principal tenga
siempre la misma IP ("reserva DHCP"). Así las cajas no pierden la conexión.

---

## 2. Instalar la app en cada equipo

La app se instala con un archivo `.msi`. Quien prepara Inventra lo genera en la carpeta
`frontend` con:

```powershell
npm run tauri build
```

El archivo queda en `frontend\src-tauri\target\release\bundle\msi\`. Para generarlo hacen
falta Rust y Microsoft C++ Build Tools en ese computador.

En cada equipo (incluida la caja principal) haz doble clic en el `.msi` y sigue los pasos.

- **En la caja principal**, al abrir la app por primera vez elige **Caja principal** y crea tu
  empresa y tu usuario administrador.
- **En las cajas secundarias**, primero registra la caja (siguiente sección).

---

## 3. Registrar una caja secundaria

1. En la caja principal, entra con tu usuario administrador o supervisor.
2. Ve a **Red** y pulsa **Registrar caja**. Escribe un nombre (por ejemplo "Caja 2") y pulsa
   **Registrar**.
3. Aparece el **token** de la caja. **Solo se muestra una vez**: pulsa **Copiar** y guárdalo
   para el siguiente paso.
4. En la caja secundaria abre la app y elige **Caja secundaria**. Escribe:
   - **Dirección de la caja principal:** la dirección que mostró el instalador, por ejemplo
     `http://192.168.1.10:3000`.
   - **Token de la caja:** el token que copiaste.
5. Pulsa **Conectar**.

Si perdiste el token, en **Red** pulsa **Nuevo token** en la fila de esa caja. El token anterior
deja de funcionar.

---

## 4. Probar con dos computadores

1. **Busca la IP de la caja principal.** El instalador la muestra al final. También puedes
   abrir PowerShell en la caja principal y escribir `ipconfig`: es la línea
   **Dirección IPv4** del adaptador Wi-Fi o Ethernet (algo como `192.168.1.10`).
2. **Desde el otro computador**, conectado a la misma red, abre el navegador y entra a
   `http://192.168.1.10:3000/health` (con tu IP). Debe aparecer:

   ```json
   {"status":"ok","database":"connected"}
   ```

3. Si aparece `"database":"disconnected"`, el servidor funciona pero PostgreSQL no: reinicia la
   caja principal. Si la página no carga, revisa "Problemas frecuentes".
4. Haz una venta en la caja secundaria y comprueba en la caja principal que aparece en el
   historial de ventas.

---

## 5. Problemas frecuentes

### La otra caja no llega al servidor (puerto bloqueado)

- Revisa que la red esté como **Privada** (sección 1).
- Comprueba la regla del firewall en PowerShell como administrador:

  ```powershell
  Get-NetFirewallRule -DisplayName "Inventra Backend"
  ```

  Si no aparece, vuelve a ejecutar el instalador.
- Comprueba que el servidor esté encendido: en la caja principal abre
  `http://localhost:3000/health`. Si no carga, arráncalo:

  ```powershell
  Start-ScheduledTask -TaskName "Inventra Backend"
  ```

  Los mensajes del servidor quedan en `backend\logs\backend.log`.
- Algunos antivirus tienen su propio firewall: permite ahí también el puerto 3000.

### La IP de la caja principal cambió

La app de la caja secundaria muestra un error al iniciar. Busca la IP nueva con `ipconfig`
en la caja principal y, en la caja secundaria, pulsa **Cambiar servidor**, escribe la nueva
dirección (por ejemplo `http://192.168.1.15:3000`) y pulsa **Probar y guardar**. Para que no
vuelva a pasar, reserva la IP en el router.

### PowerShell dice que "la ejecución de scripts está deshabilitada"

- Para el instalador usa el comando tal cual aparece en esta guía
  (`powershell -ExecutionPolicy Bypass -File ...`).
- Si el error sale al usar `npm`, escribe `npm.cmd` en su lugar (por ejemplo
  `npm.cmd run tauri build`), o permite los scripts para tu usuario una sola vez:

  ```powershell
  Set-ExecutionPolicy -Scope CurrentUser RemoteSigned
  ```

### El puerto 3000 ya lo usa otro programa

En la primera instalación puedes elegir otro puerto, por ejemplo
`... install-master.ps1 -Port 3100`, y usar `http://<IP>:3100` en las cajas.
