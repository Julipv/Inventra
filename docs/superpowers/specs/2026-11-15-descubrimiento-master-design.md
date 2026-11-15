# Búsqueda automática de la Master y emparejamiento con código

## Por qué
Las cajas secundarias deben conectarse a la Master sin que nadie escriba IPs ni copie tokens, y reconectarse solas si la Master cambia de dirección. Debe ser seguro: un equipo ajeno en la misma red no puede unirse ni hacerse pasar por Master.

## Diseño aprobado
1. **Anuncio (Master):** el backend envía cada 3 s un UDP broadcast a `255.255.255.255:41234` con `{app:"inventra", v:1, masterId, port}`. `masterId` = primeros 16 hex de `sha256(companyId)`; no expone datos del negocio. Apagado en pruebas.
2. **Escucha (caja):** comando Tauri en Rust `discover_masters(timeout_ms)` con `std::net::UdpSocket` (sin dependencias) que devuelve `{ address, port, masterId }[]` únicos.
3. **Emparejar:** admin en Red → "Conectar caja" genera código de 6 dígitos (10 min, un solo uso; 10 intentos fallidos en total anulan los códigos activos). La caja hace `POST /network/pair { code, name }` y recibe `{ node, token, masterId }`. Códigos en memoria del proceso (`shortcut:` se pierden al reiniciar la Master; basta generar otro).
4. **Prueba de identidad:** antes de enviar su token a una Master encontrada, la caja llama `POST /network/proof { nodeId, nonce }` (sin token) y verifica `HMAC-SHA256(key = sha256(token), nonce)`. Solo la Master verdadera guarda `tokenHash`.
5. **Reconexión:** si la Master no responde y el equipo es Secundaria, se escucha de nuevo, se toma el anuncio con el mismo `masterId`, se verifica la prueba y se guarda la nueva `apiBaseUrl`.
6. **Respaldo manual:** el flujo actual (dirección + token) queda en "Opciones avanzadas" de la instalación.

## Límites
- Tráfico HTTP sin cifrar en la red local (HTTPS va con el proyecto del instalador).
- Routers con aislamiento de clientes en WiFi bloquean el broadcast → respaldo manual.

## Enfoques considerados
- **Código de 6 dígitos (elegido)**: seguro y una sola vez.
- Automático total: cualquiera en la red podría unirse (descartado).
- mDNS: requiere dependencias en Node y Rust; el broadcast simple basta en una LAN de local.
