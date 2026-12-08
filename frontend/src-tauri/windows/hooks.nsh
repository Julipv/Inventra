; Pasos extra del instalador de Ivystock (Tauri NSIS installerHooks).
; Los datos en C:\ProgramData\Ivystock nunca se borran al actualizar. Al desinstalar solo se borran si la
; persona marca "Borrar los datos de la aplicación" y lo confirma.

!macro NSIS_HOOK_POSTINSTALL
  ; Las cajas encuentran la Master por anuncios UDP en la red local.
  nsExec::Exec 'netsh advfirewall firewall delete rule name="Ivystock Descubrimiento"'
  nsExec::Exec 'netsh advfirewall firewall add rule name="Ivystock Descubrimiento" dir=in action=allow protocol=UDP localport=41234 profile=private,domain'
  ; Regla a nombre del programa: Windows no le pregunta al cajero si permite el acceso a la red.
  nsExec::Exec 'netsh advfirewall firewall delete rule name="Ivystock App"'
  nsExec::Exec 'netsh advfirewall firewall add rule name="Ivystock App" dir=in action=allow program="$INSTDIR\${MAINBINARYNAME}.exe" profile=private,domain'

  ; Si esta PC ya es la Master, se actualiza su servidor: respaldo, migraciones,
  ; verificación y vuelta atrás automática si algo falla.
  ; Si era la caja principal con el nombre anterior del programa (Inventra), el mismo script copia sus
  ; datos a Ivystock; si algo falla, deja el programa anterior funcionando como estaba.
  ReadEnvStr $0 PROGRAMDATA
  StrCpy $1 "0"
  IfFileExists "$0\Ivystock\master.json" ivystock_provision
  IfFileExists "$0\Inventra\master.json" ivystock_provision ivystock_no_master
  ivystock_provision:
    DetailPrint "Actualizando el servidor de Ivystock (con respaldo de la base de datos)..."
    nsExec::ExecToLog 'powershell.exe -NoProfile -ExecutionPolicy Bypass -File "$INSTDIR\resources\server\provision-master.ps1" -ResourceDir "$INSTDIR\resources\server"'
    Pop $1
    StrCmp $1 "0" ivystock_no_master
      MessageBox MB_ICONEXCLAMATION|MB_OK "No se pudo actualizar el servidor. Los datos están intactos y la versión anterior sigue funcionando.$\r$\nDetalle en $0\Ivystock\logs\provision.log"
  ivystock_no_master:

  ; El programa con el nombre anterior (Inventra) se desinstala sin borrar sus datos, y solo si el paso
  ; anterior salió bien. Su desinstalador quita también sus servicios y sus reglas del firewall.
  StrCmp $1 "0" 0 ivystock_sin_anterior
  ReadRegStr $2 HKLM "Software\Microsoft\Windows\CurrentVersion\Uninstall\Inventra" "InstallLocation"
  StrCmp $2 "" ivystock_sin_anterior
    nsis_tauri_utils::StrReplace "$2" "$\"" ""
    Pop $2
    IfFileExists "$2\uninstall.exe" 0 ivystock_sin_anterior
      DetailPrint "Quitando el programa anterior (Inventra); sus datos se conservan..."
      ExecWait '"$2\uninstall.exe" /S _?=$2'
      Delete "$2\uninstall.exe"
      RMDir "$2"
  ivystock_sin_anterior:
!macroend

!macro NSIS_HOOK_PREUNINSTALL
  ; Se quitan servicios y reglas. La base y los respaldos quedan en ProgramData salvo que se pida borrarlos.
  ReadEnvStr $0 PROGRAMDATA
  nsExec::Exec 'sc.exe stop IvystockServer'
  IfFileExists "$0\Ivystock\service\IvystockServer.exe" 0 +2
    nsExec::Exec '"$0\Ivystock\service\IvystockServer.exe" uninstall'
  nsExec::Exec 'sc.exe stop IvystockDB'
  nsExec::Exec 'sc.exe delete IvystockDB'
  nsExec::Exec 'netsh advfirewall firewall delete rule name="Ivystock Descubrimiento"'
  nsExec::Exec 'netsh advfirewall firewall delete rule name="Ivystock Servidor"'
  nsExec::Exec 'netsh advfirewall firewall delete rule name="Ivystock App"'
!macroend

!macro NSIS_HOOK_POSTUNINSTALL
  ; Casilla "Borrar los datos de la aplicación" de la plantilla de Tauri (o /DELETEAPPDATA). Nunca al actualizar.
  ${If} $DeleteAppDataCheckboxState = 1
  ${AndIf} $UpdateMode <> 1
    IfSilent ivystock_borrar_datos
    MessageBox MB_ICONEXCLAMATION|MB_YESNO|MB_DEFBUTTON2 "Se borrarán la base de datos (ventas, productos, clientes) y los respaldos de Ivystock de este PC. No se puede deshacer.$\r$\n$\r$\n¿Borrar todo?" IDYES ivystock_borrar_datos
    Goto ivystock_fin_datos
    ivystock_borrar_datos:
      ; También la copia de la versión con el nombre anterior (Inventra): si quedara, el siguiente
      ; instalador la tomaría como datos existentes y volvería a aparecer la empresa borrada.
      nsExec::Exec 'sc.exe stop InventraServer'
      nsExec::Exec 'sc.exe stop InventraDB'
      Sleep 2000
      nsExec::Exec 'sc.exe delete InventraServer'
      nsExec::Exec 'sc.exe delete InventraDB'
      nsExec::Exec 'netsh advfirewall firewall delete rule name="Inventra Descubrimiento"'
      nsExec::Exec 'netsh advfirewall firewall delete rule name="Inventra Servidor"'
      nsExec::Exec 'netsh advfirewall firewall delete rule name="Inventra App"'
      ; Se cierra todo proceso que corra desde esas carpetas (PostgreSQL, servidor, WinSW), con reintentos.
      nsExec::Exec 'taskkill /F /T /IM IvystockServer.exe'
      nsExec::Exec 'taskkill /F /T /IM InventraServer.exe'
      nsExec::Exec 'powershell.exe -NoProfile -ExecutionPolicy Bypass -Command "$$d = @(\"$$env:ProgramData\Ivystock\*\", \"$$env:ProgramData\Inventra\*\"); for ($$i = 0; $$i -lt 10; $$i++) { $$p = @(Get-CimInstance Win32_Process | Where-Object { $$x = $$_.ExecutablePath; $$x -and ($$d | Where-Object { $$x -like $$_ }) }); if (-not $$p) { break }; $$p | ForEach-Object { Stop-Process -Id $$_.ProcessId -Force -ErrorAction SilentlyContinue }; Start-Sleep 1 }"'
      ReadEnvStr $0 PROGRAMDATA
      RMDir /r "$0\Ivystock"
      RMDir /r "$0\Inventra"
      IfFileExists "$0\Ivystock\*.*" ivystock_datos_bloqueados
      IfFileExists "$0\Inventra\*.*" ivystock_datos_bloqueados ivystock_fin_datos
      ivystock_datos_bloqueados:
        RMDir /r /REBOOTOK "$0\Ivystock"
        RMDir /r /REBOOTOK "$0\Inventra"
        MessageBox MB_ICONINFORMATION|MB_OK "Algunos archivos estaban en uso. Se terminarán de borrar al reiniciar el PC."
  ${EndIf}
  ivystock_fin_datos:
!macroend
