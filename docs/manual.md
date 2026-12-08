# Manual de uso de Ivystock

Cada persona entra con su **usuario** y **contraseña**. Lo que ves en el menú depende de tu rol. En cada
pantalla hay un botón **?** que explica para qué sirve. La app abre en pantalla completa: **Esc** para salir,
**F11** para volver.

| Rol | Qué hace |
|---|---|
| Cajero | Vende, ve productos, registra movimientos de inventario y conteos |
| Billetera | Vende y registra llegada de mercancía |
| Trabajador | Inventario y conteos (no vende) |
| Supervisor | Lo anterior + productos, aprobaciones, anulaciones, devoluciones, cajas, reportes, auditoría y red |
| Administrador | Todo, incluidos usuarios, empresa y respaldo |

---

## 1. Guía rápida del cajero

1. **Abre tu caja.** En **Punto de venta** escribe el efectivo con el que empiezas y pulsa *Abrir caja*.
   Sin caja abierta no se puede vender.
2. **Agrega productos.** Escanea el código de barras o pulsa **F2**, escribe el nombre o el código y pulsa
   **Enter**. Con un producto seleccionado, **+** y **−** cambian la cantidad.
3. **Cobra.** Pulsa **F4** (o *Cobrar*), elige el medio de pago y, si es efectivo, escribe lo que te dieron
   (vacío = pago exacto). La app muestra el cambio. Si el negocio activó el correo, marca *Enviar comprobante
   por correo* y escribe el correo del cliente (si el cliente ya tiene uno, aparece solo; si no, se le guarda).
   Si pides más cantidad de la que hay en inventario, la línea lo avisa y no deja pasar del stock.
4. **Comprobante.** Aparece en pantalla. Dice "no es factura electrónica". Si el cliente lo pide, pulsa
   *Imprimir*, *PDF*, *Carta* (hoja carta) o *Correo* (enviarlo ahora a otro correo). Si marcaste el correo al
   cobrar, verás si se envió; si falló, pulsa *Reintentar*. Pulsa *Nueva venta* para seguir.
5. **Cierra tu caja** al terminar el turno: *Cerrar caja*, cuenta el efectivo y escríbelo. Verás lo esperado,
   lo contado y la diferencia. Una caja cerrada no se puede reabrir.

**Si dice "Sin conexión con la caja principal":** sigue vendiendo normal. Las ventas se guardan en esta caja y
se envían solas cuando vuelve la conexión. Sin conexión solo se puede vender (no entradas, devoluciones ni
abrir/cerrar caja), y solo entran usuarios que ya habían entrado antes en esta caja.
Si un producto aparece sin stock, la app pregunta si está físicamente ahí: responde con la verdad.

---

## 2. Inventario

La pantalla **Inventario** muestra cuánto hay de cada producto. Cada fila tiene tres botones:

| Botón | Úsalo cuando… | Opciones |
|---|---|---|
| **＋ Entrada** | Llega algo | Llegó mercancía · Devolución de cliente · Ajuste a favor |
| **− Salida** | Sale algo **sin venderse** | Vencido o perdido · Dañado · Ajuste en contra |
| **✎ Corregir** | Contaste y el número no cuadra | Escribe la cantidad real; el sistema ajusta la diferencia |

Antes de guardar ves la cuenta, por ejemplo *Hay 12 → −3 → Quedarían 9*. No se puede dejar en negativo.
Las ventas descuentan solas: no registres una venta como salida.

**Aprobaciones:** las pérdidas, daños y ajustes quedan *pendientes* hasta que un supervisor o el administrador
los apruebe (pestaña *Por aprobar*). Se aplican al instante si los hace el administrador, si es la primera carga
del producto o si la empresa apagó las aprobaciones.

**Conteos:** registra lo que contaste de varios productos a la vez. Un supervisor lo aprueba (el stock se
ajusta solo) o lo rechaza con un motivo.

---

## 3. Supervisor

- **Ventas:** abre una venta para ver su detalle.
  - **Anular** (venta completa, con motivo): solo si no tiene devoluciones y su caja sigue abierta. El stock vuelve.
  - **Devolución** (parcial o total por cantidades): el reintegro se calcula solo. En efectivo necesitas tener
    tu caja abierta; si no, se devuelve por el mismo medio de la venta. El stock vuelve.
- **Cajas:** ves las cajas abiertas y cerradas de cada cajero y puedes cerrar cualquiera.
- **Productos:** crea y edita nombre, código, categoría, unidad, precio (con IVA incluido) y tarifa de IVA
  (0, 5 o 19 %). Un producto se desactiva, no se borra. Las cantidades se cambian en Inventario, no aquí.
- **Reportes:** ventas por día (bruto, devoluciones y neto), IVA por tarifa, productos más vendidos y stock bajo.
- **Auditoría:** quién hizo qué, cuánto y cuándo. Cada venta se despliega con sus productos. No se edita.
- **Red → Diferencias por revisar:** ventas hechas sin conexión que dejaron algo raro: stock negativo,
  precio anterior o producto desactivado. Revisa y márcalas como revisadas.

---

## 4. Administrador

- **Usuarios:** crea cuentas (usuario, nombre, correo, rol), cambia roles, restablece contraseñas y desactiva
  a quien ya no trabaje. Cada persona debe tener su propia cuenta.
- **Empresa:** nombre, NIT, dirección y teléfono (salen en el comprobante); *Responsable de IVA* (si lo apagas,
  las ventas no llevan IVA); *Exigir aprobación de movimientos*.
- **Empresa → Correo (opcional):** para enviar el comprobante en PDF al correo del cliente. Activa *Enviar
  comprobantes por correo* y escribe solo el *Correo del negocio* y su *Contraseña de aplicación* (no la
  contraseña normal: en Gmail se crea en `myaccount.google.com/apppasswords` con la verificación en dos pasos
  activa). El servidor de Gmail, Outlook/Hotmail y Yahoo se detecta solo; con otro dominio aparecen las
  *Opciones avanzadas* (servidor, puerto, seguridad). Guarda y pulsa *Enviar correo de prueba* (llega al mismo
  correo del negocio). Los comprobantes salen de ese correo con el nombre de la empresa. La caja principal necesita internet; si falla, la venta queda igual y se puede
  reenviar desde *Ventas*. Los envíos quedan en **Auditoría** (a quién y cuándo, sin el contenido).
- **Red → Conectar caja:** genera el código de 6 dígitos para una caja nueva (ver [instalacion.md](instalacion.md)).
- **Respaldo:** botón *Hacer respaldo ahora*, *Guardar copia en…* (a una memoria USB, desde la caja principal) y
  *Restaurar* con confirmación; antes de restaurar se guarda solo el estado actual (ver [soporte.md](soporte.md)).
- **Configuración:** conexión con el servidor, tema claro u oscuro y *Acerca de y legal*.
