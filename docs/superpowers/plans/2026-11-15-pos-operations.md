# POS Operations Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Count approval UI, Colombian IVA (price-inclusive), sale void and partial returns, per-user cash sessions (arqueo), Windows Master installer, Tauri desktop build — DIAN excluded.

**Architecture:** Backend keeps `routes → controller → service → repository` modules; a new `cash` module owns cash sessions; returns/void live in `sales`. All money is computed server-side inside `runSerializable`, and all stock writes go through `applyStockChange` (inventory.repository). Frontend reuses the design system (`app.css` tokens, `lib/components/ui/*`), `lib/format.ts`, `nav.ts` role lists.

**Tech Stack:** Node 22 / Express 5 / Prisma 6 / Postgres / zod 4 / node:test · SvelteKit 2 / Svelte 5 / Tailwind 4 / vitest · Tauri 2 · PowerShell 5.1.

**Spec:** `docs/superpowers/specs/2026-11-15-pos-operations-design.md`

## Global Constraints

- Branch `feat/pos-operations`. Commit per task; messages end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- No new npm dependencies. zod for validation (Spanish locale global). Reuse `validate`, `fields.js`, `round2`, `runSerializable`, `applyStockChange`, `findActiveUserWithRole`, `MANAGER_ROLES`, `SALE_ROLES`.
- companyId always from `req.user` / `req.node`, never the body.
- Error codes UPPER_SNAKE on `AppError.code`; user copy Spanish (Colombia).
- **Clean code (owner requirement):** no duplicated logic, no dead code, no unused exports/files, no restating comments; delete what a change makes obsolete.
- Backend tests: `npm run test:unit`, `npm run test:integration` (Postgres container `inventra-db`, DB `inventra_test`). Frontend: `npm run lint`, `npm test`, `npm run check` (0 errors, 0 warnings), `npm run build`.
- Migrations hand-written SQL + `npx prisma validate` + `prisma migrate deploy` on `inventra_test` and `inventra`. Never reset/drop the dev DB.
- Money: 2 decimals via `round2`; COP display via `formatCOP`.

## Review Focus

- Cash sale → partial return → close session: expected cash = opening + cash sales − cash refunds, to the peso. Test in Task 3/Task 2 combined integration (Task 3 owns).
- Returning more than sold across two separate returns → 400 `RETURN_EXCEEDS_SOLD`, never over-refund. Test in Task 3.
- Voiding a sale that already has a return, or whose cash session is closed → 409, stock unchanged. Test in Task 3.
- Mixed-rate cart (0 %, 5 %, 19 %) → per-line base/IVA sum exactly to totals (no cent drift). Test in Task 1.
- Cashier without an open caja tries to sell on the Master → clear 409 `CASH_SESSION_REQUIRED` and the POS shows "Abrir caja", cart kept. Tests in Task 2 and Task 7.

---

### Task 1: IVA backend + company receipt fields

**Files:** `backend/prisma/schema.prisma`, new migration `backend/prisma/migrations/20261115000000_iva/`, `backend/src/modules/sales/{sales.validators,sales.repository,sales.service}.js`, `backend/src/modules/products/*`, `backend/src/modules/companies/*`, `backend/prisma/seed.js`, tests `backend/tests/unit/sales-pricing.test.js`, `backend/tests/integration/{sales,catalog-reports}.test.js`.

**Interfaces — Produces:**
- Schema: `Product.taxRate Int @default(19)`; `SaleItem.taxRate Int @default(0)`, `SaleItem.baseAmount Decimal(12,2) @default(0)`, `SaleItem.taxAmount Decimal(12,2) @default(0)`; `Sale.taxTotal Decimal(12,2) @default(0)`; `Company.nit String?`, `address String?`, `phone String?`. Migration sets existing products to 19, existing sale data to defaults (D3).
- `TAX_RATES = [0, 5, 19]` exported from `sales.validators.js`; product schemas accept `taxRate` (number in TAX_RATES, default 19 on create).
- `splitTax(lineTotal: number, rate: number) → { base, tax }` (`base = round2(lineTotal/(1+rate/100))`, `tax = round2(lineTotal − base)`).
- `computeTotals(lines /* {quantity, unitPrice, taxRate} */, paymentMethod, paidAmount?) → { subtotal /*Σbase*/, taxTotal, total /*Σline*/, paidAmount, changeAmount, lines: [{ lineTotal, base, tax }] }` — CASH/PAID_INSUFFICIENT rules unchanged, applied to `total`.
- Sale creation stores per-line taxRate/baseAmount/taxAmount and Sale.subtotal/taxTotal/total. `GET /companies/me` and PATCH accept/return nit/address/phone (blankToNull).
- Seed rates per D2.

- [ ] Tests first: unit `splitTax(11900, 19)` → `{ base: 10000, tax: 1900 }`; `splitTax(5000, 0)` → `{ base: 5000, tax: 0 }`; mixed cart 0/5/19 → Σbase + Σtax === total exactly. Integration: product taxRate 5 price 10500 qty 2 → sale subtotal 20000, taxTotal 1000, total 21000; PATCH product `{ taxRate: 7 }` → 400.
- [ ] Implement, migrate both DBs, `npm test` green. Commit `feat(iva): price-inclusive IVA per product and per sale line`.

### Task 2: Cash sessions backend

**Files:** create `backend/src/modules/cash/{cash.routes,cash.controller,cash.service,cash.repository,cash.validators}.js`; modify `backend/src/app.js` (mount `/cash`), schema + migration `20261115010000_cash_sessions`, `sales.service.js` (session gate), tests `backend/tests/integration/cash.test.js`.

**Interfaces — Produces:**
- Schema: `enum CashSessionStatus { OPEN CLOSED }`; `CashSession { id, companyId, userId, nodeId String?, status, openingAmount Decimal(12,2), openedAt, closedAt?, closedById?, countedCash Decimal(12,2)?, expectedCash Decimal(12,2)?, difference Decimal(12,2)?, notes String? }` with partial-unique "one OPEN per user" enforced in service inside `runSerializable` (and `@@index([companyId, userId, status])`); `Sale.cashSessionId String?` FK.
- Routes (requireAuth): `POST /cash/open` `{ openingAmount ≥ 0, notes? }` (SALE_ROLES) → 201 session; second open → 409 `CASH_SESSION_OPEN`. `GET /cash/current` → current OPEN session of caller or `null`. `GET /cash/:id/summary` → `{ session, byMethod: { CASH, CARD, TRANSFER, MIXED, OTHER: { count, total } }, salesCount, salesTotal, taxTotal, refundsCash, refundsOther, expectedCash }` (owner or MANAGER_ROLES). `POST /cash/:id/close` `{ countedCash ≥ 0, notes? }` (owner or MANAGER_ROLES; already closed → 409 `CASH_SESSION_CLOSED`) stores expectedCash/difference/closedById. `GET /cash?status&limit&cursor` (MANAGER_ROLES) list with user name.
- `cashService.requireOpenSession(tx, { companyId, userId }) → session` throws 409 `CASH_SESSION_REQUIRED` `'Abre la caja antes de vender'`. `salesService.createSale` calls it when `nodeId` is null and sets `Sale.cashSessionId`.
- `expectedCash = opening + Σ(CASH sales total in session, COMPLETED only) − Σ(CASH refunds in session)` (refunds table arrives in Task 3: implement summary so Task 3 only adds its query — define `sumCashRefunds(tx, sessionId)` returning 0 until Task 3 replaces its body).
- Update test fixtures (`tests/helpers/fixtures.js`) so existing sale tests open a session for the seller (add helper `openCash(token, amount = 0)`); network-sync tests unaffected.

- [ ] Tests: sell without session → 409 CASH_SESSION_REQUIRED; open 50000, CASH sale 21000, CARD sale 10000, close with counted 71000 → expectedCash 71000, difference 0; close twice → 409; cashier closing another's session → 403; synced sale (node) succeeds without session.
- [ ] Implement, migrate, `npm test` green. Commit `feat(cash): per-user cash sessions with expected cash on close`.

### Task 3: Void and partial returns backend

**Files:** `backend/src/modules/sales/*` (+ `sales.returns.repository.js` if the repository grows past ~200 lines), schema + migration `20261115020000_returns`, `backend/src/modules/cash/cash.repository.js` (`sumCashRefunds` real body), tests `backend/tests/integration/returns.test.js`.

**Interfaces — Produces:**
- Schema: `Sale.voidedById String?`, `voidedAt DateTime?`, `voidReason String?`; `SaleReturn { id, companyId, saleId, createdById, cashSessionId?, refundMethod PaymentMethod, total Decimal(12,2), taxTotal Decimal(12,2), reason String?, createdAt, items SaleReturnItem[] }`; `SaleReturnItem { id, returnId, saleItemId, quantity Decimal(12,2), amount Decimal(12,2), taxAmount Decimal(12,2) }`.
- `POST /sales/:id/void` `{ reason 5..300 }` (MANAGER_ROLES): rules D5 → errors 409 `SALE_NOT_VOIDABLE` (status/returns), 409 `CASH_SESSION_CLOSED`; RETURN movements via `applyStockChange`; status VOIDED.
- `POST /sales/:id/returns` `{ items: [{ saleItemId, quantity > 0, ≤2 decimals }] 1..100, refundMethod: 'CASH' | 'ORIGINAL', reason? }` (MANAGER_ROLES): rules D6; over-return → 400 `RETURN_EXCEEDS_SOLD`; CASH refund without actor's open session → 409 `CASH_SESSION_REQUIRED`; VOIDED sale → 409 `SALE_NOT_VOIDABLE`. amount = `round2(item.lineTotal × q / item.quantity)`, taxAmount = `round2(item.taxAmount × q / item.quantity)`; return totals = sums. RETURN movements. Response: the return with items.
- `GET /sales/:id` includes `returns` (with items) and void fields; each item exposes `returnedQuantity`.
- Both in `runSerializable`.

- [ ] Tests: sale qty 3 → return 2 → return 2 → second 400 RETURN_EXCEEDS_SOLD, stock +2 only; void after return → 409; void with closed session → 409, stock unchanged; void ok → stock restored, status VOIDED; cash refund appears in session summary: open 50000, CASH sale 21000, return 1 of 2 (10500) → expectedCash 60500; refund with 19 % item → taxAmount proportional.
- [ ] Implement, migrate, `npm test` green. Commit `feat(sales): void and partial returns with stock and cash refunds`.

### Task 4: Reports — IVA summary and net sales

**Files:** `backend/src/modules/reports/*`, tests `backend/tests/integration/catalog-reports.test.js`, `backend/tests/unit/reports-tz.test.js` (if helpers change).

**Interfaces — Produces:**
- `GET /reports/sales-by-day` rows → `{ day, gross, returns, net, count }` (returns by return createdAt day in REPORT_TZ; VOIDED excluded).
- `GET /reports/tax-summary?from&to` (MANAGER_ROLES) → `{ rows: [{ rate, base, tax, total }], returns: { base, tax, total }, net: { base, tax, total }, historicWithoutTax: number }`, where `historicWithoutTax` = count of COMPLETED sales in range with `createdAt < IVA_START`, and `IVA_START = new Date('2026-11-15T00:00:00-05:00')` is an exported constant in `reports.service.js`.
- [ ] Tests: 2 sales (19 % and 0 %) + 1 return → rows and net exact; voided sale excluded. Commit `feat(reports): IVA summary and net sales by day`.

### Task 5: Frontend — count approval UI

**Files:** `frontend/src/routes/inventory/+page.svelte` (add a "Conteos" tab via existing `Tabs`), `frontend/src/lib/api/inventory.ts` (counts list/get/approve/reject), new `frontend/src/features/inventory/CountDetail.svelte` only if the page grows past ~400 lines.
- List (status Badge, creator, date, items count; filter Pendientes/Todos), detail Modal with table product / sistema / fisico / diferencia (colored ±, tabular), Aprobar (ConfirmDialog: "El stock se ajustara a lo contado") and Rechazar (motivo required 5..300). Only MANAGER roles (from nav.ts lists) see actions. 409 `COUNT_STALE` → Notice "El stock cambio desde el conteo; realiza un conteo nuevo".
- [ ] `npm run lint/test/check/build` green. Commit `feat(ui): physical count review and approval`.

### Task 6: Frontend — IVA in products, receipt, company

**Files:** `frontend/src/routes/products/+page.svelte`, `frontend/src/lib/api/{products,sales,company}.ts`, `frontend/src/features/pos/Checkout.svelte` (receipt), `frontend/src/routes/company/+page.svelte`, `frontend/src/lib/format.ts` (`TAX_RATE_LABEL` {0:"Excluido 0 %",5:"5 %",19:"19 %"}).
- Product form: tax select (default 19); list column "IVA". Receipt: company name, NIT, address, phone header; lines; "Base", "IVA 5 %", "IVA 19 %" rows (only rates present), total, paid, change; footer "Comprobante de venta — no es factura electronica". Company page: edit nit/address/phone.
- [ ] Checks green. Commit `feat(ui): IVA in catalog and receipt, company receipt data`.

### Task 7: Frontend — cash session (arqueo)

**Files:** `frontend/src/lib/api/cash.ts`, `frontend/src/features/cash/{cash.store.ts,OpenCash.svelte,CloseCash.svelte}`, `frontend/src/routes/pos/+page.svelte`, new route `frontend/src/routes/cash/+page.svelte` (history for MANAGER), `nav.ts` ("Cajas", MANAGER).
- POS (MASTER only): on load `GET /cash/current`; none → OpenCash panel (amount with quick buttons, "Abrir caja") instead of checkout; a 409 `CASH_SESSION_REQUIRED` from checkout reopens it without clearing the cart. Header area in POS shows "Caja abierta desde HH:mm · Cerrar caja". CloseCash Modal: summary from `/cash/:id/summary` (by method, refunds, IVA, expected), counted input, live difference (green 0, amber ≠0), notes, confirm. After close → back to OpenCash. Secondary nodes: no gate (D9).
- `/cash` page: list sessions (user, opened, closed, expected, counted, difference badge), detail = same summary component (no duplication).
- [ ] vitest for any pure helper (difference calc if extracted). Checks green. Commit `feat(ui): cash open/close with arqueo summary`.

### Task 8: Frontend — void and returns in sales

**Files:** `frontend/src/routes/sales/+page.svelte`, `frontend/src/lib/api/sales.ts`, `frontend/src/features/sales/{SaleDetail,ReturnForm}.svelte`.
- Sale row → detail Modal (lines with sold/returned, IVA, returns history, void info). MANAGER actions: "Devolver productos" (per-line qty steppers ≤ remaining, refund method CASH/ORIGINAL, reason, live refund total from server-returned line amounts — compute preview with the same proportional formula in one helper with a vitest test), "Anular venta" (ConfirmDialog + motivo). Map 409/400 codes to Spanish Notices. Status badges include VOIDED and "Devolucion parcial".
- [ ] Checks green. Commit `feat(ui): sale detail with void and partial returns`.

### Task 9: Frontend — reports IVA and net

**Files:** `frontend/src/routes/reports/+page.svelte`, `frontend/src/routes/dashboard/+page.svelte`, `frontend/src/lib/api/reports.ts`.
- Reports: new "IVA" section (date range, table by rate, returns, net, note when historicWithoutTax > 0: "N ventas anteriores al IVA no tienen desglose"); sales by day shows gross/returns/net. Dashboard uses net.
- [ ] Checks green. Commit `feat(ui): IVA report and net sales`.

### Task 10: Windows Master installer + docs

**Files:** create `scripts/windows/install-master.ps1`, `scripts/windows/start-backend.ps1`, `docs/instalacion.md`; modify `README.md` (link).
- `install-master.ps1 [-DryRun] [-InstallDir <repo path>] [-Port 3000]` per D11: check admin rights (except DryRun); detect `psql`/PostgreSQL service and `node` ≥ 22, else `winget install PostgreSQL.PostgreSQL.16` / `OpenJS.NodeJS.LTS`; create role/db `inventra` only if missing (password via `[System.Web.Security.Membership]`-free generator: `[Convert]::ToBase64String((1..32|%{Get-Random -Max 256}) -as [byte[]])` sanitized); write `backend/.env` only if absent (NODE_ENV=production, JWT_SECRET 64-hex random, JWT_EXPIRES_IN=12h, CORS_ORIGIN with `http://tauri.localhost,tauri://localhost`, REPORT_TZ); `npm ci --omit=dev` + `npx prisma migrate deploy`; register Scheduled Task "Inventra Backend" at startup running `start-backend.ps1` (logs to `backend/logs/`); `New-NetFirewallRule` TCP Port inbound Profile Private if missing; print the LAN IPv4 and next steps. Every step prints "[DryRun] ..." instead of acting when -DryRun. Never drops/overwrites data.
- `docs/instalacion.md` (Spanish): Master install, cajas install (.msi), registering a caja (Red → token), testing two PCs on LAN (IP, firewall, health check URL from the other PC), troubleshooting (puerto bloqueado, IP cambió, "Cambiar servidor").
- [ ] Verify: `powershell -ExecutionPolicy Bypass -File scripts/windows/install-master.ps1 -DryRun` runs end to end on this machine without changing anything (paste output). PSScriptAnalyzer if available. Commit `feat(install): Windows Master installer script and installation guide`.

### Task 11: Tauri desktop build verification

**Files:** `frontend/src-tauri/tauri.conf.json` (bundle metadata: productName Inventra, publisher, Windows msi/nsis targets, icon), `docs/instalacion.md` (build section).
- With `PATH=$HOME/.cargo/bin:$PATH`: run `npm run tauri build`. If MSVC Build Tools are missing (link.exe not found), stop and report BLOCKED with the exact install command (`winget install Microsoft.VisualStudio.2022.BuildTools --override "--wait --passive --add Microsoft.VisualStudio.Workload.VCTools --includeRecommended"`). If it builds: report artifact paths and sizes; launch is the owner's manual check (CSP: styles + API calls).
- [ ] Commit config/doc changes `chore(tauri): Windows installer bundle config`.

---

## Additions (owner request, 2026-11-15) — execute Tasks 12 and 13 BEFORE Task 11

### Task 12: IVA optional per company (D13)

**Files:** schema + migration `20261115030000_iva_optional`, `backend/src/modules/companies/*`, `backend/src/modules/sales/*` (tax application), `backend/tests/integration/{sales,catalog-reports}.test.js`; frontend `routes/company`, `routes/products`, `features/pos/Receipt.svelte`, `routes/reports` (IVA tab), `lib/api/company.ts`.
- `Company.ivaResponsible Boolean @default(true)`; exposed in `GET/PATCH /companies/me` and `/companies/me/receipt`.
- Sale creation reads the company flag inside the sale transaction; when false every line uses rate 0 (stored taxRate 0, base = lineTotal, tax 0); product rates untouched.
- Tests: company ivaResponsible=false → sale of a 19 % product stores taxTotal 0 and item taxRate 0; flip back true → 19 % applies.
- Frontend: Company page toggle "Responsable de IVA" with help text; product form hides the IVA select and list column when false; receipt shows "No responsable de IVA" (no breakdown); reports IVA tab shows a Notice "La empresa no es responsable de IVA" instead of the table.
- [ ] backend npm test; frontend lint/test/check 0/0/build. Commit `feat(iva): optional IVA per company (no responsable de IVA)`.

### Task 13: Legal texts in the app (D14)

**Files:** create `frontend/src/features/legal/{terms.ts,license.ts,privacy.ts}` (structured content: title, version, sections[{heading, paragraphs[]}] — no markdown dependency) and `frontend/src/routes/legal/+page.svelte` (tabs per document, printable), public route (add `/legal` to PUBLIC_ROUTES); links from login, setup wizard and settings; setup Master step: required checkbox "Acepto los Terminos y condiciones y la Politica de tratamiento de datos (version …)" sending `acceptTerms: true` + `termsVersion`; backend: schema/migration `20261115040000_terms_acceptance` (`Company.termsVersion String?`, `termsAcceptedAt DateTime?`, `termsAcceptedById String?`), `/auth/setup` requires `acceptTerms === true` (400 `TERMS_REQUIRED`) and stores the three fields; `docs/legal/*.md` exported copies of the same texts for the owner's lawyer (generated by a tiny node script from the ts content, or kept as the single source with the ts importing `?raw` and a minimal renderer — choose ONE single source, no duplicated text).
- Content per D14 (Spanish, Colombia): provider identity; license (non-exclusive, non-transferable, local install, no warranty, limitation of liability, updates, termination, Colombian law, Medellín jurisdiction); terms of use (store responsibilities: accurate data, backups, legal compliance incl. tax/DIAN, user accounts and passwords); privacy & data policy (Ley 1581/2012, Decreto 1377/2013: store = Responsable, data categories stored by the app — users, customers' name/ID/phone/email, sales —, purposes, rights of titulares: conocer, actualizar, rectificar, suprimir, revocar; procedure and response times 10/15 días hábiles; security measures of the software; provider as possible Encargado only for authorized support; contact github.com/Julipv; vigencia). Every document shows "Borrador — revisar con un abogado antes de su uso comercial" at the top.
- Tests: backend setup without acceptTerms → 400 TERMS_REQUIRED; with → company stores version/date/admin id.
- [ ] backend npm test; frontend lint/test/check 0/0/build. Commit `feat(legal): terms, license and data policy in the app with setup acceptance`.

**Task 13 additions (owner, 2026-11-15):**
- **Watermark:** discreet "Desarrollado por Julipv" (small, `text-fg-muted`) in the sidebar footer, login page, setup wizard, and a last line on the POS receipt. One shared constant/component — never duplicated text.
- **Not commercializable:** replace the MIT `LICENSE` with a proprietary license ("Copyright (c) 2026 Julipv. Todos los derechos reservados." + no copy/modify/distribute/sell/sublicense/resell without written permission; end-user stores receive a non-exclusive, non-transferable right of use only). `backend/package.json` and `frontend/package.json` `"license": "UNLICENSED"` (+ `"private": true`); README license section; the in-app Licencia text states the same prohibition explicitly ("Queda prohibida su comercializacion, reventa, redistribucion o sublicenciamiento por parte del licenciatario"). The owner keeps all rights incl. commercialization.
- Personal data: C.C. appears only inside the legal texts (provider identification), not in code/comments/README.

### Task 14: Spanish spelling sweep (owner request) — run after Task 13, before Task 11

**Files:** every user-facing string in `frontend/src/**` (`.svelte`, `.ts`: labels, buttons, placeholders, notices, aria-labels, page titles, label maps in `lib/format.ts`, nav labels) and user-facing `AppError` messages in `backend/src/**`; `docs/instalacion.md` UI label quotes; README UI references.
- Write proper Spanish (Colombia) with tildes and ñ: contraseña, catálogo, dirección, más, día, código, sesión, conexión, configuración, información, número, teléfono, tarifa, etc. Keep identifiers, routes, enum values, error CODES, localStorage keys and test ids unchanged (ASCII). Update tests that assert on changed copy (backend integration tests asserting messages, vitest).
- Files must stay UTF-8 (no BOM in .svelte/.ts; PowerShell scripts stay ASCII — leave them).
- Verify: grep for common unaccented forms returns no user-facing hits (`contrasena|catalogo|direccion|informacion|configuracion|sesion|conexion|codigo|telefono|numero| mas |dia ` — review each hit); backend `npm test`; frontend lint/test/check 0/0/build.
- Commit `fix(copy): proper Spanish spelling with tildes and ñ across the app`.
