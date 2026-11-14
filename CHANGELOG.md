# Changelog

Todos los cambios notables se documentan aqui.

## [1.1.0] - 2026-11-14

### Agregado
- `PATCH /auth/me/password`; logout y cambios de admin (reset, desactivacion, rol) revocan sesiones
- `GET /sales` con paginacion por cursor y filtro `from`/`to`
- `POST /network/sync/queue/process[/:nodeId]`
- Variables `TRUST_PROXY`, `REPORT_TZ`, `ENABLE_SWAGGER`; `/health` devuelve `{ status, database }`
- Scripts `test:unit`, `test:integration` y `seed:reset`

### Cambiado
- El servidor calcula precios y totales desde `Product.price`; `paid_amount` en efectivo es opcional (`PAID_INSUFFICIENT` si es menor)
- Movimientos: tipos `PURCHASE`, `RETURN`, `LOSS`, `DAMAGE`, `ADJUSTMENT_IN/OUT`; `SALE` manual rechazado (`SALE_VIA_POS`); permisos por rol para WORKER
- Red: nodo `PAUSED` -> `NODE_PAUSED`, tokens MASTER rechazados, heartbeat solo del propio nodo, maximo 200 operaciones por envio, `Sale.nodeId` registra el origen
- Eliminar clientes/proveedores: solo ADMIN/SUPERVISOR; con referencias `409 IN_USE`
- Productos: actualizacion parcial; reportes en `REPORT_TZ`
- Produccion exige `JWT_SECRET` de al menos 32 caracteres sin placeholders
- El seed no modifica una BD con datos; `--reset` reinicia y esta prohibido en produccion

## [1.0.0] - 2026-09-11

### Agregado
- Backend completo (Express + Prisma + PostgreSQL):
  - Auth JWT con issuer/audience + bcrypt + rate-limit dedicado en /auth
  - CRUD completo de productos (incluido soft delete y reactivacion)
  - Ventas POS idempotentes con transaccion Serializable
  - Movimientos de inventario con aprobacion (LOSS/DAMAGE/ADJUSTMENT)
  - Conteos fisicos (PhysicalCount + PhysicalCountItem) con auto-ajuste al aprobar
  - Clientes y proveedores
  - Reportes: ventas por dia, top productos, resumen de inventario, stock bajo
  - Auditoria: endpoint `/audit/recent` con union de movimientos y ventas
  - Red de nodos: registro con emision unica de token SHA-256 (`nsk_...`)
  - Sincronizacion: `POST /network/sync/submit` con resultados OK/CONFLICT/ERROR/SKIPPED
  - Swagger UI en `/docs`
  - Logger central con pino + pino-http
  - Seed script (`npm run seed`)
  - Dockerfile + docker-compose para Postgres y backend
  - Integracion con health check `/health` (incluye diagnostico de DB)
- Frontend SvelteKit (SPA) + Tauri:
  - Cliente axios con interceptor JWT y ApiError tipado
  - Stores (auth, user, company, theme, network)
  - Wizard de setup completo (Master / Secondary / Admin / Summary)
  - Paginas funcionales: login, dashboard, products, inventory, pos, sales,
    users, network, reports, settings, company, audit, backup
  - POS con carrito, multiples metodos de pago, calculo de cambio, recibo
  - Gestion de tokens de nodo (registro + rotacion)
  - Temas dark/light
  - Sidebar con filtrado por rol
- CI: GitHub Actions (backend tests + frontend build)
- Documentacion: README, LICENSE, .env.example para backend/frontend/root

### Seguridad
- Helmet + headers custom (X-Frame-Options, X-Content-Type-Options, Referrer-Policy)
- Validacion de payload en servicios
- Stock nunca negativo (chequeos en repositorio, transacciones Serializable)
- Tokens de nodo hasheados (SHA-256) — texto plano solo en respuesta inicial

### Notas
- Ver `backend/docs/SYNC_PROTOCOL.md` para detalle del protocolo de sincronizacion.
