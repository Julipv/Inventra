# Instalador todo en uno y actualizaciones seguras

## Por qué
El script actual dependía de winget y del Postgres/Node ya instalados en el PC; en equipos "no vírgenes" chocaba (Postgres con otra contraseña, puerto ocupado, otra versión de Node). Se quiere un instalador profesional con logo, que no dependa de nada del equipo, y actualizaciones que nunca pierdan datos.

## Decisiones aprobadas
- **A: autocontenido y aislado.** El instalador trae su propio Node, su propio PostgreSQL y WinSW (servicios). Nunca usa ni modifica instalaciones existentes.
- **Actualizaciones por GitHub Releases** en un repo público aparte (`inventra-releases`) con instaladores firmados (Tauri updater). El código sigue privado.

## Diseño
1. **Instalador NSIS (Tauri)** por máquina, en español, con logo en encabezado y barra lateral. Agrega la regla de firewall UDP 41234 (descubrimiento) a la app. Al desinstalar quita servicios y reglas, **nunca los datos**.
2. **Elección Master/Secundaria:** primera pantalla del asistente de la app (ya existe). Secundaria: solo empareja. Master: pide permiso de administrador una vez y ejecuta `provision-master.ps1`.
3. **`provision-master.ps1` (idempotente, se adapta al equipo):**
   - Datos en `C:\ProgramData\Inventra\` (`db`, `server\<versión>`, `backups`, `logs`, `server.env`, `master.json`).
   - Puerto libre para Postgres (desde 5433) y para el API (desde 3000); nunca toca el 5432 ajeno.
   - `initdb` con contraseña aleatoria; servicio `InventraDB` (`pg_ctl register`); base `inventra` y usuario propio.
   - Copia el servidor a `server\<versión>`, `prisma migrate deploy`, servicio `InventraServer` (WinSW, reinicio automático) apuntando a esa versión.
   - Regla de firewall TCP del API (perfiles privado y dominio).
   - Escribe `master.json { apiPort, version }`; la app se configura con `http://localhost:<apiPort>`.
4. **Actualización (mismo script en modo actualizar, lanzado por el instalador si existe `master.json`):**
   respaldo `pg_dump` → copiar nueva versión a `server\<nueva>` → detener servicio → migrar → apuntar servicio a la nueva → arrancar → verificar `/health`.
   Si algo falla: restaurar el respaldo, volver a apuntar a la versión anterior y arrancarla. Se conservan las 2 últimas versiones y los 5 últimos respaldos.
5. **Updater de la app:** plugin oficial de Tauri, firma con clave propia (la privada nunca va al repo), endpoint `https://github.com/Julipv/inventra-releases/releases/latest/download/latest.json`. La app avisa y actualiza con un clic.
6. **Build:** `scripts/windows/build-installer.ps1` descarga (con caché y hash) Node, PostgreSQL y WinSW, arma `resources/server` y ejecuta `tauri build`.

## Límites
- Sin certificado de firma de código, Windows SmartScreen avisa la primera vez.
- HTTPS en la red local queda fuera de este alcance.
- Instalador de ~150–200 MB por el runtime incluido.
