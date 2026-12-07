# Publicar una versión de Inventra

Cómo preparar y entregar una versión nueva. Por ahora el instalador no se publica en Releases: se entrega
directamente a cada tienda (enlace de descarga, USB). Cualquiera puede compilarlo desde el código.

## Cada versión

1. Sube el número de versión en `frontend/src-tauri/tauri.conf.json` (`"version"`), por ejemplo `1.0.1`.
   Tiene que ser mayor que la anterior: el servidor de la caja principal se guarda por versión.
2. Construye el instalador (PowerShell, en la raíz del proyecto):
   ```powershell
   powershell -ExecutionPolicy Bypass -File scripts\windows\build-installer.ps1
   ```
   Resultado: `frontend\src-tauri\target\release\bundle\nsis\Inventra_1.0.1_x64-setup.exe`.
3. Pruébalo en un PC o máquina virtual de prueba antes de entregarlo.
4. Entrégalo a cada tienda.

## Cómo actualiza el cliente

Cierra Inventra en cada caja y ejecuta el instalador nuevo encima del anterior. Empezar por la **caja principal**.

- **Caja secundaria:** se reemplaza la app; sus ventas pendientes y su configuración se conservan.
- **Caja principal:** antes de cambiar nada se respalda la base de datos en `C:\ProgramData\Inventra\backups`;
  luego se aplican las migraciones y se verifica que el servidor responda. Si algo falla, se restaura el respaldo,
  vuelve la versión anterior y el instalador lo avisa. Registro en `C:\ProgramData\Inventra\logs\provision.log`.

## Reglas para no perder datos

- Las migraciones solo **agregan**. Para quitar o renombrar una columna: primero agrega la nueva y copia los datos
  en una versión; elimina la vieja en una versión posterior.
- El instalador nunca borra `C:\ProgramData\Inventra` (ni al desinstalar).
- PostgreSQL queda fijo en la versión 16: cambiar de versión mayor requiere un proceso de migración aparte.

## Pendiente

Actualizaciones automáticas privadas y licencias por tienda (cada clave sirve en un solo negocio) son el siguiente
proyecto; esconder el instalador por sí solo no evita que se copie.
