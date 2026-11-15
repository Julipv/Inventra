# Modo sin conexión — Plan

> Ejecutar con superpowers:executing-plans. Spec: `docs/superpowers/specs/2026-11-15-modo-sin-conexion-design.md`

## Review Focus
- Misma venta enviada dos veces → una sola venta, un solo descuento de stock.
- Venta sin conexión con stock 0 en la Master → aceptada, stock −1, diferencia NEGATIVE_STOCK.
- Venta en línea normal con stock 0 → sigue rechazada (sin cambios).
- Precio cobrado distinto al actual → total = cobrado, diferencia OLD_PRICE.
- Login sin conexión de un usuario que nunca entró en esa caja → rechazado.

### Task 1: Backend — aceptar ventas sin conexión y registrar diferencias
Files: `prisma/schema.prisma` (+migración: `SyncDiscrepancy`, `Sale.syncedAt`), `inventory.repository.applyStockChange` (opción `allowNegative`), `sales.repository/service`, `network.service` (submit + listar/resolver diferencias), rutas. Test: `tests/integration/network-sync.test.js`.
- [ ] Tests (dos envíos = una venta; stock negativo + diferencia; precio cobrado + OLD_PRICE; venta en línea a 0 sigue fallando). Ver fallar → implementar → `npm test` verde → commit.

### Task 2: App — catálogo local, venta sin conexión, aviso en 0
Files: `features/offline/catalog.ts` (+test), `routes/pos/+page.svelte`, `features/pos/Checkout.svelte`, `features/offline/queue.ts`.
- [ ] Test de `catalog` (guardar/leer, descontar stock local). Implementar. Commit.

### Task 3: App — entrar sin conexión
Files: `features/offline/offlineAuth.ts` (+test), `lib/stores/auth.store.ts`.
- [ ] Test: verifica contraseña correcta, rechaza incorrecta y usuario desconocido. Implementar. Commit.

### Task 4: Master — "Diferencias por revisar"
Files: `lib/api/network.ts`, `routes/network/+page.svelte`.
- [ ] Lista + "Marcar revisada". `npm run check`, vitest. Commit.
