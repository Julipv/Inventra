# Inventario intuitivo, aprobaciones opcionales y diseño propio

## Por qué
La app se siente genérica ("hecha por IA": paleta beige/ámbar, tarjetas todas iguales) y el manejo de stock no refleja cómo trabaja un local real: no es claro qué suma y qué resta, no se ve cuánto queda, el Admin queda bloqueado por aprobaciones y un producto nuevo ni siquiera aparece en Inventario para cargarle su primera cantidad.

## Objetivos
1. **Inventario por fila (enfoque A, elegido):** la tabla lista *todos* los productos activos (con 0 si no tienen stock), la cantidad grande y legible, y tres acciones por fila:
   - **＋ Entrada** — Llegó mercancía (`PURCHASE`, con costo opcional) · Devolución de cliente (`RETURN`) · Ajuste a favor (`ADJUSTMENT_IN`).
   - **－ Salida** — Vencido / pérdida (`LOSS`) · Dañado (`DAMAGE`) · Ajuste en contra (`ADJUSTMENT_OUT`). Color de peligro y signo −.
   - **✎ Corregir** — se escribe la cantidad real contada; el sistema crea `ADJUSTMENT_IN/OUT` por la diferencia (0 = nada que hacer).
   - Panel con producto ya elegido y vista previa en vivo: `Hay 12 → −3 → Quedarían 9`. Si la salida deja negativo, se bloquea antes de enviar. Indica si quedará "pendiente de aprobación" o "se aplica ya".
2. **Reglas de aprobación (backend, fuente de verdad):** un movimiento se aprueba al instante si
   - quien lo crea es **ADMIN**, o
   - es la **primera carga** del producto (no existe fila de stock y es de entrada), o
   - la empresa tiene **aprobaciones desactivadas**.
   En otro caso, los tipos que hoy exigen aprobación siguen igual. Los conteos físicos respetan el mismo interruptor (desactivado → se aplican al crearlos; ADMIN → igual).
3. **Interruptor en Empresa:** "Exigir aprobación de movimientos" (`Company.requireMovementApproval`, default `true`, solo ADMIN lo cambia). Al apagarlo, `ConfirmDialog` con advertencia: "Cualquier persona con permiso podrá cambiar el stock sin revisión". La pestaña "Por aprobar" se oculta si está apagado y no hay pendientes.
4. **Ayuda "?":** componente único `Help.svelte` (botón ? + popover accesible, Esc/clic fuera cierra) usado en encabezados de pantalla y acciones no obvias (Entrada/Salida/Corregir, aprobaciones, conteos, caja, interruptor, etc.). Textos cortos: qué es y para qué sirve.
5. **Diseño propio:** se reemplaza la paleta beige/ámbar y el patrón "todo es tarjeta" re-diseñando los tokens de `app.css` y los componentes base (`ui/*`, `layout/*`) para que el cambio llegue a todas las pantallas sin reescribirlas. Menos cajas, tablas planas, jerarquía por tipografía y números; un acento con carácter. Se guía con las skills de diseño (impeccable/craft). Claro y oscuro se mantienen.

## No-objetivos
- Edición del número directo en la tabla tipo Excel (se pierde el motivo; descartado).
- Cambiar ventas/POS, sincronización o el instalador (el instalador Master/Secundaria va después, con aprobación aparte).

## Anti-objetivos (sería un fracaso aunque funcione)
- Perder funciones existentes: conteos físicos, aprobación/rechazo, historial, permisos por rol, tema oscuro, impresión, modo offline.
- Que una salida pueda dejar stock negativo.
- Duplicar lógica de stock: `applyStockChange` sigue siendo el único que escribe stock.

## Restricciones
- Migración Prisma solo agrega la columna con default (sin pérdida de datos).
- Reutilizar `Modal`, `ConfirmDialog`, `Field`, `Button`, `Table`, `Notice`; sin dependencias nuevas.
- Mínimas pruebas: actualizar las que se rompan y una prueba de la regla de auto-aprobación.

## Enfoques considerados
- **A. Acciones por fila con vista previa (elegido)** — intuitivo, conserva motivo y auditoría, reutiliza movimientos existentes.
- B. Edición directa tipo hoja de cálculo — rápido pero sin motivo ni control de mermas.
- C. Mantener formulario único con mejores textos — el cambio menor, pero sigue confuso.

## Decisiones del constructor (mis llamadas)
- `getStock` pasa a listar productos activos con su stock (0 si no hay fila).
- "Corregir" calcula la diferencia en el frontend contra el stock mostrado; el backend vuelve a validar negativo.
- **"Nuevo movimiento" se mantiene** (decisión del usuario), rediseñado: primero dos botones grandes **Sumar al stock** / **Restar del stock**, luego el motivo (cada uno con su efecto explícito, p. ej. "Dañado — resta"), buscador de producto que muestra su stock actual y la misma vista previa `Hay X → ±N → Quedarían Y`. Es el **mismo componente** que abren las acciones por fila (solo cambia si el producto y la dirección vienen preseleccionados); sin código duplicado.
- **Todo movimiento se guarda siempre**, también los aprobados al instante o con aprobaciones apagadas (estado `APPROVED`, con autor y fecha). Ya es así hoy y se mantiene; siguen visibles en Auditoría.
