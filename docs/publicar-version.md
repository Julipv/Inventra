# Publicar una versión de Inventra

Las cajas buscan actualizaciones en el repositorio público **`Julipv/inventra-releases`** (solo instaladores, nunca código).
Cada instalador va **firmado**: sin la firma correcta ninguna caja lo instala.

## Una sola vez

1. Crea en GitHub el repositorio público vacío `inventra-releases`.
2. La clave de firma está en `%USERPROFILE%\.tauri\inventra-updater.key` (sin contraseña).
   **Haz una copia de seguridad fuera del PC** (USB, gestor de contraseñas). Si se pierde, las cajas instaladas
   no aceptarán más actualizaciones y habría que reinstalarlas a mano. Nunca la subas a ningún repositorio.

## Cada versión

1. Sube el número de versión en `frontend/src-tauri/tauri.conf.json` (`"version"`), por ejemplo `1.2.0`.
2. Construye el instalador firmado (PowerShell, en la raíz del proyecto):
   ```powershell
   $env:TAURI_SIGNING_PRIVATE_KEY = Get-Content "$env:USERPROFILE\.tauri\inventra-updater.key" -Raw
   $env:TAURI_SIGNING_PRIVATE_KEY_PASSWORD = ""
   powershell -ExecutionPolicy Bypass -File scripts\windows\build-installer.ps1
   ```
   Resultado en `frontend\src-tauri\target\release\bundle\nsis\`:
   `Inventra_1.2.0_x64-setup.exe` y `Inventra_1.2.0_x64-setup.exe.sig`.
3. Crea `latest.json` (cambia versión, notas, fecha y pega el contenido del `.sig`):
   ```json
   {
     "version": "1.2.0",
     "notes": "Qué cambió, en palabras del cliente.",
     "pub_date": "2026-11-20T12:00:00Z",
     "platforms": {
       "windows-x86_64": {
         "signature": "<contenido de Inventra_1.2.0_x64-setup.exe.sig>",
         "url": "https://github.com/Julipv/inventra-releases/releases/download/v1.2.0/Inventra_1.2.0_x64-setup.exe"
       }
     }
   }
   ```
4. En `inventra-releases` crea el release `v1.2.0` y adjunta `Inventra_1.2.0_x64-setup.exe` y `latest.json`.
   Las cajas mostrarán **"Actualizar a 1.2.0"** en el encabezado.

## Qué pasa al actualizar

- **Caja secundaria:** se instala la app nueva y se reinicia.
- **Caja principal:** antes de cambiar nada se respalda la base de datos en `C:\ProgramData\Inventra\backups`;
  luego se aplican las migraciones y se verifica que el servidor responda. Si algo falla, se restaura el respaldo
  y vuelve a la versión anterior. Registro en `C:\ProgramData\Inventra\logs\provision.log`.

## Reglas para no perder datos

- Las migraciones solo **agregan**. Para quitar o renombrar una columna: primero agrega la nueva y copia los datos
  en una versión; elimina la vieja en una versión posterior.
- El instalador nunca borra `C:\ProgramData\Inventra` (ni al desinstalar).
- PostgreSQL queda fijo en la versión 16: cambiar de versión mayor requiere un proceso de migración aparte.
