# Protocolo de sincronización Master ↔ Secundarias

Este documento describe cómo un nodo secundario ("caja") se autentica ante el Master y
cómo debe interpretar las respuestas de `POST /network/sync/submit`.

## 1. Registro de un nodo y emisión del token

Un administrador/supervisor, con sesión activa, registra el nodo desde el Master:

```
POST /network/nodes
Authorization: Bearer <JWT de sesión>

{ "name": "Caja 1", "role": "SECONDARY", "endpoint": "http://192.168.1.20:4000" }
```

La respuesta incluye el nodo creado **y el token en texto plano, una única vez**:

```json
{
  "status": "success",
  "data": { "id": "...", "name": "Caja 1", "role": "SECONDARY", "token": "nsk_..." }
}
```

El token nunca se vuelve a mostrar. La caja debe guardarlo de forma persistente y local
(por ejemplo en el `config.json` de `FileSyncStorage`). Si se pierde o se compromete, un
admin puede rotarlo:

```
POST /network/nodes/:nodeId/rotate-token
Authorization: Bearer <JWT de sesión>
```

Esto invalida el token anterior inmediatamente y devuelve uno nuevo (también una sola vez).

## 2. Autenticación de nodo (`X-Node-Token`)

Las rutas pensadas para que la caja llame sin sesión de usuario aceptan el header:

```
X-Node-Token: nsk_...
```

- `PATCH /network/nodes/:nodeId/heartbeat` (solo para el propio nodo)
- `POST /network/sync/submit`

Un nodo con estado `PAUSED` recibe `403 NODE_PAUSED`; los tokens de nodos `MASTER` se
rechazan.

Ambas rutas también aceptan, como respaldo, una sesión de usuario ADMIN/SUPERVISOR
(`Authorization: Bearer <JWT>`) para uso manual desde el panel. Si no se envía ninguno de
los dos, la petición responde `401`.

El `nodeId` para `sync/submit` se toma siempre del nodo autenticado por token — cualquier
`nodeId` recibido en el cuerpo se ignora en ese caso, para evitar que un nodo suplante a
otro.

## 3. `POST /network/sync/submit`

```json
{
  "operations": [
    {
      "idempotencyKey": "caja1-op-001",
      "type": "SALE",
      "createdAt": "2026-07-10T20:00:00.000Z",
      "user": "<id del usuario/cajero que hizo la venta offline>",
      "data": {
        "customerId": null,
        "paymentMethod": "CASH",
        "items": [{ "productId": "...", "quantity": 2, "unitPrice": 1500 }]
      }
    }
  ]
}
```

Máximo 200 operaciones por envío. Los precios y totales los calcula el Master desde
`Product.price`; `unitPrice` y demás campos de precio de la caja se ignoran. Cada venta
queda con `Sale.nodeId` = nodo de origen.

`user` (o `userId`/`data.userId`) es obligatorio por operación: es el usuario real que
registró la venta en la caja, no el nodo. El servidor lo valida contra la empresa del nodo
autenticado (existe, está activo y tiene un rol habilitado para vender) antes de aplicar la
operación — nunca se confía en el header de sesión del nodo para atribuir la venta.

### Respuesta

```json
{
  "status": "success",
  "data": {
    "processed": 1,
    "ok": 1,
    "conflicts": 0,
    "errors": 0,
    "skipped": 0,
    "results": [
      {
        "idempotencyKey": "caja1-op-001",
        "status": "OK",
        "code": null,
        "reason": null,
        "details": null,
        "result": { "id": "...", "total": 3000, "...": "..." }
      }
    ]
  }
}
```

Cada entrada de `results` tiene `status` en uno de:

| status     | Significado                                                                 | Acción recomendada del cliente |
|------------|------------------------------------------------------------------------------|---------------------------------|
| `OK`       | Operación aplicada (o ya existía por idempotencia).                          | Eliminar de la cola local.      |
| `CONFLICT` | Los datos ya no encajan con el estado actual del Master; requiere revisión.   | Marcar para revisión de un supervisor, no reintentar automáticamente. |
| `ERROR`    | Payload inválido o fallo transitorio del servidor.                           | Reintentar con backoff (ver `SyncManager`). |
| `SKIPPED`  | Tipo de operación no soportado todavía.                                      | Descartar o loguear.            |

### Códigos de conflicto (`code`)

| code               | Cuándo ocurre                                                         |
|--------------------|-------------------------------------------------------------------------|
| `INSUFFICIENT_STOCK` | El stock actual en el Master ya no alcanza para la venta offline.     |
| `SYNC_PENDING`       | (No debería aparecer en este flujo; reservado para ventas directas.) |
| `INVALID_USER`       | El `user` de la operación no existe, está inactivo o es de otra empresa. |
| `INVALID_CUSTOMER`   | El cliente referenciado no existe en la empresa.                     |
| `INVALID_PRODUCT`    | Un producto referenciado no existe o está inactivo.                  |
| `FORBIDDEN_ROLE`     | El usuario existe pero su rol no puede registrar ventas.              |

Cualquier otro `code` (o `code: null`) con `status: "ERROR"` indica un problema de payload o
un error inesperado del servidor — reintentable, salvo que persista tras varios intentos.

### Reintentos e idempotencia

`idempotencyKey` es por operación y por empresa. Reenviar la misma operación (misma clave)
siempre que aún no haya sido aplicada como `CONFLICT`/`ERROR` es seguro: si ya se aplicó,
el servidor devuelve la venta existente con `status: "OK"` sin duplicarla.

`SyncManager` (`src/lib/synchronizer/SyncManager.js`) ya implementa esta semántica: en
`CONFLICT` detiene el drenaje de la cola (espera revisión), en `ERROR`/fallo de red
reintenta con backoff hasta `maxAttempts`, y en `OK` retira la operación de la cola local y
continúa con la siguiente.

## 4. Trabajo futuro (pendientes secundarios, no implementados en este cambio)

- **Historial de sincronización (`SyncHistory`)**: tabla en el Master con cada intento de
  sync (nodo, resultado, timestamp) y un endpoint para que las secundarias reporten su
  estado consolidado, más allá del heartbeat puntual actual.
- **HTTPS obligatorio para tráfico de nodos**: el `X-Node-Token` viaja en texto plano sobre
  HTTP; en producción se recomienda TLS (aunque sea autofirmado en red local) para que el
  token no sea interceptable en la LAN de la tienda.
- **Rotación periódica automática de tokens**: hoy la rotación es manual
  (`rotate-token`, solo admin/supervisor). Podría añadirse una expiración/rotación
  programada si el volumen de nodos lo justifica.
- **Locking de `FileSyncStorage` / migración a SQLite**: la cola local usa un lock por
  promesas en memoria sobre un `sync_queue.json`. Es suficiente para un único proceso de
  caja, pero no soporta múltiples procesos concurrentes escribiendo el mismo archivo. Si
  una caja llega a correr más de un proceso sincronizador a la vez, conviene migrar a
  SQLite (Node 22+ trae `node:sqlite` de forma nativa) para locking real a nivel de
  archivo/transacción.
