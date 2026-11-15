@echo off
rem Doble clic: pide permisos de administrador y ejecuta el instalador de la Master.
net session >nul 2>&1
if errorlevel 1 (
  powershell -NoProfile -Command "Start-Process -FilePath '%~f0' -Verb RunAs"
  exit /b
)
rem Funciona junto al script (repo) o en la raiz del paquete (scripts\windows\...).
set "SCRIPT=%~dp0install-master.ps1"
if not exist "%SCRIPT%" set "SCRIPT=%~dp0scripts\windows\install-master.ps1"
powershell -NoProfile -ExecutionPolicy Bypass -File "%SCRIPT%" %*
echo.
pause
