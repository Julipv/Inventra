# Inventra

Sistema de gestion de inventario y punto de venta (POS) para tiendas, con soporte
multinodo (Master + Secundarias) y sincronizacion offline idempotente.

- **Backend**: Node.js + Express 5 + Prisma 6 + PostgreSQL 16
- **Frontend**: SvelteKit + Svelte 5 (modo SPA con `adapter-static`)
- **Desktop**: Tauri 2 (multiplataforma)
- **Auth**: JWT con `issuer`/`audience` + bcrypt para passwords
- **Sync**: nodos secundarios con tokens SHA-256 (`nsk_...`), POST a `/network/sync/submit`
- **POS**: ventas idempotentes con `idempotencyKey` (reintento seguro desde caja offline)
- **Auditoria**: trazabilidad de movimientos de inventario y ventas

---

## Requisitos

- Node.js 20 LTS
- PostgreSQL 14+ (16 recomendado)
- npm 10+ (o pnpm si prefieres)
- (Opcional) Docker + Docker Compose para produccion

---

## Arranque rapido (desarrollo)

```bash
# 1. Backend
cd backend
cp .env.example .env       # ajusta DATABASE_URL, JWT_SECRET
npm install
npx prisma migrate dev
npm run seed               # crea empresa demo, admin y productos
npm run dev                # http://localhost:3000

# 2. Frontend (en otra terminal)
cd frontend
cp .env.example .env       # VITE_API_BASE_URL=http://localhost:3000
npm install
npm run dev                # http://localhost:5173
```

Credenciales demo tras `npm run seed`:
- Admin: `admin@inventra.local` / `admin12345`
- Cajero: `cajero@inventra.local` / `cajero12345`

---

## Despliegue con Docker

```bash
# 1. Genera un secreto JWT seguro
node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"

# 2. Crea tu .env con ese secreto
cp .env.example .env
# Edita .env y pega el secreto en JWT_SECRET=...

# 3. Levanta los servicios
docker compose up -d --build

# 4. (Opcional) Si la BD ya existia y quieres sembrar datos demo:
docker compose exec backend node prisma/seed.js
```

Servicios:
- PostgreSQL: `localhost:5432`
- Backend: `localhost:3000`
- Swagger UI (modo dev): `http://localhost:3000/docs`

---

## Variables de entorno

### Backend (`backend/.env`)

| Variable | Descripcion | Ejemplo |
|---|---|---|
| `NODE_ENV` | `development` o `production` | `production` |
| `PORT` | Puerto HTTP | `3000` |
| `DATABASE_URL` | URL Postgres | `postgresql://user:pass@host:5432/inventra?schema=public` |
| `JWT_SECRET` | Secreto para firmar JWT (>= 64 bytes hex) | `<output de crypto.randomBytes>` |
| `JWT_EXPIRES_IN` | Tiempo de vida del token | `8h` |
| `CORS_ORIGIN` | Lista separada por comas | `http://localhost:5173,tauri://localhost` |
| `LOG_LEVEL` | `trace\|debug\|info\|warn\|error` | `info` |

### Frontend (`frontend/.env`)

| Variable | Descripcion | Ejemplo |
|---|---|---|
| `VITE_API_BASE_URL` | URL del backend | `http://localhost:3000` |
| `VITE_API_TIMEOUT` | Timeout axios (ms) | `15000` |

---

## Roles

| Rol | Permisos clave |
|---|---|
| **ADMIN** | Todo, incluyendo gestion de usuarios |
| **SUPERVISOR** | Productos, inventario, reportes, aprobar movimientos, red |
| **CASHIER** | POS, ver productos, registrar movimientos basicos |
| **BILLETERA** | POS (caja billetera) |
| **WORKER** | Conteos fisicos, registrar movimientos basicos |

---

## Endpoints principales

| Metodo | Ruta | Descripcion |
|---|---|---|
| `POST` | `/auth/setup` | Crea empresa + primer admin (solo una vez) |
| `POST` | `/auth/login` | Inicia sesion |
| `POST` | `/auth/logout` | Cierra sesion |
| `GET` | `/auth/me` | Usuario actual |
| `GET`/`POST`/`PATCH`/`DELETE` | `/products` | CRUD productos |
| `GET` | `/inventory/stock` | Stock actual |
| `POST` | `/inventory/movement` | Crea movimiento |
| `GET` | `/inventory/movements/pending` | Bandeja de aprobacion |
| `POST` | `/sales` | Crea venta POS (idempotente) |
| `GET` | `/sales` | Historial |
| `GET` | `/customers` `/providers` | Terceros |
| `POST` | `/counts` | Conteo fisico |
| `GET` | `/network/nodes` | Nodos de la red |
| `POST` | `/network/nodes` | Registra nodo (devuelve token una sola vez) |
| `POST` | `/network/sync/submit` | Sincroniza operaciones desde una caja |
| `GET` | `/reports/sales-by-day` | Ventas por dia |
| `GET` | `/reports/top-products` | Productos mas vendidos |
| `GET` | `/reports/inventory-summary` | Valor y SKUs |
| `GET` | `/reports/low-stock` | Stock bajo umbral |
| `GET` | `/audit/recent` | Log reciente (Admin/Supervisor) |

Documentacion interactiva (Swagger UI): `GET /docs` en modo desarrollo.

---

## Sincronizacion Master <-> Secundarias

Ver [backend/docs/SYNC_PROTOCOL.md](backend/docs/SYNC_PROTOCOL.md) para el detalle
completo. Resumen:

1. El admin registra la caja secundaria desde la Master (`POST /network/nodes`).
2. El backend devuelve un token en texto plano (`nsk_...`). **Solo se muestra una vez**.
3. La caja guarda ese token y lo envia en cada request como header `X-Node-Token`.
4. Las ventas offline se encolan localmente y se envian en bloques a
   `POST /network/sync/submit` con `idempotencyKey`. El servidor responde:
   - `OK` → la operacion se aplico (o ya existia).
   - `CONFLICT` → requiere revision manual del supervisor.
   - `ERROR` → reintentar con backoff.
   - `SKIPPED` → tipo no soportado todavia.

---

## Tests

```bash
cd backend
npm test                  # ejecuta todos los *.test.js
npm run test:integration  # solo network-sync.test.js (requiere Postgres)
```

---

## Respaldos

```bash
pg_dump -U postgres -d inventra -F c -f backup-$(date +%F).dump
```

Para restaurar:
```bash
pg_restore -U postgres -d inventra --clean backup-YYYY-MM-DD.dump
```

---

## Estructura

```
Inventra/
├── backend/            API Express + Prisma
│   ├── prisma/         Schema y migraciones
│   ├── src/
│   │   ├── core/       Logger, errores, middlewares, tokens
│   │   ├── modules/    auth, products, sales, inventory, counts, network, audit, reports
│   │   └── lib/        Sincronizador (cola, conexion, manager)
│   ├── tests/
│   └── docs/
├── frontend/           SvelteKit (SPA) + Tauri
│   ├── src/
│   │   ├── features/   Wizards, splash
│   │   ├── lib/        API, stores, theme, componentes
│   │   └── routes/     Paginas (login, dashboard, products, etc.)
│   └── src-tauri/      Configuracion Tauri (Rust)
├── scripts/            initdb.sql
├── docker-compose.yml
└── .github/workflows/  CI
```

---

## Licencia

MIT — ver [LICENSE](LICENSE).
