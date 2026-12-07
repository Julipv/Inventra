; Pasos extra del instalador de Inventra (Tauri NSIS installerHooks).
; Los datos en C:\ProgramData\Inventra nunca se borran al actualizar. Al desinstalar solo se borran si la
; persona marca "Borrar los datos de la aplicación" y lo confirma.

!macro NSIS_HOOK_POSTINSTALL
  ; Las cajas encuentran la Master por anuncios UDP en la red local.
  nsExec::Exec 'netsh advfirewall firewall delete rule name="Inventra Descubrimiento"'
  nsExec::Exec 'netsh advfirewall firewall add rule name="Inventra Descubrimiento" dir=in action=allow protocol=UDP localport=41234 profile=private,domain'
  ; Regla a nombre del programa: Windows no le pregunta al cajero si permite el acceso a la red.
  nsExec::Exec 'netsh advfirewall firewall delete rule name="Inventra App"'
  nsExec::Exec 'netsh advfirewall firewall add rule name="Inventra App" dir=in action=allow program="$INSTDIR\${MAINBINARYNAME}.exe" profile=private,domain'

  ; Si esta PC ya es la Master, se actualiza su servidor: respaldo, migraciones,
  ; verificación y vuelta atrás automática si algo falla.
  ReadEnvStr $0 PROGRAMDATA
  IfFileExists "$0\Inventra\master.json" 0 inventra_no_master
    DetailPrint "Actualizando el servidor de Inventra (con respaldo de la base de datos)..."
    nsExec::ExecToLog 'powershell.exe -NoProfile -ExecutionPolicy Bypass -File "$INSTDIR\resources\server\provision-master.ps1" -ResourceDir "$INSTDIR\resources\server"'
    Pop $1
    StrCmp $1 "0" inventra_no_master
      MessageBox MB_ICONEXCLAMATION|MB_OK "No se pudo actualizar el servidor; Inventra volvió a la versión anterior con sus datos intactos.$\r$\nDetalle en $0\Inventra\logs\provision.log"
  inventra_no_master:
!macroend

!macro NSIS_HOOK_PREUNINSTALL
  ; Se quitan servicios y reglas. La base y los respaldos quedan en ProgramData salvo que se pida borrarlos.
  ReadEnvStr $0 PROGRAMDATA
  nsExec::Exec 'sc.exe stop InventraServer'
  IfFileExists "$0\Inventra\service\InventraServer.exe" 0 +2
    nsExec::Exec '"$0\Inventra\service\InventraServer.exe" uninstall'
  nsExec::Exec 'sc.exe stop InventraDB'
  nsExec::Exec 'sc.exe delete InventraDB'
  nsExec::Exec 'netsh advfirewall firewall delete rule name="Inventra Descubrimiento"'
  nsExec::Exec 'netsh advfirewall firewall delete rule name="Inventra Servidor"'
  nsExec::Exec 'netsh advfirewall firewall delete rule name="Inventra App"'
!macroend

!macro NSIS_HOOK_POSTUNINSTALL
  ; Casilla "Borrar los datos de la aplicación" de la plantilla de Tauri (o /DELETEAPPDATA). Nunca al actualizar.
  ${If} $DeleteAppDataCheckboxState = 1
  ${AndIf} $UpdateMode <> 1
    IfSilent inventra_borrar_datos
    MessageBox MB_ICONEXCLAMATION|MB_YESNO|MB_DEFBUTTON2 "Se borrarán la base de datos (ventas, productos, clientes) y los respaldos de Inventra de este PC. No se puede deshacer.$\r$\n$\r$\n¿Borrar todo?" IDYES inventra_borrar_datos
    Goto inventra_fin_datos
    inventra_borrar_datos:
      ; Se cierra cualquier PostgreSQL o servidor de Inventra que siga vivo antes de borrar la carpeta.
      nsExec::Exec 'taskkill /F /T /IM InventraServer.exe'
      nsExec::Exec 'powershell.exe -NoProfile -Command "Get-Process postgres,node -ErrorAction SilentlyContinue | Where-Object { $$_.Path -like \"$$env:ProgramData\Inventra\*\" } | Stop-Process -Force"'
      Sleep 1500
      ReadEnvStr $0 PROGRAMDATA
      RMDir /r "$0\Inventra"
      IfFileExists "$0\Inventra\*.*" 0 inventra_fin_datos
        MessageBox MB_ICONINFORMATION|MB_OK "Algunos archivos estaban en uso y no se borraron. Reinicia el PC y borra la carpeta $0\Inventra."
  ${EndIf}
  inventra_fin_datos:
!macroend
