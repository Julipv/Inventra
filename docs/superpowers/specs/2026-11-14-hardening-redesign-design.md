# Inventra — Hardening + rediseño del frontend

Fecha: 2026-11-14 · Rama: `fix/hardening-redesign`

## Intención

Inventra aún no ha salido a producción. Antes de salir hay que (1) corregir los bugs,
huecos de seguridad y deuda encontrados en la revisión completa del 2026-11-14 y
(2) rediseñar el frontend para su usuario real.

**Usuario real (dicho por la dueña del producto):** cajeros y personal de locales de la
plaza mayorista, trabajando más de 8 horas seguidas, casi siempre de madrugada. La interfaz
debe ser agradable por horas, no cansar la vista, no ser "ruidosa", leerse bien e
intuitiva sin capacitación.

## Objetivos

1. El POS de la Master vende sin bloquearse, con precios y totales calculados en el servidor.
2. La caja secundaria funciona de verdad: URL de la Master y token configurables en runtime,
   cola offline persistente que sincroniza con `/network/sync/submit`.
3. Cerrar los huecos de seguridad listados abajo.
4. Tests reales (unitarios + integración) ejecutados en CI.
5. Frontend rediseñado: tema oscuro cálido por defecto, tema claro opcional, alta legibilidad,
   POS operable con teclado y lector de código de barras.
6. Eliminar código muerto, duplicados y dependencias sin uso.

## No-objetivos (proyecto aparte)

IVA / factura electrónica DIAN, descuentos, apertura/cierre de caja (arqueo),
anulación/devolución de ventas, costo y margen de producto, stock mínimo por producto,
impresión térmica, backup desde la app, auditoría de logins/cambios de precio,
instalador que empaquete backend + Postgres.

## Anti-objetivos

- Colores saturados, blanco puro sobre negro, azules brillantes, animaciones llamativas.
- Romper el flujo POS actual (buscar → agregar → cobrar) o perder ventas offline.
- Añadir dependencias nuevas cuando ya hay una instalada que sirve (zod, dotenv, etc.).

## Hallazgos a corregir (de la revisión)

### Críticos
- C1 `sales.service.js`: el "sync gate" bloquea toda venta de la Master si hay cualquier
  `SyncQueueEntry` PENDING, y la propia venta/producto encola entradas PENDING → la 2ª venta
  falla con 409. Frontend llama `/network/sync/queue/process` sin nodeId (ruta inexistente).
- C2 Ventas: precio, subtotal, total, pagado y cambio vienen del cliente.
- C3 Sync: `userId` de la operación viene del payload; no se verifica nodo PAUSED; heartbeat
  de un nodo puede modificar otro nodo.
- C4 Caja secundaria sin implementar (token/URL no persistidos, base URL fija en build,
  sin cola offline).
- C5 POS: agregar producto repetido no actualiza; idempotency key generada al cobrar.
- C6 Swagger montado después del 404.
- C7 Seed destructivo sin protección; credenciales del README desactualizadas.

### Altos
- Transacciones Serializable sin reintento (P2034 → 500).
- Ítems duplicados en venta/conteo → P2002 confuso.
- Conteos: `systemQuantity` viene del cliente.
- `ADJUSTMENT` siempre resta.
- Movimiento manual `SALE` permitido; WORKER no puede crear movimientos.
- Clientes/proveedores: cualquier rol borra; `{ companyId, ...data }` permite sobrescribir
  `companyId`; borrado con referencias → error crudo.
- `GET /sales/:id` inexistente → 200 null. PATCH producto no parcial.
- Sin validación de tipos (zod instalado sin usar); `paymentMethod` inválido → 500.
- Reportes por día en UTC. `inventory-summary` incoherente con inactivos.
- Listado de ventas sin paginación.

### Seguridad
- Fallback de JWT a secreto conocido; no se valida al arrancar.
- `/health` expone conteos y mensaje de error de BD.
- Sin revocación de JWT (reset de password, desactivación, logout); sin cambio de
  contraseña propio. bcrypt trunca >72 bytes.
- `/auth/setup` con carrera (dos setups simultáneos).
- Rate limit global bajo y sin `trust proxy`; CORS rechazado → 500; P2002 → 400; body 10 MB.
- Tauri `csp: null`.

### Tests / CI / limpieza
- CI no corre tests; `npm test` exige `.env`. Solo un test.
- Sin lint real. `package-lock.json` + `pnpm-lock.yaml` conviven.
- 18 `features/*/index.ts` vacíos, componentes duplicados, deps sin uso, stubs
  (configService, splash falso, `greet` de Tauri), `.logs.*` sin ignorar, licencia ISC vs MIT.
- 15 warnings a11y (divs clicables en modales).

## Decisiones tomadas (por Claude, la dueña delegó)

- Stack se mantiene: SvelteKit 2 + Svelte 5 + Tailwind 4 / Express 5 + Prisma 6 + Postgres 16.
- Validación con **zod** (ya instalado) en backend.
- El servidor usa siempre `Product.price` de la BD; el precio enviado por el cliente se ignora,
  también en ventas sincronizadas desde una secundaria.
- Se elimina el sync gate: la Master nunca bloquea su propio POS.
- `Sale.nodeId` registra la caja de origen de ventas sincronizadas (trazabilidad).
- Ajustes con dirección explícita: nuevos valores de enum `ADJUSTMENT_IN` / `ADJUSTMENT_OUT`;
  `ADJUSTMENT` legado se trata como salida.
- Revocación de sesiones con `User.tokenVersion` (claim `tv` en el JWT).
- Zona horaria de reportes: env `REPORT_TZ`, por defecto `America/Bogota`.
- Configuración runtime del frontend en `localStorage` (`inventra.config`).
- Paleta (ver plan, tarea F2): oscuro cálido grafito + acento ámbar, texto blanco roto,
  sin blanco puro; base 16 px; objetivos táctiles ≥ 44 px; números tabulares.
- Skills de diseño para el rediseño: `impeccable`, `craft`, `design-taste-frontend`.
