# Modo sin conexión de las cajas secundarias

## Por qué
Si la caja pierde la Master (router, cable, Master apagada) el local debe seguir vendiendo, sin duplicar ventas ni perder datos, y al volver todo debe cuadrar o quedar señalado para revisión.

## Enfoque elegido: vender siempre y conciliar (estándar de la industria)
Descartados: stock repartido por caja (bloquea ventas reales, re-reparto constante) y bloquear sin conexión (el negocio se detiene).

## Reglas aprobadas
1. La caja guarda en disco su última copia de catálogo (precios, stock) y clientes; sin conexión vende con ella y descuenta stock en la copia.
2. Si la copia llega a 0, pregunta "¿El producto está aquí?"; Sí → vende y se señala; No → cancela.
3. Cada venta lleva clave única: jamás se registra dos veces.
4. Al sincronizar, la Master acepta toda venta sin conexión (ya cobrada):
   - stock puede quedar negativo → diferencia `NEGATIVE_STOCK`;
   - se respeta el precio cobrado; si difiere del actual → `OLD_PRICE`;
   - producto desactivado → `INACTIVE_PRODUCT`.
   Fuera de esto, el stock sigue sin poder bajar de cero.
5. La venta guarda la hora real de venta (`createdAt`) y la hora de llegada (`syncedAt`).
6. Sin conexión: solo vender. Entradas de stock, devoluciones, anulaciones, abrir/cerrar caja requieren conexión.
7. Entrar sin conexión: solo usuarios que ya entraron en esa caja; contraseña verificada con PBKDF2 local.
8. La Master muestra "Diferencias por revisar" (Red) con qué caja/venta/producto; el admin las marca como revisadas.

## Límites
- Si se daña el disco de la caja antes de sincronizar, sus ventas pendientes se pierden.
- El verificador de contraseña local vive en la caja (riesgo aceptado; PBKDF2 con sal).
- Un cajero malintencionado podría alterar precios en la copia local: queda visible como `OLD_PRICE`.
