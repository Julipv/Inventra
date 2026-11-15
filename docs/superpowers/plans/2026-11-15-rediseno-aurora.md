# Rediseño Aurora Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax.

**Goal:** Auditoría con una fila por venta, crédito de la autora discreto y rediseño "Aurora" de toda la app sin perder funciones.

**Architecture:** La agrupación se hace en `audit.repository`. El rediseño entra por tokens (`app.css`), componentes base y un `PageHeader` nuevo; luego una pasada por pantalla que adopta esos componentes y elimina duplicados.

**Tech Stack:** Express + Prisma, node:test; SvelteKit 5 + Tailwind v4 + Tauri (WebView2).

**Spec:** `docs/superpowers/specs/2026-11-15-rediseno-aurora-design.md`

## Global Constraints
- Paleta oscura: bg `#0B0E12`, surface `#11161C`, surface-2 `#161C24`, text `#E8EEF2`, menta `#3EF0B5`, cian `#38BDF8`. Claro con contraste AA.
- Fuentes: Space Grotesk (títulos/cifras), IBM Plex Sans (UI). Única dependencia nueva: `@fontsource/space-grotesk`.
- Aurora solo detrás del encabezado de página; `prefers-reduced-motion` la detiene. Vidrio solo en elementos flotantes.
- Impresión (comprobante, legal) sigue en claro y legible.
- No se pierden funciones ni permisos por rol.

## Review Focus
- Venta con varias líneas del mismo producto → una fila, cantidades por línea correctas.
- Devolución de una venta (`RETURN` con `saleId`) → sigue como fila propia, no se anida en la venta.
- `limit` de auditoría → cuenta filas agrupadas, no movimientos.
- Comprobante impreso sin el crédito y legible en blanco y negro.
- Tema claro: texto secundario y acentos con contraste ≥ 4.5:1.

---

### Task 1: Auditoría agrupada
**Files:** `backend/src/modules/audit/audit.repository.js`, `frontend/src/routes/audit/+page.svelte`, `frontend/src/lib/api/audit.ts`; Test: `backend/tests/integration/catalog-reports.test.js` (o el archivo que ya cubra `/audit`).
**Interfaces:** evento `SALE` gana `details.items: { productName: string; quantity: number }[]`; los movimientos `type === 'SALE'` con `saleId` dejan de emitirse sueltos.
- [ ] Test: tras una venta de 2 productos, `/audit` devuelve 1 evento `SALE` con `items.length === 2` y 0 eventos `INVENTORY_MOVEMENT` de acción `SALE` para esa venta. Ver fallar.
- [ ] Implementar: incluir `movements: { where: { type: 'SALE' }, select: product.name, quantity }` en la consulta de ventas; filtrar `type: { not: 'SALE' }` en movimientos.
- [ ] UI: fila de venta desplegable (`<details>`) con sus productos.
- [ ] `npm test` backend verde; commit.

### Task 2: Crédito discreto
**Files:** `frontend/src/features/legal/*`, `Sidebar.svelte`, `features/pos/Receipt.svelte`, `routes/settings/+page.svelte`, `routes/legal/+page.svelte`.
- [ ] Quitar `Watermark` de Sidebar, Receipt y LegalFooter; quitar `idDocument` de los textos mostrados; ajustar `legal.test.ts`.
- [ ] Configuración: sección "Acerca de y legal" (versión, crédito, enlaces a documentos).
- [ ] `npm run check` + vitest verdes; commit.

### Task 3: Base Aurora
**Files:** `app.css`, `routes/+layout.ts`, `lib/components/ui/*`, `lib/components/layout/*`; Create: `lib/components/ui/PageHeader.svelte`.
**Interfaces:** `PageHeader` props `{ title?: string; description?: string; actions?: Snippet }`; sin `title` toma el label y la ayuda de `nav.ts` por ruta.
- [ ] Cargar skill `impeccable` + craft-floor; tokens, fuentes, aurora, vidrio en Modal/Help/UserMenu, Sidebar, Header reducido (estado/tema/usuario).
- [ ] `npm run check`; commit.

### Task 4: Pasada por pantallas
**Files:** `frontend/src/routes/*/+page.svelte` y features que usan.
- [ ] Cada pantalla usa `PageHeader`; Inicio reorganizado (hoy vendido protagonista, semana, se están acabando); cifras en Space Grotesk; estados vacíos con acción; eliminar duplicados (búsqueda, notices) hacia componentes existentes.
- [ ] `npm run check` + vitest verdes; commit por grupo de pantallas.

### Task 5: Verificación visual
- [ ] Detector impeccable sobre lo cambiado; una ronda de capturas claro/oscuro (Inicio, POS, Inventario, Auditoría, Login); corregir en un lote; commit.
