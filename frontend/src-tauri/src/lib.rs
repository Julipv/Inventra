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

/// Escucha los anuncios UDP de la Master en la red local durante `timeout_ms`.
fn listen(timeout_ms: u64) -> Result<Vec<MasterBeacon>, String> {
    let socket = UdpSocket::bind(("0.0.0.0", BEACON_PORT))
        .map_err(|e| format!("No se pudo escuchar la red local: {e}"))?;
    let deadline = Instant::now() + Duration::from_millis(timeout_ms);
    let mut found: HashMap<String, MasterBeacon> = HashMap::new();
    let mut buf = [0u8; 512];

    while let Some(left) = deadline.checked_duration_since(Instant::now()) {
        socket
            .set_read_timeout(Some(left.max(Duration::from_millis(1))))
            .map_err(|e| e.to_string())?;
        let Ok((len, from)) = socket.recv_from(&mut buf) else { break };
        let Ok(msg) = serde_json::from_slice::<BeaconMessage>(&buf[..len]) else { continue };
        if msg.app != "inventra" {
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

#[derive(serde::Deserialize, serde::Serialize)]
#[serde(rename_all = "camelCase")]
struct MasterState {
    api_port: u16,
    version: String,
}

fn master_state_path() -> PathBuf {
    let base = std::env::var("ProgramData").unwrap_or_else(|_| r"C:\ProgramData".into());
    PathBuf::from(base).join("Inventra").join("master.json")
}

fn read_master_state() -> Option<MasterState> {
    let text = std::fs::read_to_string(master_state_path()).ok()?;
    // PowerShell escribe UTF-8 con BOM.
    serde_json::from_str(text.trim_start_matches('\u{feff}')).ok()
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
    let command = format!(
        "$p = Start-Process -FilePath powershell.exe -Verb RunAs -Wait -PassThru -WindowStyle Hidden \
         -ArgumentList '-NoProfile','-ExecutionPolicy','Bypass','-File','\"{}\"','-ResourceDir','\"{}\"'; exit $p.ExitCode",
        script.display(),
        server.display()
    );
    let status = tauri::async_runtime::spawn_blocking(move || {
        let mut cmd = std::process::Command::new("powershell.exe");
        cmd.args(["-NoProfile", "-ExecutionPolicy", "Bypass", "-Command", &command]);
        #[cfg(windows)]
        {
            use std::os::windows::process::CommandExt;
            cmd.creation_flags(0x0800_0000); // CREATE_NO_WINDOW
        }
        cmd.status()
    })
    .await
    .map_err(|e| e.to_string())?
    .map_err(|e| e.to_string())?;
    if !status.success() {
        return Err(
            "No se pudo preparar la caja principal. Acepta el permiso de administrador y revisa C:\\ProgramData\\Inventra\\logs\\provision.log"
                .into(),
        );
    }
    read_master_state()
        .map(Some)
        .ok_or_else(|| "La preparación terminó sin datos del servidor".into())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .plugin(tauri_plugin_process::init())
        .invoke_handler(tauri::generate_handler![discover_masters, provision_master])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
