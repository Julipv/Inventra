# Inventra Hardening + Frontend Redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Fix every bug/security/test gap from the 2026-11-14 review and redesign the frontend for 8h+ night shifts in wholesale-market stores.

**Architecture:** Backend keeps its module layout (`routes → controller → service → repository`). New shared pieces live in `backend/src/core/` (validation, serializable retry). Frontend keeps SvelteKit SPA + Tauri; runtime config and offline queue are new `features/` modules; one token-based design system in `app.css` drives every page.

**Tech Stack:** Node 20+ / Express 5 / Prisma 6 / Postgres 16 / zod 4 / node:test · SvelteKit 2 / Svelte 5 / Tailwind 4 / axios / Tauri 2.

**Spec:** `docs/superpowers/specs/2026-11-14-hardening-redesign-design.md`

## Global Constraints

- Task IDs: B1–B9 are Tasks 1–9, F1–F6 are Tasks 10–15. In-text references use the B/F ids (note: "F2"/"F4" inside the POS keyboard-shortcut list are keyboard keys, not task ids).

- Work on branch `fix/hardening-redesign`. Commit after each task; message ends with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- No new npm dependencies except where a task names one. Use `zod` (installed) for backend validation.
- All user-facing copy in Spanish (Colombia), no tildes required but allowed; keep the existing tone.
- API envelope stays `{ status: 'success'|'fail'|'error', data?, message?, code? }`.
- Error codes are UPPER_SNAKE strings on `AppError.code`.
- DB integration tests need Postgres: `docker compose up -d postgres` (Docker Desktop must be running). Test DB URL: `postgresql://postgres:postgres@localhost:5432/inventra_test?schema=public`, applied with `npx prisma migrate deploy`.
- **Clean code (owner requirement):** no duplicated logic, no dead code, no unused exports/files/deps, no commented-out code, no comments that restate the code (keep only one-line "why" comments). Every task deletes what its change makes obsolete. Reviewers reject tasks that add duplication.
- Backend test commands: `npm run test:unit` (no DB) and `npm run test:integration` (DB). Frontend: `npm run check` and `npm run build` must pass with 0 errors.

## Review Focus

- Two cashiers selling the last unit at the same instant → exactly one sale succeeds, the other gets `INSUFFICIENT_STOCK` (never 500). Test in B3.
- POS retries the same cart after a network timeout → one sale, not two. Test in B3 (same key twice) and F4 (key reused until success).
- Secondary caja loses network mid-shift → sales queue in localStorage survive app restart and flush once back online; CONFLICT results are shown, not silently dropped. Test in F3.
- Barcode scanner types a code + Enter fast → product added once with qty 1 (or +1 if present). Test in F4.
- Count approved after sales happened in between → stock = current − sold-since + (physical − system at count time), never silently clamped. Test in B4.

---

## Backend

### Task 1 (B1): Test harness, shared core utilities, migration

**Files:**
- Create: `backend/tests/helpers/env.js`, `backend/tests/helpers/fixtures.js`, `backend/tests/unit/core.test.js`
- Create: `backend/src/core/validation/validate.js`, `backend/src/core/database/serializable.js`
- Create: `backend/prisma/migrations/20261114000000_hardening/migration.sql`
- Create: `backend/.env.test.example`
- Modify: `backend/prisma/schema.prisma`, `backend/package.json`, `.github/workflows/ci.yml`, `backend/tests/integration/network-sync.test.js` (use helpers)

**Interfaces — Produces:**
- `validate(schema: ZodSchema, data: unknown): T` — returns parsed data; on failure throws `AppError(<first issue message, prefixed by path if any>, 400, 'VALIDATION_ERROR')`.
- `runSerializable<T>(fn: (tx) => Promise<T>, { retries = 3 } = {}): Promise<T>` — `prisma.$transaction(fn, { isolationLevel: Serializable })`; retries when error code is `P2034` or message contains `40001`; after the last retry throws `AppError('Conflicto de concurrencia, intenta de nuevo', 409, 'TX_CONFLICT')`.
- `tests/helpers/env.js`: loads `.env.test` if present else `.env` via `dotenv`, sets `NODE_ENV='test'`, sets `JWT_SECRET` if missing to a 64-char test value. Every test file requires it first.
- `tests/helpers/fixtures.js`: `startServer(): Promise<{ baseUrl, close }>`, `createCompany({ stock = 100, price = 1000 }): Promise<{ company, admin, cashier, worker, product, tokens: { admin, cashier, worker } }>` (tokens via `signAccessToken`), `cleanupCompanies(): Promise<void>` (deletes everything created, in FK order: saleItem, inventoryMovement, sale, physicalCountItem, physicalCount, inventoryStock, syncQueueEntry, node, product, customer, provider, user, company), `api(baseUrl, token?)` → `{ get, post, patch, del }` returning `{ status, body }` using global `fetch`.
- Schema changes (migration SQL written by hand, then `npx prisma validate` + `npx prisma generate`):
  - `User.tokenVersion Int @default(0)`
  - `Sale.nodeId String?` + relation `node Node?` (Node gets `sales Sale[]`)
  - `enum InventoryMovementType` add `ADJUSTMENT_IN`, `ADJUSTMENT_OUT`
  - `InventoryStock.quantity Decimal @default(0) @db.Decimal(12, 2)`
  - `@@index([companyId, createdAt])` and `@@index([companyId, status])` on `InventoryMovement`; `@@index([companyId, status])` on `SyncQueueEntry`; `@@index([companyId])` on `Product`
- `package.json` scripts: `"test": "npm run test:unit && npm run test:integration"`, `"test:unit": "node --test tests/unit/"`, `"test:integration": "node --test --test-concurrency=1 tests/integration/"`; remove the fake `lint` script; `"main": "src/server.js"`, `"license": "MIT"`.
- CI backend job: after migrate, run `npm run test:unit` and `npm run test:integration` with `DATABASE_URL` pointing at `inventra_test` and `JWT_SECRET` set; delete the "Validate app loads" step.

- [ ] **Step 1:** Write `tests/unit/core.test.js`: `validate` returns parsed value for valid input; throws AppError with `statusCode 400`, `code 'VALIDATION_ERROR'` for invalid; `runSerializable` retries a fn that throws `{ code: 'P2034' }` twice then succeeds (assert called 3 times) — stub `prisma.$transaction` with `(fn) => fn({})`; after 4 failures throws code `TX_CONFLICT`.
- [ ] **Step 2:** Run `npm run test:unit` → FAIL (modules missing).
- [ ] **Step 3:** Implement `validate.js`, `serializable.js`, helpers, schema + migration, package.json, CI. Port `network-sync.test.js` to the helpers (behavior unchanged).
- [ ] **Step 4:** `npm run test:unit` → PASS. With Postgres up: `npx prisma migrate deploy && npm run test:integration` → existing sync tests PASS.
- [ ] **Step 5:** Commit `test: shared test harness, validation and serializable retry helpers, hardening migration`.

### Task 2 (B2): App bootstrap and security core

**Files:** Modify `backend/src/app.js`, `backend/src/server.js`, `backend/src/core/security/tokens.js`, `backend/src/core/middlewares/errorHandler.js` (keep the existing uncommitted JSON-parse change), `backend/src/core/middlewares/authenticate.js`, `backend/.env.example`, `.env.example`, `docker-compose.yml`. Test: `backend/tests/unit/security.test.js`, `backend/tests/integration/app.test.js`.

**Interfaces — Produces:**
- `assertJwtSecret(): void` in `tokens.js` — throws `Error` when `NODE_ENV==='production'` and secret missing, length < 32, or equal to `inventra-dev-secret-change-me` / `replace-me-with-a-64-byte-hex-secret`. Called at top of `server.js` before `listen`. Dev fallback secret only when `NODE_ENV` is `development` or `test`; any other NODE_ENV without secret throws.
- `signAccessToken(user)` adds claim `tv: user.tokenVersion ?? 0`. `requireAuth` selects `tokenVersion` and rejects with 401 `SESSION_REVOKED` when `decoded.tv !== user.tokenVersion`.
- `app.js`: `app.set('trust proxy', process.env.TRUST_PROXY || false)` (string `'1'` → number 1); global limiter 1000 req/15 min skipping `/health` and `/network/sync/*`; auth limiter applies only to `POST /auth/login` and `POST /auth/setup` (20/15 min); JSON/urlencoded limit `1mb`; Swagger mounted before the 404 handler; CORS rejection → `AppError('Origen no permitido por CORS', 403, 'CORS_REJECTED')`; `/health` returns `{ status: 'ok', database: 'connected' }` (200) or `{ status: 'error', database: 'disconnected' }` (503), using `prisma.$queryRaw\`SELECT 1\``, no counts or error text.
- `errorHandler`: P2002 → 409 `DUPLICATE`; P2003 → 409 `IN_USE` message `'El registro esta en uso por otros datos y no se puede eliminar'`; P2025 → 404; `PrismaClientValidationError` → 400 `VALIDATION_ERROR`; P2034 → 409 `TX_CONFLICT`.
- `docker-compose.yml`: the `JWT_SECRET` `:?` message contains `: ` and breaks YAML parsing — shorten it to `${JWT_SECRET:?Define JWT_SECRET en .env}`; `docker compose config` must succeed.
- Env docs gain `TRUST_PROXY`, `REPORT_TZ=America/Bogota`, `ENABLE_SWAGGER`.

- [ ] **Step 1:** Tests — unit: `assertJwtSecret` throws in production with placeholder/short/missing, passes with 64-hex. Integration: `GET /health` → 200 body has no `diagnostics`; `GET /docs.json` → 200 in test env; `GET /nope` → 404; token signed with `tv: 0` rejected with 401 `SESSION_REVOKED` after `prisma.user.update({ tokenVersion: 1 })`; invalid JSON body → 400.
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement. **Step 4:** `npm test` → PASS.
- [ ] **Step 5:** Commit `fix(api): secure bootstrap, health, swagger order, session revocation, error mapping`.

### Task 3 (B3): Sales — server-side pricing, no sync gate, idempotency, pagination

**Files:** Modify `backend/src/modules/sales/{sales.service,sales.repository,sales.validators,sales.controller}.js`. Test: `backend/tests/integration/sales.test.js`, `backend/tests/unit/sales-pricing.test.js`.

**Interfaces:**
- Consumes: `validate`, `runSerializable` (B1).
- Produces:
  - `saleSchema` (zod) in `sales.validators.js`: `{ items: [{ productId: uuid string, quantity: number >0 ≤100000 }] 1..100, payment_method?: enum CASH|CARD|TRANSFER|MIXED|OTHER (default CASH), customer_id?: string|null, idempotency_key?: string 8..100, paid_amount?: number ≥0, notes?: string ≤500 }`. Any client `unitPrice/subtotal/total/change_amount` keys are ignored (`.passthrough()` not used; zod strips them).
  - `mergeItems(items) → items` (sum quantities of repeated `productId`) and `computeTotals(lines: {quantity, unitPrice}[], paymentMethod, paidAmount?) → { subtotal, total, paidAmount, changeAmount }` exported from `sales.validators.js` (pure, rounded to 2 decimals). For `CASH`: `paidAmount` required ≥ total else `AppError('El pago es insuficiente', 400, 'PAID_INSUFFICIENT')`; other methods: `paidAmount = total`, change 0.
  - `salesService.createSale(body, userId, { nodeId = null } = {})` — validates, merges, then repository inside `runSerializable` loads each product (`isActive`, same company) and uses `product.price` as `unitPrice`; stock checked against merged quantity; `Sale.nodeId = nodeId`. Remove the sync gate and the `skipSyncGate` option entirely; keep `queueSyncEvent` only when `nodeId` is null. On P2002 for `(companyId, idempotencyKey)` re-read and return the existing sale.
  - `salesService.getSales(companyId, { limit = 50 (max 200), cursor?, from?, to? }) → { items, nextCursor }` ordered by `createdAt desc, id desc`. Controller reads query params.
  - `getSaleById` → 404 `'Venta no encontrada'` when missing.
- Remove `SYNC_PENDING` from `network.service.js` `CONFLICT_CODES`.

- [ ] **Step 1: Tests.** Unit: `mergeItems` sums duplicates; `computeTotals` CASH with paid 5000 total 4200 → change 800; CASH paid 100 total 4200 → throws `PAID_INSUFFICIENT`; CARD → paid = total. Integration (product price 1000, stock 5): sale with `unitPrice: 1` in body → `total` is `1000×qty`; two consecutive master sales both 201 (regression C1); same `idempotency_key` twice → same sale id, stock decremented once; `Promise.all` of two sales of qty 3 each with stock 5 → one 201, one 400 `INSUFFICIENT_STOCK`, no 500; items `[{p,2},{p,2}]` → one SaleItem qty 4; `payment_method: 'BITCOIN'` → 400 `VALIDATION_ERROR`; `GET /sales/<random uuid>` → 404; `GET /sales?limit=1` returns `nextCursor`.
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement. **Step 4:** `npm test` → PASS.
- [ ] **Step 5:** Commit `fix(sales): server-side pricing, remove sync gate, idempotency race, pagination`.

### Task 4 (B4): Inventory movements and physical counts

**Files:** Modify `backend/src/modules/inventory/*`, `backend/src/modules/counts/*`, `backend/src/shared/constants/roles.constants.js`. Test: `backend/tests/integration/inventory-counts.test.js`, `backend/tests/unit/stock-math.test.js`.

**Interfaces — Produces:**
- `calculateNewStockQuantity(type, current, qty)` exported from `inventory.repository.js`: `PURCHASE, RETURN, ADJUSTMENT_IN` add; `SALE, LOSS, DAMAGE, ADJUSTMENT_OUT, ADJUSTMENT` subtract.
- `MOVEMENT_TYPES_REQUIRING_APPROVAL = [LOSS, DAMAGE, ADJUSTMENT_IN, ADJUSTMENT_OUT]`. `MOVEMENT_CREATE_ROLES`: remove `SALE` key (manual SALE → 400 `'Las ventas se registran desde el POS'`, code `SALE_VIA_POS`); `ADJUSTMENT` key removed (legacy value rejected on create); `WORKER` added to `PURCHASE, LOSS, DAMAGE, ADJUSTMENT_IN, ADJUSTMENT_OUT`.
- `movementSchema` zod: `{ product_id: string, type: enum, quantity: number >0 ≤100000, unit_price?: number ≥0, notes?: string ≤500 }`.
- All inventory/count transactions use `runSerializable`.
- Counts: `countSchema` `{ items: [{ productId, physicalQuantity: number ≥0 }] 1..1000, notes? }`; duplicate productId → 400 `DUPLICATE_ITEM`. `systemQuantity` is read from `InventoryStock` at creation (client value ignored). Approval: `newQty = currentQty + difference`; if `newQty < 0` throw 409 `COUNT_STALE` `'El stock cambio desde el conteo; realiza un conteo nuevo'`. Movement type `ADJUSTMENT_IN` when difference > 0, `ADJUSTMENT_OUT` when < 0, quantity `abs(difference)`. Reject uses the same transaction check (status PENDING) — no separate pre-read.

- [ ] **Step 1: Tests.** Unit: stock math for each type. Integration: `ADJUSTMENT_IN` qty 3 approved → stock +3; worker creates `LOSS` → 201 PENDING; cashier creates `SALE` movement → 400 `SALE_VIA_POS`; count with stock 10, physical 8, then a sale of 2, then approve → stock 6 and movement `ADJUSTMENT_OUT` qty 2; count sent with `systemQuantity: 999` stores 10; count physical 0 with stock 3, then sell 3, approve → 409 `COUNT_STALE`; duplicate product in count → 400.
- [ ] **Step 2–4:** FAIL → implement → `npm test` PASS.
- [ ] **Step 5:** Commit `fix(inventory): directional adjustments, server-side count baseline, worker permissions`.

### Task 5 (B5): Network / sync security

**Files:** Modify `backend/src/modules/network/*`, `backend/src/core/middlewares/authenticateNode.js`. Test: extend `backend/tests/integration/network-sync.test.js`.

**Interfaces — Produces:**
- `authenticateNode(token)` rejects `status === 'PAUSED'` with 403 `NODE_PAUSED`, and nodes with `role === 'MASTER'` with 403 `NODE_NOT_SECONDARY`.
- Heartbeat via node token: `req.params.nodeId !== req.node.id` → 403 `NODE_MISMATCH`. Heartbeat body zod: `{ status?: ONLINE|OFFLINE|PAUSED, metadata?: record }` (a node may not set itself PAUSED → ignore `PAUSED` from node token).
- `submitSyncOperations(companyId, nodeId, operations)`: zod `operations` array max 200; calls `salesService.createSale(payload, userId, { nodeId })`; operation user must exist, be active, have role in `CASHIER, BILLETERA, SUPERVISOR, ADMIN` (unchanged) — impersonation is mitigated by recording `nodeId` on the sale; result entries unchanged.
- Routes: add `POST /network/sync/queue/process` (no nodeId) next to the `:nodeId` variant. `registerNode` zod: `{ name 2..80, role MASTER|SECONDARY, endpoint?: url|null }`.

- [ ] **Step 1: Tests:** paused node → 403 `NODE_PAUSED`; node A heartbeat on node B → 403; synced sale has `nodeId` = submitting node and price from DB; 201 operations → 400; `POST /network/sync/queue/process` → 200.
- [ ] **Step 2–4:** FAIL → implement → PASS.
- [ ] **Step 5:** Commit `fix(network): node status, heartbeat ownership, sale origin, process route`.

### Task 6 (B6): Auth, users, companies

**Files:** Modify `backend/src/modules/auth/*`, `backend/src/modules/users/*`, `backend/src/modules/companies/*`. Test: `backend/tests/integration/auth-users.test.js`.

**Interfaces — Produces:**
- zod schemas: password `string 8..72`; email normalized lowercase/trim; names `2..120`.
- `POST /auth/setup` runs in a transaction that first executes `SELECT pg_advisory_xact_lock(814)`; second concurrent call → 409.
- `PATCH /auth/me/password` `{ currentPassword, newPassword }` → 200 and returns a fresh token; wrong current → 400 `WRONG_PASSWORD`.
- `POST /auth/logout` increments the caller's `tokenVersion`. Admin password reset, deactivate, and role change increment the target's `tokenVersion`.
- Login: when user not found, still run `bcrypt.compare` against a fixed dummy hash (equal timing).
- Remove unused `createCompany` / `getAllCompanies` from companies service/repository if no route uses them.

- [ ] **Step 1: Tests:** two parallel `/auth/setup` on an empty company table are not testable in shared DB → instead unit-test that the service issues the advisory lock (stub tx.$executeRaw and assert call); token invalid after logout (401 `SESSION_REVOKED`); change own password with wrong current → 400; 73-char password → 400; non-string email `{}` → 400 (not 500).
- [ ] **Step 2–4:** FAIL → implement → PASS.
- [ ] **Step 5:** Commit `fix(auth): password change, logout revocation, setup lock, input validation`.

### Task 7 (B7): Products, customers, providers, reports, audit

**Files:** Modify `backend/src/modules/{products,customers,providers,reports}/*`. Test: `backend/tests/integration/catalog-reports.test.js`, `backend/tests/unit/reports-tz.test.js`.

**Interfaces — Produces:**
- Products: `productCreateSchema` (name 2..120, code 2..40 trimmed, unit enum, price 0..1e9, category?, provider_id?) and `productUpdateSchema = productCreateSchema.partial()` + `isActive?: boolean` + `providerId?` ; PATCH with only `{ price }` works. POST requires `PRODUCT_MANAGER_ROLES` at route level.
- Customers/providers: zod schemas; repositories receive explicit fields (no `...data` spread with companyId); create/update roles: `ADMIN, SUPERVISOR, CASHIER, BILLETERA`; delete roles: `ADMIN, SUPERVISOR`; update/delete `where: { id, companyId }` via `updateMany/deleteMany` + count check (404 when 0); delete with references → 409 `IN_USE` (from B2 mapping).
- Reports: `dayKey(date: Date, tz = process.env.REPORT_TZ || 'America/Bogota'): 'YYYY-MM-DD'` using `Intl.DateTimeFormat('en-CA', { timeZone })`, exported from `reports.service.js`; `salesByDay` groups with it. `inventorySummary.items` only active products (same filter as totals).

- [ ] **Step 1: Tests:** unit `dayKey(new Date('2026-11-15T03:00:00Z'))` → `'2026-11-14'`. Integration: PATCH product `{ price: 2000 }` → 200; cashier POST product → 403; worker DELETE customer → 403; POST customer with `companyId: <other company>` creates it in the caller's company; delete customer with a sale → 409 `IN_USE`.
- [ ] **Step 2–4:** FAIL → implement → PASS.
- [ ] **Step 5:** Commit `fix(catalog): partial product updates, tenant-safe third parties, role checks, report timezone`.

### Task 8 (B8): Seed and docs

**Files:** Modify `backend/prisma/seed.js` (keep the new realistic data from the working tree), `README.md`, `CHANGELOG.md`, `backend/docs/SYNC_PROTOCOL.md`, `.gitignore`.

- Seed: if a company exists and `--reset` flag absent → print message and exit 0 without changes; with `--reset` and `NODE_ENV==='production'` → exit 1 `'--reset no permitido en produccion'`; with `--reset` otherwise → wipe (FK order incl. physicalCountItem) and reseed. Script `"seed:reset": "node prisma/seed.js --reset"`.
- README: credentials match seed (`admin@laesquina.local / admin12345`, `ana.lopez@laesquina.local / supervisor123`, `pedro.ramirez@laesquina.local / cajero12345`); roles table matches B4 (WORKER movements); new endpoints (`PATCH /auth/me/password`, `/sales` pagination, `POST /network/sync/queue/process`); new env vars; test commands. Remove "sin Zod" from CHANGELOG; add `[1.1.0] - 2026-11-14` entry summarizing this branch. SYNC_PROTOCOL: prices taken from Master DB, `NODE_PAUSED`, `Sale.nodeId`, max 200 ops.
- `.gitignore`: add `.logs.*`, `*.err`, `*.out`.
- [ ] **Step 1:** Implement. **Step 2:** `node prisma/seed.js` twice on a seeded DB → second run prints skip message; `NODE_ENV=production node prisma/seed.js --reset` exits 1. **Step 3:** Commit `chore: safe seed, docs aligned with code`.

### Task 9 (B9): Backend cleanup

**Files:** Delete `backend/src/lib/synchronizer/` (not required anywhere), `backend/scripts/` (list-routes, load-modules, smoke — unreferenced; B2 integration tests cover their purpose). Modify any module with duplicated helpers.

- Extract the repeated "user exists in company with role" check (`validateProductManager`, `validateUserRole`, `validateMovementReferences` user part, sales `validateSaleReferences` user part) into one `findActiveUserWithRole(client, { companyId, userId, roles })` in `backend/src/core/security/users.js`; route-level `requireRoles` already guarantees role for HTTP callers, so drop service-level re-checks that duplicate it where `req.user` is the actor.
- Remove repeated `if (!companyId) throw ...` guards in services (companyId always comes from `req.user`/`req.node`).
- Remove comments that restate code; keep file header only where it says something non-obvious.
- Remove unused exports (grep each export for usages).
- [ ] **Step 1:** Implement. **Step 2:** `npm test` PASS. **Step 3:** Commit `refactor(api): remove dead code and duplicated checks`.

---

## Frontend

Frontend implementers MUST invoke the skills `impeccable`, `craft`, and `design-taste-frontend` (Skill tool) before writing UI code in F2, F4, F5, and follow them unless they conflict with this plan.

### Task 10 (F1): Runtime config, API client, startup flow, dead code removal

**Files:**
- Modify: `frontend/src/lib/services/config/{config.service,types}.ts`, `frontend/src/lib/api/client.ts`, `frontend/src/lib/api/network.ts`, `frontend/src/routes/+layout.svelte`, `frontend/src/routes/+layout.ts`, `frontend/src/routes/+page.ts`, `frontend/src/routes/splash/+page.svelte`, `frontend/src/features/splash/services/startup.ts`, `frontend/src/features/setup/components/{MasterSetupStep,SecondarySetupStep,SummaryStep}.svelte`, `frontend/src-tauri/{tauri.conf.json,src/lib.rs}`, `frontend/package.json`
- Delete: empty `frontend/src/features/*/index.ts` and `types.ts` files nothing imports; `frontend/src/lib/layout/`; whichever duplicate of `AppLayout`/`Header`/`Sidebar`/`MasterSetupStep`/stepper is not imported (keep one of each); `frontend/src/features/dev/` and `routes/dev/` if only a demo; `frontend/pnpm-lock.yaml`; unused deps (verify with grep before removing: `@tanstack/svelte-query`, `@tanstack/table-core`, `dayjs`, `zod`, `svelte-sonner`).

**Interfaces — Produces:**
- `AppConfig = { installed: boolean; nodeRole: 'MASTER'|'SECONDARY'|null; apiBaseUrl: string; nodeId: string|null; nodeToken: string|null; nodeName: string|null; version: string }`.
- `configService.load(): AppConfig` (sync, from `localStorage['inventra.config']`, defaults: `installed:false, nodeRole:null, apiBaseUrl: import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000'`), `configService.save(patch: Partial<AppConfig>): AppConfig`, `configService.reset()`. All storage access in try/catch.
- `client.ts`: request interceptor sets `config.baseURL = configService.load().apiBaseUrl` per request. `nodeApi` axios instance (same baseURL logic) adds `X-Node-Token` from config; `networkApi.submitSync` and node heartbeat use it. 401 handling skips redirect for `nodeApi`. `processSync()` without id calls `/network/sync/queue/process`.
- Startup (`startup.ts`): real steps — load config → if not installed go `/setup`; `GET /health` (3 retries, 1 s apart) → if down show "No se puede conectar con la Master en <url>" with Retry and "Cambiar servidor" (edit `apiBaseUrl`); else go `/login` or `/dashboard`. `/` routes to `/splash`. `+layout.ts` exports `ssr = false`, `prerender = false`.
- Master setup: after `/auth/setup` success → `configService.save({ installed: true, nodeRole: 'MASTER' })`. Secondary setup: validate URL by `GET <url>/health`, call new backend `GET /network/nodes/self` (node-token auth via `authenticateNodeToken`, returns sanitized node; add route + controller in this task) to validate the token, then save `{ installed: true, nodeRole: 'SECONDARY', apiBaseUrl, nodeToken, nodeId: node.id, nodeName: node.name }`. Invalid token → "Token de nodo invalido".
- Tauri: `productName`/window title `Inventra`, window 1280×800, `minWidth` 1024, `minHeight` 680, CSP `default-src 'self'; connect-src 'self' http: https: ws:; img-src 'self' data:; style-src 'self' 'unsafe-inline'; font-src 'self' data:`; remove `greet`.

- [ ] **Step 1:** Implement. **Step 2:** `npm run check` 0 errors; `npm run build` OK; manual: clear storage → app opens `/setup`; secondary setup with wrong URL shows error. **Step 3:** Commit `feat(frontend): runtime config, real startup, secondary setup; remove dead code`.

### Task 11 (F2): Design system and app shell

**Files:** Modify `frontend/src/app.css`, `frontend/src/lib/stores/theme.store.ts`, the kept `AppLayout`, `Sidebar`, `Header`, `UserMenu`, `ThemeSwitcher`; create `frontend/src/lib/components/ui/Modal.svelte`, `frontend/src/lib/components/ui/` primitives the redesign needs (Button/Input already exist — restyle, don't duplicate).

**Decisions (pinned):**
- Tokens as CSS custom properties on `:root[data-theme="dark"]` (default) and `:root[data-theme="light"]`, consumed by Tailwind 4 `@theme` mapping.
  - Dark: `--bg #131416`, `--surface #1b1c1f`, `--surface-2 #232428`, `--border #2e3035`, `--text #e7e3da`, `--text-muted #a19d93`, `--accent #d4a35a`, `--accent-contrast #1a1408`, `--success #8bbf94`, `--warning #e0915a`, `--danger #e07b70`, `--focus #e9c27f`.
  - Light: `--bg #f4f1ea`, `--surface #fdfbf6`, `--surface-2 #efebe2`, `--border #ddd7cb`, `--text #2b2924`, `--text-muted #6d685e`, `--accent #9a6a1f`, `--accent-contrast #fffaf0`, `--success #3f7a4b`, `--warning #a85a20`, `--danger #a8463c`, `--focus #9a6a1f`.
  - Every text/background pair used must meet WCAG AA (4.5:1 body, 3:1 large); adjust a token by the minimum needed if a check fails and note it in the commit.
- Type: Inter (already installed via @fontsource), base 16 px, line-height 1.5, `font-variant-numeric: tabular-nums` on all money/quantity cells; scale 13/14/16/18/22/28/36.
- Hit targets ≥ 44 px; visible focus ring 2 px `--focus`; motion ≤ 150 ms opacity/transform only, disabled under `prefers-reduced-motion`.
- Theme store: default `dark`; respects stored choice; toggle in header.
- `Modal.svelte` built on native `<dialog>` (Esc closes, focus trapped by the browser, `aria-labelledby`); replaces every clickable-`div` modal (fixes the 15 a11y warnings in F4/F5).
- Shell: left sidebar (collapsible to icons, role-filtered nav using `@lucide/svelte` icons), top bar with page title, connection status dot (Master reachable / secondary queue count from F3 store), theme toggle, user menu.

- [ ] **Step 1:** Implement. **Step 2:** `npm run check` 0 errors; build OK; screenshot both themes of the shell (use `run` skill or Chrome) and confirm contrast. **Step 3:** Commit `feat(ui): calm night-shift design system and app shell`.

### Task 12 (F3): Offline sales queue for secondary cajas

**Files:** Create `frontend/src/features/offline/{queue.ts,queue.store.ts,queue.test.ts}`; add `vitest` dev dependency (only new dep allowed) with `"test": "vitest run"` script; CI frontend job runs `npm test`.

**Interfaces — Produces:**
- `type QueuedSale = { idempotencyKey: string; type: 'SALE'; createdAt: string; attempts: number; lastStatus: 'PENDING'|'ERROR'|'CONFLICT'; lastReason?: string; data: { userId: string; items: {productId: string; quantity: number}[]; paymentMethod: string; paidAmount?: number; customerId?: string|null } }`
- `offlineQueue.enqueue(sale)`, `offlineQueue.list()`, `offlineQueue.flush(submit: (ops) => Promise<SyncResult>)` → removes `OK` entries, marks `CONFLICT` (kept for display, not resent until user taps "Reintentar" or "Descartar"), keeps `ERROR` with `attempts+1`. Persisted in `localStorage['inventra.offlineQueue']` (try/catch). Never flushes concurrently (in-flight guard).
- `queueStore` (Svelte store) exposes `{ pending, conflicts, flushing, lastSyncAt }`; on secondary nodes starts a 30 s interval + `window 'online'` listener calling `flush(networkApi.submitSync)`.

- [ ] **Step 1:** Vitest tests: enqueue persists across a fresh module load (re-import with same storage mock); flush with results `[OK, CONFLICT, ERROR]` leaves CONFLICT+ERROR, ERROR attempts=1; concurrent `flush` calls submit once.
- [ ] **Step 2–4:** FAIL → implement → `npm test` PASS.
- [ ] **Step 5:** Commit `feat(offline): persistent sales queue for secondary cajas`.

### Task 13 (F4): POS redesign and fixes

**Files:** Modify `frontend/src/routes/pos/+page.svelte` (split into `frontend/src/features/pos/{Cart.svelte,Catalog.svelte,Checkout.svelte,cart.ts,cart.test.ts}`), `frontend/src/lib/api/sales.ts`.

**Interfaces:**
- Consumes: `offlineQueue`, `configService`, `Modal`.
- Produces `cart.ts` pure functions: `addProduct(cart, product) → cart` (+1 if present, capped at stock), `setQty(cart, id, qty)`, `removeLine`, `totals(cart) → { subtotal, items }`, `findByCode(products, code)` (exact, case-insensitive on `code`).
- Behavior: idempotency key created when the cart gets its first line and kept until a sale succeeds or the cart is cleared; Enter in search with exact code match adds it and clears search (barcode); keyboard: `F2` focus search, `F4` open checkout, `Esc` close, `+/-` on selected line; paid-amount field only for CASH with quick buttons (exact, next 1.000, 2.000, 5.000, 10.000, 20.000, 50.000 COP); stock shown per product, out-of-stock disabled; totals at 36 px tabular. Client stops sending `unitPrice/subtotal/total/change_amount`. On secondary with network error (`ApiError.status === 0`) → `offlineQueue.enqueue` and show "Venta guardada sin conexion — se enviara automaticamente". Receipt modal shows server-returned totals.

- [ ] **Step 1:** Vitest: add same product twice → qty 2 (regression C5); cap at stock; `findByCode` matches `'7702001001234'`; key unchanged after adding a second line.
- [ ] **Step 2–4:** FAIL → implement → PASS; `npm run check` 0 errors.
- [ ] **Step 5:** Commit `feat(pos): keyboard/barcode-first POS, stable idempotency, offline fallback`.

### Task 14 (F5): Redesign remaining pages

**Files:** Modify every `frontend/src/routes/*/+page.svelte` except `pos` (login, setup wizard steps, splash, dashboard, products, inventory, sales, users, network, reports, settings, company, audit, backup) and `frontend/src/lib/api/{inventory,sales,auth}.ts`.

- Apply F2 tokens/components; replace all modal divs with `Modal`; tables with sticky header, zebra via `--surface-2`, right-aligned tabular numbers; empty/loading/error states on every list.
- API alignment: movement types `PURCHASE, RETURN, LOSS, DAMAGE, ADJUSTMENT_IN, ADJUSTMENT_OUT` (no `SALE`, labels "Entrada por ajuste"/"Salida por ajuste"); counts send only `physicalQuantity`; sales page uses paginated `{ items, nextCursor }` with "Cargar mas"; settings page gets "Cambiar mi contrasena" (`PATCH /auth/me/password`, store new token) and "Servidor" (edit `apiBaseUrl`, test with `/health`); network page shows offline queue conflicts (secondary) with Reintentar/Descartar and uses `processSync()` without id; handle `SESSION_REVOKED`/401 by returning to login.
- [ ] **Step 1:** Implement. **Step 2:** `npm run check` → 0 errors **and 0 warnings**; `npm run build` OK; screenshots of dashboard, products, inventory in both themes. **Step 3:** Commit `feat(ui): redesign all pages on the shared design system`.

### Task 15 (F6): Frontend lint + final verification

**Files:** Create `frontend/eslint.config.js` (flat config: `@eslint/js` recommended, `typescript-eslint` recommended, `eslint-plugin-svelte` recommended), `frontend/.prettierrc` (tabs, printWidth 110, svelte plugin); scripts `"lint": "eslint ."`, `"format": "prettier --write ."`; CI frontend job runs `npm run lint`, `npm test`, `npm run check`, `npm run build`.
- [ ] **Step 1:** Run `npm run lint`; fix errors (warnings may remain, listed in commit body). **Step 2:** Full verification: backend `npm test` (DB up), frontend lint/test/check/build. **Step 3:** Commit `chore(frontend): eslint + prettier, CI runs full checks`.
