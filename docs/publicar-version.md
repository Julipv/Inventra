# Publicar una versión de Ivystock

El instalador se compila en GitHub (Actions, flujo **Instalador**, archivo `.github/workflows/release.yml`) y
se publica en [Releases](https://github.com/Julipv/Ivystock/releases) como `Ivystock-Setup.exe`. El botón de
descarga de la página web siempre baja el release más reciente.

## Cada versión

1. Sube el número de versión en `frontend/src-tauri/tauri.conf.json` (`"version"`), por ejemplo `1.0.1`.
   Tiene que ser mayor que la anterior: el servidor de la caja principal se guarda por versión. Anota los
   cambios en `CHANGELOG.md`.
2. Haz commit, llévalo a `main` y sube la etiqueta con el mismo número:
   ```powershell
   git tag v1.0.1
   git push origin v1.0.1
   ```
3. Espera el release: en la pestaña **Actions** aparece "Instalador" compilando (unos 30–40 minutos la
   primera vez; después menos, por la caché). Al terminar, el release "Ivystock 1.0.1" queda publicado con
   `Ivystock-Setup.exe` y su SHA-256.
4. Pruébalo en un PC o máquina virtual de prueba con datos antes de avisar a las tiendas.

Si la etiqueta no coincide con la versión de `tauri.conf.json`, el flujo se detiene sin publicar nada.
Los releases son inmutables: uno publicado no se puede corregir; un arreglo es una versión nueva (`1.0.2`).

### Probar una compilación sin publicar

En **Actions > Instalador > Run workflow**, deja la etiqueta vacía: el instalador queda para descargar en
la página de esa ejecución (*Artifacts*, 14 días) y no se publica ningún release.

### Compilar en tu PC

Con Node 22, Rust y las dependencias instaladas (`npm ci` en `backend` y en `frontend`), en la raíz del proyecto:
```powershell
powershell -ExecutionPolicy Bypass -File scripts\windows\build-installer.ps1
```
Resultado: `frontend\src-tauri\target\release\bundle\nsis\Ivystock_<versión>_x64-setup.exe`.

## Cómo actualiza el cliente

Cierra Ivystock en cada caja y ejecuta el instalador nuevo encima del anterior. Empezar por la **caja principal**.

- **Caja secundaria:** se reemplaza la app; sus ventas pendientes y su configuración se conservan.
- **Caja principal:** antes de cambiar nada se respalda la base de datos en `C:\ProgramData\Ivystock\backups`
  (se guardan los 5 más recientes); luego se aplican las migraciones y se verifica que el servidor responda. Si
  algo falla, se restaura el respaldo, vuelve la versión anterior y el instalador lo avisa. Registro en
  `C:\ProgramData\Ivystock\logs\provision.log`.

## Reglas para no perder datos

- Las migraciones solo **agregan**. Para quitar o renombrar una columna: primero agrega la nueva y copia los datos
  en una versión; elimina la vieja en una versión posterior.
- Actualizar nunca borra `C:\ProgramData\Ivystock`. Al desinstalar, los datos solo se borran si la persona marca
  "Borrar los datos de la aplicación" y confirma el segundo aviso.
- PostgreSQL queda fijo en la versión 16: cambiar de versión mayor requiere un proceso de migración aparte.

## Pendiente

Actualizaciones automáticas (la app avisa y se instala con un clic) y licencias por tienda.
