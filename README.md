# Inventra

Sistema de gestion de inventario y punto de venta (POS) para tiendas, con soporte
multinodo (Master + Secundarias) y sincronización offline idempotente.

- **Backend**: Node.js + Express 5 + Prisma 6 + PostgreSQL 16
- **Frontend**: SvelteKit + Svelte 5 (modo SPA con `adapter-static`)
- **Desktop**: Tauri 2 (multiplataforma)
- **Auth**: JWT con `issuer`/`audience` + bcrypt para passwords
- **Sync**: nodos secundarios con tokens SHA-256 (`nsk_...`), POST a `/network/sync/submit`
- **POS**: ventas idempotentes con `idempotencyKey`; el servidor calcula precios y totales desde `Product.price`
- **Auditoría**: trazabilidad de movimientos de inventario y ventas

---

## Requisitos

- Node.js 22+
- PostgreSQL 14+ (16 recomendado)
- npm 10+
- (Opcional) Docker + Docker Compose para producción

---

## Instalación en una tienda (Windows)

Para instalar la caja principal y las cajas secundarias en una red local, sigue
[docs/instalacion.md](docs/instalacion.md) (instalador generado con `scripts/windows/build-installer.ps1`; publicar: [docs/publicar-version.md](docs/publicar-version.md)).

---

## Arranque rápido (desarrollo)

```bash
# 1. Backend
cd backend
cp .env.example .env       # ajusta DATABASE_URL; el JWT_SECRET de ejemplo es solo para desarrollo local
npm install
npx prisma migrate dev
npm run seed               # empresa demo; si ya existe, no cambia nada (`npm run seed:reset` la reinicia)
npm run dev                # http://localhost:3000

# 2. Frontend (en otra terminal)
cd frontend
cp .env.example .env       # VITE_API_BASE_URL=http://localhost:3000
npm install
npm run dev                # http://localhost:5173
```

Credenciales demo tras `npm run seed`:
- Admin: `admin@laesquina.local` / `admin12345`
- Supervisor: `ana.lopez@laesquina.local` / `supervisor123`
- Cajero: `pedro.ramirez@laesquina.local` / `cajero12345`

`seed:reset` borra la empresa y resiembra; esta bloqueado con `NODE_ENV=production`.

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

# 4. (Opcional) Datos demo (no modifica una BD ya sembrada):
docker compose exec backend node prisma/seed.js
```

Servicios:
- PostgreSQL: `localhost:5432`
- Backend: `localhost:3000`
- Swagger UI: `http://localhost:3000/docs` (en producción solo con `ENABLE_SWAGGER=true`)

---

## Variables de entorno

### Backend (`backend/.env`)

| Variable | Descripción | Ejemplo |
|---|---|---|
| `NODE_ENV` | `development` o `production` | `production` |
| `PORT` | Puerto HTTP | `3000` |
| `DATABASE_URL` | URL Postgres | `postgresql://user:pass@host:5432/inventra?schema=public` |
| `JWT_SECRET` | Secreto JWT; en producción es obligatorio, >= 32 caracteres y no puede ser un placeholder | `<output de crypto.randomBytes>` |
| `JWT_EXPIRES_IN` | Tiempo de vida del token | `12h` |
| `CORS_ORIGIN` | Lista separada por comas | `http://localhost:5173,tauri://localhost,http://tauri.localhost` |
| `LOG_LEVEL` | `trace\|debug\|info\|warn\|error` | `info` |
| `TRUST_PROXY` | Saltos de proxy inverso de confianza (IP real del cliente) | `1` |
| `REPORT_TZ` | Zona horaria de los reportes | `America/Bogota` (defecto) |
| `ENABLE_SWAGGER` | Publica `/docs` en producción | `false` |

### Frontend (`frontend/.env`)

| Variable | Descripción | Ejemplo |
|---|---|---|
| `VITE_API_BASE_URL` | URL del backend | `http://localhost:3000` |
| `VITE_API_TIMEOUT` | Timeout axios (ms) | `15000` |

---

## Roles

| Rol | Permisos clave |
|---|---|
| **ADMIN** | Todo, incluyendo gestion de usuarios |
| **SUPERVISOR** | Productos, inventario, reportes, aprobar movimientos, red |
| **CASHIER** | POS, ver productos, conteos, movimientos PURCHASE/RETURN/LOSS/DAMAGE/ADJUSTMENT_* |
| **BILLETERA** | POS, movimientos PURCHASE |
| **WORKER** | Conteos fisicos, movimientos PURCHASE/LOSS/DAMAGE/ADJUSTMENT_* |

Tipos de movimiento: `PURCHASE`, `RETURN`, `LOSS`, `DAMAGE`, `ADJUSTMENT_IN`,
`ADJUSTMENT_OUT`. `LOSS`, `DAMAGE` y `ADJUSTMENT_*` requieren aprobación de
ADMIN/SUPERVISOR. `SALE` manual se rechaza (`SALE_VIA_POS`): las ventas van por `/sales`.
Clientes y proveedores solo los elimina ADMIN/SUPERVISOR; si tienen referencias, `409 IN_USE`.

---

## Endpoints principales

| Método | Ruta | Descripción |
|---|---|---|
| `POST` | `/auth/setup` | Crea empresa + primer admin (solo una vez) |
| `POST` | `/auth/login` | Inicia sesión |
| `POST` | `/auth/logout` | Cierra sesión (revoca los tokens emitidos) |
| `PATCH` | `/auth/me/password` | Cambia password (`currentPassword`, `newPassword` de 8 a 72 caracteres); devuelve token nuevo |
| `GET` | `/auth/me` | Usuario actual |
| `GET`/`POST`/`PATCH`/`DELETE` | `/products` | CRUD productos |
| `GET` | `/inventory/stock` | Stock actual |
| `POST` | `/inventory/movement` | Crea movimiento |
| `GET` | `/inventory/movements/pending` | Bandeja de aprobación |
| `POST` | `/sales` | Crea venta POS (idempotente) |
| `GET` | `/sales?limit=&cursor=&from=&to=` | Historial paginado: `{ items, nextCursor }` |
| `GET` | `/customers` `/providers` | Terceros |
| `POST` | `/counts` | Conteo fisico |
| `GET` | `/health` | `{ status, database }` |
| `GET` | `/network/nodes` | Nodos de la red |
| `POST` | `/network/nodes` | Registra nodo (devuelve token una sola vez) |
| `POST` | `/network/sync/submit` | Sincroniza operaciones desde una caja (max 200) |
| `POST` | `/network/sync/queue/process[/:nodeId]` | Procesa la cola pendiente (ADMIN/SUPERVISOR) |
| `GET` | `/reports/sales-by-day` | Ventas por día |
| `GET` | `/reports/top-products` | Productos más vendidos |
| `GET` | `/reports/inventory-summary` | Valor y SKUs |
| `GET` | `/reports/low-stock` | Stock bajo umbral |
| `GET` | `/audit/recent` | Log reciente (Admin/Supervisor) |

Documentación interactiva: `GET /docs` (ver `ENABLE_SWAGGER`).

Ventas: el servidor ignora los precios del cliente. En pago `CASH`, `paid_amount` es
opcional (por defecto el total); si es menor, `400 PAID_INSUFFICIENT`. Un reset de
password, desactivación o cambio de rol por un admin revoca las sesiones del usuario.

---

## Sincronización Master <-> Secundarias

Ver [backend/docs/SYNC_PROTOCOL.md](backend/docs/SYNC_PROTOCOL.md) para el detalle
completo. Resumen:

1. El admin registra la caja secundaria desde la Master (`POST /network/nodes`).
2. El backend devuelve un token en texto plano (`nsk_...`). **Solo se muestra una vez**.
3. La caja guarda ese token y lo envia en cada request como header `X-Node-Token`.
4. Las ventas offline se encolan localmente y se envian en bloques a
   `POST /network/sync/submit` con `idempotencyKey`. El servidor responde:
   - `OK` → la operación se aplicó (o ya existía).
   - `CONFLICT` → rechazo de negocio (4xx); requiere revisión manual del supervisor.
   - `ERROR` → fallo del servidor; la caja reintenta cada 30 s.
   - `SKIPPED` → tipo no soportado todavia.

   Un nodo `PAUSED` recibe `403 NODE_PAUSED`; los tokens de nodos MASTER se rechazan.

---

## Tests

```bash
cd backend
npm run test:unit         # sin base de datos
npm run test:integration  # requiere backend/.env.test apuntando a la BD inventra_test
npm test                  # ambos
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
│   │   └── modules/    auth, products, sales, inventory, counts, network, audit, reports
│   ├── tests/
│   └── docs/
├── frontend/           SvelteKit (SPA) + Tauri
│   ├── src/
│   │   ├── features/   Wizards, splash
│   │   ├── lib/        API, stores, componentes
│   │   └── routes/     Paginas (login, dashboard, products, etc.)
│   └── src-tauri/      Configuración Tauri (Rust)
├── scripts/            initdb.sql, windows/ (instalador de la caja principal)
├── docker-compose.yml
└── .github/workflows/  CI
```

---

## Licencia

Software propietario. Copyright (c) 2026 Julipv. Todos los derechos reservados. Queda prohibido copiarlo, modificarlo, distribuirlo, venderlo o sublicenciarlo sin permiso escrito de la autora; cada tienda recibe solo un derecho de uso no exclusivo e intransferible. Ver [LICENSE](LICENSE) y los textos legales en [docs/legal](docs/legal) (se regeneran desde la app con `node scripts/export-legal.mjs`).
