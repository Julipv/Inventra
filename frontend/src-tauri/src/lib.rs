use std::collections::HashMap;
use std::net::UdpSocket;
use std::time::{Duration, Instant};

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

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .invoke_handler(tauri::generate_handler![discover_masters])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
