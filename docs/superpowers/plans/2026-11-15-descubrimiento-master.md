# Búsqueda automática de la Master — Plan

> Ejecutar con superpowers:executing-plans. Spec: `docs/superpowers/specs/2026-11-15-descubrimiento-master-design.md`

## Global Constraints
- Puerto de anuncio UDP 41234; anuncio cada 3 s; `masterId` = 16 hex de `sha256(companyId)`.
- Código: 6 dígitos, 10 min, un uso; 10 fallos totales anulan los códigos activos.
- Prueba: `HMAC-SHA256(key = sha256(token) en hex, nonce)` en hex.
- Sin dependencias nuevas (Node `dgram`/`crypto`, Rust `std::net`, WebCrypto).

## Review Focus
- Código vencido, ya usado o adivinado por fuerza bruta → 400 y no crea caja.
- `/network/proof` con `nodeId` inexistente → 404 sin filtrar nada.
- La caja nunca envía su token a una Master que no pasó la prueba.
- Sin anuncios (WiFi aislado) → la instalación ofrece el modo manual.
- La Master cambia de IP con la caja abierta → reconecta sola en ≤ 1 ciclo de verificación.

### Task 1: Backend — emparejar, prueba y anuncio
**Files:** `backend/src/modules/network/{pairing.js,network.service.js,network.controller.js,network.routes.js}`, `backend/src/core/network/beacon.js`, `backend/src/server.js`; Test: `backend/tests/integration/network-sync.test.js`.
**Produces:** `POST /network/pairing-codes` (admin) → `{ code, expiresAt }`; `POST /network/pair { code, name }` → `{ node, token, masterId }`; `POST /network/proof { nodeId, nonce }` → `{ proof }`.
- [ ] Tests: flujo completo; código errado/reutilizado → 400; prueba verificable con `sha256(token)`.
- [ ] Implementar; `npm test` verde; commit.

### Task 2: Tauri — escuchar anuncios
**Files:** `frontend/src-tauri/src/lib.rs`.
**Produces:** comando `discover_masters(timeout_ms: u64) -> Vec<{ address, port, master_id }>`.
- [ ] Implementar con `UdpSocket::bind("0.0.0.0:41234")` y timeout; `cargo check`; commit.

### Task 3: App — instalación, reconexión y Red
**Files:** `frontend/src/lib/services/discovery.ts` (+ test), `features/setup/components/SecondarySetupStep.svelte`, `lib/stores/connection.store.ts`, `lib/services/config/*`, `lib/api/network.ts`, `routes/network/+page.svelte`.
**Produces:** `discoverMasters()`, `verifyProof(token, nonce, proof)`, `relocateMaster()`.
- [ ] Test de `verifyProof` (acepta la prueba correcta, rechaza otra). Ver fallar, implementar, pasar.
- [ ] Instalación: busca la Master, pide código + nombre; manual en "Opciones avanzadas".
- [ ] Reconexión en `connectionStore` para Secundarias.
- [ ] Red: botón "Conectar caja" con código grande y cuenta regresiva.
- [ ] `npm run check` + vitest; commit.
