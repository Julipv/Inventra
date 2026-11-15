# Rediseño "Tinta y papel", auditoría agrupada y crédito discreto

## Por qué
La usuaria quiere una app moderna, linda y propia (no "diseño genérico de IA"), entendible para cualquier persona, sin código repetido ni restos innecesarios. Su nombre aparece en demasiados lugares (incluido el comprobante que se lleva el cliente) y Auditoría muestra cada venta duplicada.

## Objetivos
1. **Auditoría agrupada:** una fila por venta ("Venta · $45.000 · 3 productos · Pedro") que se despliega con sus productos y cantidades. Los movimientos con `saleId` se anidan en su venta y dejan de salir sueltos. Devoluciones, compras y ajustes siguen como filas propias.
2. **Crédito discreto:** se quita "Desarrollado por…" de la barra lateral, del comprobante y del pie de login/instalación. Queda solo en Configuración → "Acerca de y legal". La cédula se quita de los textos legales que se muestran en la app (el nombre se queda: lo exige la licencia). `tauri.conf.json` (publisher/copyright) no cambia.
3. **Rediseño completo, dirección elegida "Tinta y papel":** editorial, sobrio y moderno.
   - Paleta actual (papel #F7F8F6, tinta #16191A, verde caja #1E7A4F), claro y oscuro.
   - Tipografía: **IBM Plex Serif** para títulos de página y cifras protagonistas; IBM Plex Sans para la interfaz (misma familia, coherente).
   - Estructura: encabezado de página con título grande, una frase de qué es y su "?"; secciones separadas por reglas, no por tarjetas; listas con guías de puntos donde la cifra es lo importante; estados vacíos que dicen qué hacer.
   - Se recorren **todas las pantallas** (Inicio, POS, Ventas, Cajas, Productos, Inventario, Reportes, Auditoría, Red, Usuarios, Empresa, Respaldo, Configuración, Login e Instalación) reorganizando jerarquía y textos sin perder funciones.
4. **Limpieza:** al pasar por cada pantalla se elimina código repetido (patrones de búsqueda, notices, estados de carga) hacia los componentes compartidos existentes, y se borra lo que no se usa.

## No-objetivos
- Cambiar reglas de negocio, flujos de venta, sincronización o el instalador.
- Nuevas funciones.

## Anti-objetivos
- Perder funciones existentes, accesos por rol, impresión, modo offline o tema oscuro.
- Tarjetas iguales como estructura, degradados, glow, eyebrows encima de títulos.

## Restricciones
- Sin dependencias nuevas salvo la fuente `@fontsource/ibm-plex-serif`.
- Ahorro de tokens: cambios por componentes compartidos primero; verificación con `npm run check`, pruebas existentes y una ronda de capturas claro/oscuro.

## Enfoques considerados
- **Tinta y papel (elegido por la usuaria)**: sobrio, editorial, poco color.
- Mercado vivo: más color y personalidad (descartado por la usuaria).
- Noche pro: oscuro y denso, menos amable para quien empieza (descartado).

## Decisiones del constructor
- Auditoría agrupa en el backend (`audit.repository`), así el frontend recibe una fila por venta con `details.items`.
- Componente nuevo `PageHeader` (título serif + descripción + ayuda) reemplaza al título del `Header`; la ayuda por pantalla de `nav.ts` se muestra ahí.
