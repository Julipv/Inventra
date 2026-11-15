# Inventario intuitivo Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Stock editable de forma clara (sumar/restar con vista previa), aprobaciones opcionales con reglas reales, ayuda "?" y un diseño propio.

**Architecture:** La regla de aprobación vive en una función pura del repositorio de inventario, evaluada dentro de la transacción. El frontend usa un único `MovementDialog` para el botón general y las acciones por fila. El rediseño se hace en tokens y componentes base para llegar a todas las pantallas.

**Tech Stack:** Express + Prisma (Postgres), node:test; SvelteKit 5 (runes) + Tailwind v4, Tauri.

**Spec:** `docs/superpowers/specs/2026-11-15-inventario-intuitivo-design.md`

## Global Constraints
- `applyStockChange` sigue siendo el único que escribe `InventoryStock`; nunca negativo.
- Todo movimiento se persiste (`InventoryMovement`), aprobado al instante o pendiente.
- Migración solo aditiva: `Company.requireMovementApproval Boolean @default(true)`.
- Sin dependencias nuevas. Textos en español con tildes/ñ.
- Se conservan: conteos, aprobar/rechazar, Auditoría, permisos por rol, tema oscuro, impresión, offline.

## Review Focus
- Salida mayor al stock → bloqueada en UI y 400 en backend (cubierto por test existente de stock insuficiente).
- Primera carga solo aplica a *entradas* sin fila de stock; una salida sobre producto sin stock sigue fallando.
- Con aprobaciones apagadas, un conteo se aplica al crearlo y genera sus movimientos `APPROVED`.
- Usuario no ADMIN no puede cambiar `requireMovementApproval` (ruta ya es ADMIN-only).
- "Corregir" con la misma cantidad → no envía nada.

---

### Task 1: Regla de aprobación y política de empresa (backend)

**Files:**
- Modify: `backend/prisma/schema.prisma` (Company) + nueva migración `add_require_movement_approval`
- Modify: `backend/src/modules/inventory/inventory.repository.js`, `inventory.service.js`
- Modify: `backend/src/modules/counts/counts.repository.js`
- Modify: `backend/src/modules/companies/companies.validators.js`, `companies.routes.js`, `companies.controller.js`
- Test: `backend/tests/unit/stock-math.test.js`, `backend/tests/integration/inventory-counts.test.js`

**Interfaces:**
- Produces: `resolveMovementStatus({ type, role, approvalsRequired, hasStock }) -> 'APPROVED'|'PENDING'` (exportada del repositorio).
- Produces: `GET /companies/me/policy` (cualquier autenticado) → `{ requireMovementApproval: boolean }`, registrada antes de `requireRoles(ADMIN)`.
- Produces: `GET /inventory/stock` lista todos los productos activos: `{ productId, quantity, product }`, `quantity` 0 si no hay fila.
- Produces: `PATCH /companies/me` acepta `requireMovementApproval: boolean`.

- [ ] **Step 1: Tests unitarios** de `resolveMovementStatus`: ADMIN+LOSS → APPROVED; CASHIER+LOSS+aprobación on → PENDING; CASHIER+ADJUSTMENT_IN+`hasStock:false` → APPROVED; CASHIER+LOSS+`hasStock:false` → PENDING; WORKER+DAMAGE+`approvalsRequired:false` → APPROVED; PURCHASE → APPROVED siempre.
- [ ] **Step 2: Tests de integración:** admin crea `ADJUSTMENT_OUT` → 201 `APPROVED` y stock baja; tras `PATCH /companies/me {requireMovementApproval:false}`, worker `LOSS` → `APPROVED`, y cashier `POST /counts` → conteo `APPROVED` con stock ajustado; `GET /inventory/stock` incluye producto recién creado con quantity 0; `GET /companies/me/policy` responde 200 a cashier.
- [ ] **Step 3: Correr y ver fallar** — `cd backend && npm test` → fallan los nuevos.
- [ ] **Step 4: Implementar.** `createMovement` del repositorio recibe `role` (del usuario validado por `findActiveUserWithRole`) y lee `company.requireMovementApproval` y la fila de stock dentro de `tx`; el servicio deja de calcular `status`. Extraer el cuerpo de `approveCount` a `applyCount(tx, {companyId, countId, reviewedById})`; `createCount` lo llama si el creador es ADMIN o la empresa no exige aprobación. `getStock` consulta `product.findMany({companyId,isActive:true}, include stocks filtrado por empresa)` y mapea a la forma actual.
- [ ] **Step 5: Correr** — `npm test` → PASS (incluye los existentes; el de "worker LOSS PENDING" sigue válido).
- [ ] **Step 6: Commit** `feat(inventory): auto-approval rules and optional approvals`.

### Task 2: Componente de ayuda "?"

**Files:**
- Create: `frontend/src/lib/components/ui/Help.svelte`

**Interfaces:**
- Produces: `<Help title?: string>{texto}</Help>` — botón `?` (aria-label "Ayuda: {title}") que abre popover; Esc y clic fuera cierran; `aria-expanded`.

- [ ] **Step 1: Implementar** con `popover` nativo HTML (sin deps).
- [ ] **Step 2: Verificar** `cd frontend && npm run check` → 0 errores.
- [ ] **Step 3: Commit** `feat(ui): contextual help popover`.

### Task 3: MovementDialog + pantalla Inventario + interruptor en Empresa

**Files:**
- Create: `frontend/src/features/inventory/MovementDialog.svelte`
- Create: `frontend/src/features/inventory/movement.ts` + `movement.test.ts`
- Modify: `frontend/src/lib/api/inventory.ts`, `frontend/src/lib/api/companies.ts` (o donde viva el cliente de empresa)
- Modify: `frontend/src/routes/inventory/+page.svelte`, `frontend/src/routes/company/+page.svelte`

**Interfaces:**
- Consumes: Task 1 endpoints; Task 2 `Help`.
- Produces: `REASONS: { direction: 'in'|'out', type: NewMovementType, label: string, hint: string }[]` — in: PURCHASE "Llegó mercancía", RETURN "Devolución de cliente", ADJUSTMENT_IN "Ajuste a favor"; out: LOSS "Vencido o perdido", DAMAGE "Dañado", ADJUSTMENT_OUT "Ajuste en contra".
- Produces: `previewStock(current: number, delta: number, direction: 'in'|'out'|'set') -> { after: number, change: number, valid: boolean }` (set = cantidad contada; change con signo).
- Produces: `MovementDialog` props `{ open: boolean, stock: StockItem[], product?: StockItem, mode?: 'in'|'out'|'set', autoApplies: boolean, onDone: (msg: string) => void }`.

- [ ] **Step 1: Test** `movement.test.ts`: `previewStock(12,3,'out')` → `{after:9,change:-3,valid:true}`; `(2,5,'out')` → `valid:false`; `(12,15,'set')` → `{after:15,change:3}`; `(12,12,'set')` → `change:0, valid:false`.
- [ ] **Step 2: Correr** `npx vitest run src/features/inventory/movement.test.ts` → FAIL; implementar `movement.ts`; → PASS.
- [ ] **Step 3: MovementDialog:** paso 1 dos botones grandes "＋ Sumar al stock" / "－ Restar del stock" (o "Corregir cantidad" si mode=set); motivo con `hint` ("suma"/"resta"); buscador de producto mostrando stock actual (omitido si `product` dado); cantidad; costo solo en PURCHASE; nota; vista previa `Hay X → ±N → Quedarían Y` en color de éxito/peligro; leyenda "Se aplica ya" o "Quedará pendiente de aprobación" (PURCHASE/RETURN siempre "se aplica ya"); botón deshabilitado si `!valid`. `set` envía ADJUSTMENT_IN/OUT con `|change|`.
- [ ] **Step 4: Inventario:** reemplazar el modal viejo por `MovementDialog`; columna de cantidad grande; acciones por fila ＋ / － / ✎; mantener pestañas Existencias/Por aprobar/Conteos (ocultar "Por aprobar" si política off y 0 pendientes). `autoApplies = role==='ADMIN' || !policy.requireMovementApproval`.
- [ ] **Step 5: Empresa:** interruptor "Exigir aprobación de movimientos" con `Help`; al apagar, `ConfirmDialog` "Cualquier persona con permiso podrá cambiar el stock sin revisión. Los movimientos se siguen guardando en Auditoría."
- [ ] **Step 6: Verificar** `npm run check` → 0 errores.
- [ ] **Step 7: Commit** `feat(inventory): intuitive add/remove/correct stock dialog`.

### Task 4: Diseño propio (tokens + componentes base + layout)

**Files:**
- Modify: `frontend/src/app.css`, `frontend/src/lib/components/ui/*.svelte`, `frontend/src/lib/components/layout/*.svelte`

- [ ] **Step 1:** Cargar skill `impeccable` (y `craft`) y aplicar: nueva paleta (salir del beige/ámbar), menos tarjetas (Panel con borde/sin sombra donde sobre), tablas planas, jerarquía por tipografía y números tabulares; claro y oscuro; impresión intacta.
- [ ] **Step 2: Verificar** `npm run check` y abrir la app (skill `run`) revisando Inventario, POS y Dashboard en claro/oscuro.
- [ ] **Step 3: Commit** `style: distinctive visual system`.

### Task 5: "?" en pantallas clave

**Files:** `frontend/src/lib/components/layout/Header.svelte` (prop de ayuda por página o mapa ruta→texto) y botones no obvios en POS, Caja, Conteos, Por aprobar, Usuarios, Red, Respaldo.

- [ ] **Step 1:** Mapa `PAGE_HELP: Record<string,string>` junto a `nav.ts`, Header muestra `Help` según ruta; añadir `Help` inline en acciones no obvias.
- [ ] **Step 2: Verificar** `npm run check` → 0 errores.
- [ ] **Step 3: Commit** `feat(ui): contextual help across screens`.
