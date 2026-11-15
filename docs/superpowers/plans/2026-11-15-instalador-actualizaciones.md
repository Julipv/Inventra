# Instalador y actualizaciones — Plan

> Ejecutar con superpowers:executing-plans. Spec: `docs/superpowers/specs/2026-11-15-instalador-actualizaciones-design.md`

## Review Focus
- PC con otro PostgreSQL en 5432 → Inventra usa su propio puerto y no lo toca.
- Volver a ejecutar el aprovisionamiento → no borra datos ni duplica servicios.
- Migración que falla en una actualización → se restaura el respaldo y vuelve la versión anterior.
- Desinstalar → servicios fuera, datos en ProgramData intactos.
- Rutas con espacios (`C:\Program Files\Inventra`) en todos los comandos.

### Task 1: Runtime y build
`scripts/windows/build-installer.ps1`, `scripts/windows/runtime.lock.json`: descargar Node 22 (verificado con SHASUMS256), PostgreSQL 16 binarios y WinSW (hash fijado en el lock la primera vez), recortar Postgres, armar `frontend/src-tauri/resources/server` (backend con dependencias de producción + prisma CLI + motores).

### Task 2: Aprovisionamiento de la Master
`scripts/windows/provision-master.ps1` (se empaca en resources): instalar/actualizar con respaldo y reversión. Verificación no invasiva: ejecutar las partes de base de datos y servidor en una carpeta temporal sin crear servicios (`-DryServices`).

### Task 3: App
Comando Tauri `provision_master` (eleva con UAC, espera, lee `master.json`); el paso Master del asistente lo usa y guarda `apiBaseUrl`. Updater: plugin, clave pública en config, aviso de actualización en el encabezado.

### Task 4: Instalador con logo
Imágenes BMP de encabezado y barra lateral generadas desde el logo (System.Drawing), `nsis` en español, `installerHooks` (firewall, actualización de la Master, desinstalación sin borrar datos), `perMachine`.

### Task 5: Publicar
`docs/publicar-version.md`: generar clave de firma, construir, subir a `inventra-releases` con `latest.json`.
