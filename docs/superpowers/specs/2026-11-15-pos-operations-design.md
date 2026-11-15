# Inventra — Operaciones de caja: conteos, IVA, devoluciones, arqueo, instalador

Fecha: 2026-11-15 · Rama: `feat/pos-operations` (sobre `fix/hardening-redesign`)

## Intención

La dueña pidió: aprobación de conteos, probar Tauri, IVA, arqueo de caja, devoluciones e
instalador. **La factura electrónica DIAN queda fuera** (requiere proveedor tecnológico /
certificado y habilitación). Usuarios: cajeros de la plaza mayorista, turnos de 8 h o más,
de madrugada. Todo sigue el sistema de diseño ya existente y la regla de código limpio
(sin duplicados, sin código muerto).

## Objetivos

1. **Conteos:** pantalla para listar conteos, ver su detalle (sistema vs físico vs diferencia)
   y aprobar / rechazar con motivo (ADMIN, SUPERVISOR). El backend ya existe.
2. **IVA:** cada producto tiene tarifa 0 %, 5 % o 19 %. Los precios **incluyen IVA**
   (precio final al público, costumbre en Colombia). Cada venta guarda base, IVA por línea y
   totales. El comprobante muestra el desglose por tarifa. Reporte de IVA por período.
3. **Anulación:** ADMIN o SUPERVISOR anula una venta completa con motivo; el stock vuelve.
4. **Devoluciones:** ADMIN o SUPERVISOR registra la devolución parcial o total de una venta
   (por cantidades), con reintegro en efectivo o por el mismo medio de pago; el stock vuelve.
5. **Arqueo de caja:** cada vendedor abre su caja con un monto inicial antes de vender en la
   Master y la cierra contando el efectivo. El cierre muestra ventas por medio de pago,
   devoluciones, IVA, efectivo esperado, contado y diferencia.
6. **Instalador:** script de Windows que deja lista una Master (PostgreSQL, Node, base de
   datos, `.env` con secretos generados, migraciones, arranque automático, firewall de red
   local). Instalador de escritorio `.msi` de la app con Tauri.
7. **Probar Tauri y la conexión entre dos PCs:** guía paso a paso y verificación de que la
   app compila y conecta.

## No-objetivos

Factura electrónica DIAN, numeración de facturación autorizada, retención en la fuente,
impuesto al consumo, descuentos, impresión térmica, arqueo de cajas secundarias trabajando
offline (ver decisión D9), caché offline del catálogo.

## Anti-objetivos

- Que el comprobante parezca una factura legal: debe decir
  "Comprobante de venta — no es factura electronica".
- Que un cajero solo pueda anular o devolver ventas (riesgo de fraude de madrugada).
- Perder o duplicar dinero: toda cifra se calcula en el servidor.
- Que el script de instalación borre datos existentes.

## Decisiones (tomadas por Claude; la dueña delegó)

- **D1 IVA incluido:** `base = round2(lineTotal / (1 + tarifa/100))`, `iva = lineTotal − base`.
  `Sale.subtotal` = suma de bases, `Sale.taxTotal` = suma de IVA, `Sale.total` = suma de
  líneas (lo que paga el cliente, sin cambio respecto a hoy).
- **D2 Tarifas:** enum de valores 0, 5, 19; por defecto 19. El seed asigna tarifas
  realistas (arroz, huevos, leche, panela: 0; café, chocolate, azúcar: 5; resto: 19).
- **D3 Ventas históricas:** las ventas anteriores a la migración quedan con `taxTotal = 0` y
  `taxRate = 0` en sus líneas (no se puede reconstruir); el reporte de IVA lo aclara.
- **D4 Empresa:** `Company` gana `nit`, `address`, `phone` opcionales para el encabezado del
  comprobante.
- **D5 Anulación:** solo ventas `COMPLETED`, sin devoluciones, y cuya caja (si tiene) siga
  abierta; motivo obligatorio (5..300). Guarda `voidedById`, `voidedAt`, `voidReason`.
  Movimientos `RETURN` aprobados por cada línea.
- **D6 Devolución:** cantidades por línea ≤ vendido − ya devuelto. Reintegro calculado en el
  servidor = `round2(lineTotal × cantidad / cantidadVendida)` (incluye IVA, y se guarda el IVA
  devuelto). Método `CASH` o el de la venta. Un reintegro en efectivo exige que quien lo hace
  tenga una caja abierta y queda en esa caja. Movimientos `RETURN`.
- **D7 Caja:** una sola caja `OPEN` por usuario. Toda venta creada por HTTP en la Master
  exige caja abierta del vendedor → si no, 409 `CASH_SESSION_REQUIRED`. Las ventas que llegan
  por sincronización no la exigen.
- **D8 Cierre:** `efectivoEsperado = apertura + ventas CASH de la caja − reintegros CASH de la
  caja`. El usuario cierra su propia caja; ADMIN/SUPERVISOR pueden cerrar cualquiera.
  Diferencia = contado − esperado. Una caja cerrada no se reabre.
- **D9 Secundarias:** sus ventas sincronizadas no se ligan a una caja (limitación
  documentada; el arqueo de cajas offline es un proyecto aparte).
- **D10 Reportes:** ventas por día muestran bruto, devoluciones y neto; nuevo reporte de IVA
  por tarifa (base, IVA, total) en un rango de fechas, neto de devoluciones; anuladas
  excluidas.
- **D11 Instalador Master:** `scripts/windows/install-master.ps1` idempotente con `-DryRun`.
  Instala PostgreSQL 16 y Node 22 con `winget` si faltan, crea usuario y base `inventra` con
  contraseña aleatoria, escribe `backend/.env` (no lo sobrescribe si existe), corre
  `npm ci`, `prisma migrate deploy`, registra una tarea programada que arranca el backend al
  iniciar Windows y abre el puerto 3000 solo en perfil de red Privada. Nunca borra datos.
- **D12 Tauri:** `.msi` con `npm run tauri build`; requiere Rust (instalado) y MSVC Build
  Tools (pendiente de instalar por la dueña). Guía `docs/instalacion.md` en español, incluida
  la prueba con dos PCs.

## Ampliación (2026-11-15, pedida por la dueña)

- **D13 IVA opcional:** `Company.ivaResponsible Boolean @default(true)`. Si es `false` ("No responsable de IVA"), toda venta guarda `taxRate 0` / base = total / IVA 0 en cada línea sin importar la tarifa del producto; el comprobante muestra "No responsable de IVA" sin desglose; el formulario de producto oculta la tarifa; la pestaña IVA de reportes muestra un aviso en vez de la tabla. Se edita en Empresa (ADMIN).
- **D14 Legal en la app:** textos en español para Colombia (borradores, requieren revisión de abogado): Términos y condiciones de uso, Licencia de uso del software, Política de privacidad y tratamiento de datos personales (Ley 1581 de 2012 y Decreto 1377 de 2013). Proveedor del software: persona natural Julipv, C.C. ***REMOVED***, Medellín, github.com/Julipv. Inventra se instala localmente: cada tienda es **Responsable** de los datos de sus clientes; la proveedora no accede a ellos salvo soporte autorizado. Sección "Legal" en la app (también accesible sin sesión desde login/instalador); aceptación obligatoria en el instalador (casilla); el backend guarda `Company.termsVersion`, `termsAcceptedAt`, `termsAcceptedById`. Versión de los textos: `LEGAL_VERSION = "2026-11-15"`.
