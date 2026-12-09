use std::collections::HashMap;
use std::net::UdpSocket;
use std::path::PathBuf;
use std::time::{Duration, Instant};
use tauri::Manager;

const BEACON_PORT: u16 = 41234;

#[derive(serde::Serialize, Clone)]
#[serde(rename_all = "camelCase")]
struct MasterBeacon {
    address: String,
    port: u16,
    master_id: String,
}

#[derive(serde::Deserialize)]
#[serde(rename_all = "camelCase")]
struct BeaconMessage {
    app: String,
    master_id: String,
    port: u16,
}

/// Abre el puerto de anuncios compartiéndolo (SO_REUSEADDR): otra ventana de Ivystock u otro programa
/// que también escuche ahí no impide encontrar la caja principal.
fn bind_beacon() -> std::io::Result<UdpSocket> {
    use socket2::{Domain, Protocol, Socket, Type};
    let socket = Socket::new(Domain::IPV4, Type::DGRAM, Some(Protocol::UDP))?;
    socket.set_reuse_address(true)?;
    socket.bind(&std::net::SocketAddr::from(([0, 0, 0, 0], BEACON_PORT)).into())?;
    Ok(socket.into())
}

/// Escucha los anuncios UDP de la Master en la red local durante `timeout_ms`.
fn listen(timeout_ms: u64) -> Result<Vec<MasterBeacon>, String> {
    let socket = bind_beacon().map_err(|e| {
        format!(
            "No se pudo buscar la caja principal: el puerto {BEACON_PORT} de esta PC está bloqueado por otro programa \
             ({e}). Escribe la dirección de la caja principal a mano (la ves en Red, en la caja principal)."
        )
    })?;
    let deadline = Instant::now() + Duration::from_millis(timeout_ms);
    let mut found: HashMap<String, MasterBeacon> = HashMap::new();
    let mut buf = [0u8; 512];

    while let Some(left) = deadline.checked_duration_since(Instant::now()) {
        socket
            .set_read_timeout(Some(left.max(Duration::from_millis(1))))
            .map_err(|e| e.to_string())?;
        let Ok((len, from)) = socket.recv_from(&mut buf) else { break };
        let Ok(msg) = serde_json::from_slice::<BeaconMessage>(&buf[..len]) else { continue };
        if msg.app != "ivystock" {
            continue;
        }
        // Una Master con varias tarjetas se anuncia varias veces: basta una por identificador.
        found.entry(msg.master_id.clone()).or_insert(MasterBeacon {
            address: from.ip().to_string(),
            port: msg.port,
            master_id: msg.master_id,
        });
    }
    Ok(found.into_values().collect())
}

#[tauri::command]
async fn discover_masters(timeout_ms: u64) -> Result<Vec<MasterBeacon>, String> {
    tauri::async_runtime::spawn_blocking(move || listen(timeout_ms.min(15_000)))
        .await
        .map_err(|e| e.to_string())?
}

/// Nombres de las redes conectadas que Windows tiene como "Pública": ahí el firewall bloquea a Ivystock
/// entre cajas (sus reglas son solo para redes privadas). None si no se puede saber (otro SO, error).
#[tauri::command]
async fn public_networks() -> Option<Vec<String>> {
    if !cfg!(windows) {
        return None;
    }
    tauri::async_runtime::spawn_blocking(|| {
        let mut cmd = std::process::Command::new("powershell.exe");
        cmd.args([
            "-NoProfile",
            "-Command",
            "[Console]::OutputEncoding = [Text.Encoding]::UTF8; \
             Get-NetConnectionProfile | Where-Object NetworkCategory -eq 'Public' | ForEach-Object Name",
        ]);
        #[cfg(windows)]
        {
            use std::os::windows::process::CommandExt;
            cmd.creation_flags(0x0800_0000); // CREATE_NO_WINDOW
        }
        let output = cmd.output().ok().filter(|o| o.status.success())?;
        let names = String::from_utf8_lossy(&output.stdout);
        Some(names.lines().map(str::trim).filter(|l| !l.is_empty()).map(String::from).collect())
    })
    .await
    .ok()
    .flatten()
}

/// Abre Configuración → Red e Internet de Windows. No cambia nada por su cuenta.
#[tauri::command]
fn open_network_settings() -> Result<(), String> {
    // explorer.exe devuelve código 1 aunque abra la ventana: solo importa que arranque.
    std::process::Command::new("explorer.exe")
        .arg("ms-settings:network-status")
        .spawn()
        .map(drop)
        .map_err(|e| e.to_string())
}

/// Pregunta dónde guardar un PDF (diálogo "Guardar como" de Windows) y lo escribe.
/// Devuelve la ruta elegida, o None si la persona cancela.
#[tauri::command]
async fn save_pdf(app: tauri::AppHandle, file_name: String, bytes: Vec<u8>) -> Result<Option<String>, String> {
    use tauri_plugin_dialog::DialogExt;
    let picked = app
        .dialog()
        .file()
        .set_file_name(&file_name)
        .add_filter("PDF", &["pdf"])
        .blocking_save_file();
    let Some(path) = picked.and_then(|p| p.into_path().ok()) else {
        return Ok(None);
    };
    std::fs::write(&path, bytes).map_err(|e| format!("No se pudo guardar el PDF: {e}"))?;
    Ok(Some(path.display().to_string()))
}

/// Copia un respaldo de la caja principal a donde la persona elija (otra carpeta o una memoria USB).
#[tauri::command]
async fn save_backup_copy(app: tauri::AppHandle, name: String) -> Result<Option<String>, String> {
    use tauri_plugin_dialog::DialogExt;
    // Solo un nombre de archivo, nunca una ruta.
    let valid = name.ends_with(".dump")
        && !name.starts_with('.')
        && name.chars().all(|c| c.is_ascii_alphanumeric() || "._-".contains(c));
    if !valid {
        return Err("Nombre de respaldo no válido".into());
    }
    let base = std::env::var_os("PROGRAMDATA").ok_or("No se encontró la carpeta de datos de Windows")?;
    let source = PathBuf::from(base).join("Ivystock").join("backups").join(&name);
    if !source.is_file() {
        return Err("Ese respaldo no está en este computador: abre esta pantalla en la caja principal.".into());
    }
    let picked = app
        .dialog()
        .file()
        .set_file_name(&name)
        .add_filter("Respaldo de Ivystock", &["dump"])
        .blocking_save_file();
    let Some(path) = picked.and_then(|p| p.into_path().ok()) else {
        return Ok(None);
    };
    std::fs::copy(&source, &path).map_err(|e| format!("No se pudo copiar el respaldo: {e}"))?;
    Ok(Some(path.display().to_string()))
}

/// Lee el código de recuperación que el servidor dejó en la carpeta protegida de la caja principal
/// (cuando no hay correo configurado). Windows pide permiso de administrador: esa es la prueba.
#[tauri::command]
async fn read_recovery_code() -> Result<String, String> {
    let base = std::env::var_os("PROGRAMDATA").ok_or("No se encontró la carpeta de datos de Windows")?;
    let source = PathBuf::from(base).join("Ivystock").join("secrets").join("codigo-recuperacion.txt");
    let target = std::env::temp_dir().join(format!("ivystock-codigo-{}.txt", std::process::id()));
    let _ = std::fs::remove_file(&target);
    let (src, dst) = (source.display().to_string().replace('\'', "''"), target.display().to_string().replace('\'', "''"));
    let copy = format!("Copy-Item -LiteralPath ''{src}'' -Destination ''{dst}''");
    let script = format!(
        "Start-Process powershell.exe -Verb RunAs -Wait -WindowStyle Hidden -ArgumentList '-NoProfile','-Command','{copy}'"
    );
    tauri::async_runtime::spawn_blocking(move || {
        let mut cmd = std::process::Command::new("powershell.exe");
        cmd.args(["-NoProfile", "-Command", &script]);
        #[cfg(windows)]
        {
            use std::os::windows::process::CommandExt;
            cmd.creation_flags(0x0800_0000); // CREATE_NO_WINDOW
        }
        let _ = cmd.status();
        let code = std::fs::read_to_string(&target).map_err(|_| "No se dio el permiso o no hay un código pendiente. Pide uno nuevo.".to_string());
        let _ = std::fs::remove_file(&target);
        code.map(|c| c.trim().to_string())
    })
    .await
    .map_err(|e| e.to_string())?
}

/// Abre el Explorador con el archivo seleccionado (p. ej. el PDF recién guardado).
#[tauri::command]
fn reveal_file(path: String) -> Result<(), String> {
    if !std::path::Path::new(&path).is_file() {
        return Err("El archivo ya no existe".into());
    }
    // explorer.exe devuelve código 1 aunque abra la ventana: solo importa que arranque.
    std::process::Command::new("explorer.exe")
        .arg(format!("/select,{path}"))
        .spawn()
        .map(drop)
        .map_err(|e| e.to_string())
}

#[derive(serde::Deserialize, serde::Serialize)]
#[serde(rename_all = "camelCase")]
struct MasterState {
    api_port: u16,
    version: String,
    #[serde(default)]
    pg_port: Option<u16>,
    /// El servidor o la base cambiaron solos de puerto porque el anterior quedó ocupado.
    #[serde(default)]
    api_port_moved_from: Option<u16>,
    #[serde(default)]
    pg_port_moved_from: Option<u16>,
}

/// Lista única de puertos que Ivystock nunca toma (la misma del servidor y del instalador).
const RESERVED_PORTS: &str = include_str!("../../../backend/src/core/network/reserved-ports.json");

#[derive(serde::Deserialize)]
struct PortRange {
    from: u32,
    to: u32,
    #[serde(rename = "use")]
    used_by: String,
}

#[derive(serde::Deserialize)]
struct PortRules {
    reserved: Vec<PortRange>,
}

/// Programa dueño del puerto según la lista, o None si Ivystock puede usarlo.
fn reserved_by(port: u32) -> Option<String> {
    let rules: PortRules = serde_json::from_str(RESERVED_PORTS).ok()?;
    rules.reserved.into_iter().find(|r| (r.from..=r.to).contains(&port)).map(|r| r.used_by)
}

/// Revisa un puerto elegido a mano antes de pedir permiso de administrador.
fn check_chosen_port(port: u32, what: &str) -> Result<(), String> {
    if !(1024..=65535).contains(&port) {
        return Err(format!("El puerto {port} no es válido para {what}: usa uno entre 1024 y 65535."));
    }
    match reserved_by(port) {
        Some(used_by) => Err(format!("El puerto {port} no se puede usar para {what}: está reservado ({used_by}).")),
        None => Ok(()),
    }
}

fn master_state_path() -> PathBuf {
    let base = std::env::var("ProgramData").unwrap_or_else(|_| r"C:\ProgramData".into());
    PathBuf::from(base).join("Ivystock").join("master.json")
}

fn read_master_state() -> Option<MasterState> {
    let text = std::fs::read_to_string(master_state_path()).ok()?;
    // PowerShell escribe UTF-8 con BOM.
    serde_json::from_str(text.trim_start_matches('\u{feff}')).ok()
}

/// Base64 de UTF-16LE: el formato que espera `powershell -EncodedCommand`.
fn encode_ps(script: &str) -> String {
    const ABC: &[u8] = b"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
    let bytes: Vec<u8> = script.encode_utf16().flat_map(u16::to_le_bytes).collect();
    let mut out = String::with_capacity(bytes.len().div_ceil(3) * 4);
    for chunk in bytes.chunks(3) {
        let n = chunk.iter().enumerate().fold(0u32, |acc, (i, b)| acc | (*b as u32) << (16 - 8 * i));
        for i in 0..4 {
            out.push(if i <= chunk.len() { ABC[(n >> (18 - 6 * i) & 63) as usize] as char } else { '=' });
        }
    }
    out
}

/// Tauri entrega rutas "\\?\C:\..." en Windows; PowerShell no ejecuta scripts con ese prefijo.
fn ps_path(p: &std::path::Path) -> String {
    let s = p.display().to_string();
    match s.strip_prefix(r"\\?\UNC\") {
        Some(unc) => format!(r"\\{unc}"),
        None => s.strip_prefix(r"\\?\").map(str::to_string).unwrap_or(s),
    }
}

#[cfg(test)]
mod tests {
    /// Prueba real con la app instalada: pide permiso de administrador.
    /// cargo test --lib -- --ignored provision_installed
    #[test]
    #[ignore]
    fn provision_installed() {
        let server = std::path::Path::new(r"\\?\C:\Program Files\Ivystock\resources\server");
        super::run_provision(&server.join("provision-master.ps1"), server, "").unwrap();
    }

    #[test]
    fn reserved_ports_come_from_the_shared_list() {
        assert!(super::reserved_by(3000).unwrap().contains("Node"));
        assert!(super::reserved_by(5432).is_some());
        assert!(super::reserved_by(41234).is_some());
        assert!(super::reserved_by(50000).is_some());
        assert_eq!(super::reserved_by(47300), None);
        assert!(super::check_chosen_port(47310, "el servidor").is_ok());
        assert!(super::check_chosen_port(8080, "el servidor").unwrap_err().contains("reservado"));
        assert!(super::check_chosen_port(80, "el servidor").is_err());
        assert!(super::check_chosen_port(70000, "el servidor").is_err());
    }

    #[test]
    fn master_state_reads_old_and_new_files() {
        let old: super::MasterState = serde_json::from_str(r#"{"version":"1.0.0","apiPort":3000}"#).unwrap();
        assert_eq!((old.api_port, old.pg_port, old.api_port_moved_from), (3000, None, None));
        let moved: super::MasterState =
            serde_json::from_str(r#"{"version":"1.0.0","apiPort":47301,"pgPort":47432,"apiPortMovedFrom":47300}"#).unwrap();
        assert_eq!((moved.pg_port, moved.api_port_moved_from), (Some(47432), Some(47300)));
    }

    #[test]
    fn ps_path_strips_verbatim_prefix() {
        use std::path::Path;
        assert_eq!(super::ps_path(Path::new(r"\\?\C:\Program Files\Ivystock")), r"C:\Program Files\Ivystock");
        assert_eq!(super::ps_path(Path::new(r"\\?\UNC\srv\share\x")), r"\\srv\share\x");
        assert_eq!(super::ps_path(Path::new(r"C:\Program Files\Ivystock")), r"C:\Program Files\Ivystock");
    }

    #[test]
    fn copy_dir_copies_nested_folders() {
        let base = std::env::temp_dir().join(format!("ivystock-copy-{}", std::process::id()));
        let (from, to) = (base.join("a"), base.join("b"));
        std::fs::create_dir_all(from.join("EBWebView").join("Default")).unwrap();
        std::fs::write(from.join("EBWebView").join("Default").join("x.log"), "dato").unwrap();
        super::copy_dir(&from, &to).unwrap();
        assert_eq!(std::fs::read_to_string(to.join("EBWebView").join("Default").join("x.log")).unwrap(), "dato");
        std::fs::remove_dir_all(&base).unwrap();
    }

    #[test]
    fn encode_ps_matches_powershell_format() {
        // [Convert]::ToBase64String([Text.Encoding]::Unicode.GetBytes('exit 0'))
        assert_eq!(super::encode_ps("exit 0"), "ZQB4AGkAdAAgADAA");
        assert_eq!(super::encode_ps("ab"), "YQBiAA==");
    }
}

/// Ejecuta provision-master.ps1 con permisos de administrador y espera a que termine.
/// Órdenes codificadas (-EncodedCommand): las comillas de "C:\Program Files\..." no se rompen al pasar
/// de la app a PowerShell y de ahí al PowerShell elevado. Si falla, devuelve el error real del script.
fn run_provision(script: &std::path::Path, server: &std::path::Path, extra: &str) -> Result<(), String> {
    let quote = |p: &std::path::Path| ps_path(p).replace('\'', "''");
    let elevated = encode_ps(&format!(
        "$ProgressPreference = 'SilentlyContinue'; $e = Join-Path $env:ProgramData 'ivystock-preparar-error.txt'; \
         Remove-Item $e -ErrorAction SilentlyContinue; \
         try {{ & '{}' -ResourceDir '{}'{extra}; if ($LASTEXITCODE) {{ throw \"El script terminó con código $LASTEXITCODE\" }} }} \
         catch {{ ($_ | Out-String) | Set-Content -Path $e -Encoding UTF8; exit 1 }}",
        quote(script),
        quote(server)
    ));
    let launcher = encode_ps(&format!(
        "$ProgressPreference = 'SilentlyContinue'; $e = Join-Path $env:ProgramData 'ivystock-preparar-error.txt'; \
         try {{ $p = Start-Process powershell.exe -Verb RunAs -Wait -PassThru -WindowStyle Hidden \
         -ArgumentList '-NoProfile','-ExecutionPolicy','Bypass','-EncodedCommand','{elevated}' }} \
         catch {{ [Console]::Error.WriteLine('No se aceptó el permiso de administrador.'); exit 5 }}; \
         if ($p.ExitCode -ne 0 -and (Test-Path $e)) {{ [Console]::Error.WriteLine((Get-Content $e -Raw)) }}; \
         exit $p.ExitCode"
    ));
    let mut cmd = std::process::Command::new("powershell.exe");
    cmd.args(["-NoProfile", "-ExecutionPolicy", "Bypass", "-EncodedCommand", &launcher]);
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        cmd.creation_flags(0x0800_0000); // CREATE_NO_WINDOW
    }
    let output = cmd.output().map_err(|e| e.to_string())?;
    if output.status.success() {
        return Ok(());
    }
    let detail = String::from_utf8_lossy(&output.stderr).trim().to_string();
    Err(format!(
        "No se pudo preparar la caja principal (código {}). {}Registro: C:\\ProgramData\\Ivystock\\logs\\provision.log",
        output.status.code().unwrap_or(-1),
        if detail.is_empty() { String::new() } else { format!("Detalle: {detail} ") }
    ))
}

/// Deja lista esta PC como Master: base de datos y servidor propios como servicios de Windows.
/// Pide permiso de administrador una vez. Sin el servidor empaquetado (modo desarrollo) devuelve None.
#[tauri::command]
async fn provision_master(app: tauri::AppHandle) -> Result<Option<MasterState>, String> {
    if let Some(state) = read_master_state() {
        return Ok(Some(state));
    }
    let server = app
        .path()
        .resource_dir()
        .map_err(|e| e.to_string())?
        .join("resources")
        .join("server");
    let script = server.join("provision-master.ps1");
    if !script.exists() {
        return Ok(None);
    }
    tauri::async_runtime::spawn_blocking(move || run_provision(&script, &server, ""))
        .await
        .map_err(|e| e.to_string())??;
    read_master_state()
        .map(Some)
        .ok_or_else(|| "La preparación terminó sin datos del servidor".into())
}

/// true una sola vez si el desinstalador dejó la marca "reinstalar" (se desinstaló conservando los datos):
/// la app vuelve al asistente inicial para elegir entre recuperar el acceso o empezar de cero.
#[tauri::command]
fn take_reinstall_mark() -> bool {
    let Some(base) = std::env::var_os("LOCALAPPDATA").map(PathBuf::from) else { return false };
    std::fs::remove_file(base.join("com.ivystock.app").join("reinstalar")).is_ok()
}

/// Puertos con los que trabaja esta caja principal (None si esta PC no es Master).
#[tauri::command]
fn master_state() -> Option<MasterState> {
    read_master_state()
}

/// Cambia los puertos del servidor y de la base de datos (pide permiso de administrador) y reinicia
/// los servicios. El script revisa de nuevo que el puerto esté libre y fuera de la lista reservada.
#[tauri::command]
async fn change_master_ports(app: tauri::AppHandle, api_port: u32, pg_port: u32) -> Result<MasterState, String> {
    // Un puerto que no cambia no se revisa (puede ser el 3000 o el 5433 de una instalación anterior).
    let current = read_master_state();
    if current.as_ref().map(|c| u32::from(c.api_port)) != Some(api_port) {
        check_chosen_port(api_port, "el servidor")?;
    }
    if current.as_ref().and_then(|c| c.pg_port).map(u32::from) != Some(pg_port) {
        check_chosen_port(pg_port, "la base de datos")?;
    }
    if api_port == pg_port {
        return Err("El servidor y la base de datos necesitan puertos distintos.".into());
    }
    let server = app.path().resource_dir().map_err(|e| e.to_string())?.join("resources").join("server");
    let script = server.join("provision-master.ps1");
    if !script.exists() {
        return Err("Esta instalación no trae el servidor de Ivystock.".into());
    }
    let extra = format!(" -NewApiPort {api_port} -NewPgPort {pg_port}");
    tauri::async_runtime::spawn_blocking(move || run_provision(&script, &server, &extra))
        .await
        .map_err(|e| e.to_string())??;
    read_master_state().ok_or_else(|| "El cambio terminó sin datos del servidor".into())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
/// Antes el programa se llamaba "Inventra": los datos de su ventana (sesión, ventas sin conexión pendientes,
/// configuración) pasan una vez a la carpeta del nombre nuevo. Se mueven, no se copian: una copia vieja que
/// quedara volvería a aparecer después de desinstalar con "borrar datos" y apuntaría a una Master que ya no existe.
fn migrate_legacy_webview_data() {
    let Some(base) = std::env::var_os("LOCALAPPDATA").map(PathBuf::from) else { return };
    let (old, new) = (base.join("com.inventra.app"), base.join("com.ivystock.app"));
    if !old.is_dir() || new.exists() || std::fs::rename(&old, &new).is_ok() {
        return;
    }
    // No se pudo mover (p. ej. Inventra sigue abierto): se copia y la carpeta vieja queda para el desinstalador.
    // Se copia aparte y luego se renombra: una copia a medias no cuenta como hecha y se reintenta.
    let partial = base.join("com.ivystock.app.copiando");
    let _ = std::fs::remove_dir_all(&partial);
    if copy_dir(&old, &partial).is_ok() {
        let _ = std::fs::rename(&partial, &new);
    }
}

fn copy_dir(from: &std::path::Path, to: &std::path::Path) -> std::io::Result<()> {
    std::fs::create_dir_all(to)?;
    for entry in std::fs::read_dir(from)? {
        let entry = entry?;
        let target = to.join(entry.file_name());
        if entry.file_type()?.is_dir() {
            copy_dir(&entry.path(), &target)?;
        } else {
            std::fs::copy(entry.path(), target)?;
        }
    }
    Ok(())
}

pub fn run() {
    migrate_legacy_webview_data();
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_dialog::init())
        .invoke_handler(tauri::generate_handler![
            discover_masters,
            provision_master,
            master_state,
            take_reinstall_mark,
            change_master_ports,
            public_networks,
            open_network_settings,
            save_pdf,
            save_backup_copy,
            read_recovery_code,
            reveal_file
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
