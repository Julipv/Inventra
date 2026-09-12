# Changelog

Todos los cambios notables se documentan aqui.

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
- Validacion de payload en servicios (sin Zod para mantener dependencias minimas)
- Stock nunca negativo (chequeos en repositorio, transacciones Serializable)
- Tokens de nodo hasheados (SHA-256) — texto plano solo en respuesta inicial

### Notas
- Ver `backend/docs/SYNC_PROTOCOL.md` para detalle del protocolo de sincronizacion.
