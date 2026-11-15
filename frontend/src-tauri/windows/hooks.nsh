; Pasos extra del instalador de Inventra (Tauri NSIS installerHooks).
; Los datos en C:\ProgramData\Inventra nunca se borran: ni al actualizar ni al desinstalar.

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
  ; Se quitan servicios y reglas; la base de datos y los respaldos quedan en ProgramData.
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
