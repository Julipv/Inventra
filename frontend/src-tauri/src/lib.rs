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

#[cfg(test)]
mod tests {
    #[test]
    fn encode_ps_matches_powershell_format() {
        // [Convert]::ToBase64String([Text.Encoding]::Unicode.GetBytes('exit 0'))
        assert_eq!(super::encode_ps("exit 0"), "ZQB4AGkAdAAgADAA");
        assert_eq!(super::encode_ps("ab"), "YQBiAA==");
    }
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
    // Órdenes codificadas (-EncodedCommand): las comillas de "C:\Program Files\..." no se rompen
    // al pasar de la app a PowerShell y de ahí al PowerShell con permisos de administrador.
    let ps_quote = |p: &std::path::Path| p.display().to_string().replace('\'', "''");
    let elevated = encode_ps(&format!(
        "& '{}' -ResourceDir '{}'; exit $LASTEXITCODE",
        ps_quote(&script),
        ps_quote(&server)
    ));
    let launcher = encode_ps(&format!(
        "try {{ $p = Start-Process powershell.exe -Verb RunAs -Wait -PassThru -WindowStyle Hidden \
         -ArgumentList '-NoProfile','-ExecutionPolicy','Bypass','-EncodedCommand','{elevated}'; exit $p.ExitCode }} \
         catch {{ [Console]::Error.WriteLine($_.Exception.Message); exit 5 }}"
    ));
    let output = tauri::async_runtime::spawn_blocking(move || {
        let mut cmd = std::process::Command::new("powershell.exe");
        cmd.args(["-NoProfile", "-ExecutionPolicy", "Bypass", "-EncodedCommand", &launcher]);
        #[cfg(windows)]
        {
            use std::os::windows::process::CommandExt;
            cmd.creation_flags(0x0800_0000); // CREATE_NO_WINDOW
        }
        cmd.output()
    })
    .await
    .map_err(|e| e.to_string())?
    .map_err(|e| e.to_string())?;
    if !output.status.success() {
        let detail = String::from_utf8_lossy(&output.stderr).trim().to_string();
        return Err(format!(
            "No se pudo preparar la caja principal (código {}). {}Acepta el permiso de administrador y revisa C:\\ProgramData\\Inventra\\logs\\provision.log",
            output.status.code().unwrap_or(-1),
            if detail.is_empty() { String::new() } else { format!("Detalle: {detail}. ") }
        ));
    }
    read_master_state()
        .map(Some)
        .ok_or_else(|| "La preparación terminó sin datos del servidor".into())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .invoke_handler(tauri::generate_handler![discover_masters, provision_master])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
