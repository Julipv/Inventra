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
(por ejemplo en un archivo de configuración de la caja). Si se pierde o se compromete, un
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

Máximo 200 operaciones por envío. Cada venta queda con `Sale.nodeId` = nodo de origen.

Las ventas que llegan por sincronización **ya se cobraron en la caja**, así que el Master las acepta:

- se respeta el precio cobrado (`unitPrice` por línea); si difiere del precio actual queda una
  diferencia `OLD_PRICE`;
- el stock puede quedar negativo; queda una diferencia `NEGATIVE_STOCK`;
- un producto desactivado mientras la caja estaba sin conexión se acepta como `INACTIVE_PRODUCT`;
- `data.soldAt` (ISO) es la hora real de la venta (`Sale.createdAt`); `Sale.syncedAt` es la hora de llegada.

Las diferencias se listan en `GET /network/discrepancies` (Red → Diferencias por revisar) y se marcan
como revisadas con `PATCH /network/discrepancies/:id/resolve`. Las ventas en línea (`POST /sales`)
no cambian: precio de la base de datos y stock que nunca baja de cero.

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
| `CONFLICT` | Rechazo de negocio (cualquier error 4xx); requiere revisión.                 | Marcar para revisión de un supervisor, no reintentar automáticamente. |
| `ERROR`    | Fallo inesperado del servidor (5xx).                                         | Reintentar cada 30 s.           |
| `SKIPPED`  | Tipo de operación no soportado todavía.                                      | Descartar o loguear.            |

### Códigos de conflicto (`code`)

| code               | Cuándo ocurre                                                         |
|--------------------|-------------------------------------------------------------------------|
| `SYNC_PENDING`       | (No debería aparecer en este flujo; reservado para ventas directas.) |
| `INVALID_USER`       | El `user` de la operación no existe, está inactivo o es de otra empresa. |
| `INVALID_CUSTOMER`   | El cliente referenciado no existe en la empresa.                     |
| `INVALID_PRODUCT`    | Un producto referenciado no existe en la empresa.                    |
| `FORBIDDEN_ROLE`     | El usuario existe pero su rol no puede registrar ventas.              |

Cualquier otro rechazo 4xx (por ejemplo `PAID_INSUFFICIENT` o `VALIDATION_ERROR`) también es
`CONFLICT` con su `code`. `status: "ERROR"` indica un error inesperado del servidor y es reintentable.

### Reintentos e idempotencia

`idempotencyKey` es por operación y por empresa. Reenviar la misma operación (misma clave)
siempre que aún no haya sido aplicada como `CONFLICT`/`ERROR` es seguro: si ya se aplicó,
el servidor devuelve la venta existente con `status: "OK"` sin duplicarla.

La caja implementa esta semántica: una operación en `CONFLICT` deja de enviarse hasta que un
supervisor la reintenta o la descarta, las de `ERROR`/fallo de red se reenvían cada 30 s, y en
`OK` se retiran de la cola local. En ese mismo ciclo la caja envía su heartbeat.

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
