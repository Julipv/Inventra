# Rediseño "Aurora", auditoría agrupada y crédito discreto

## Por qué
La usuaria quiere una app moderna, linda y propia (no "diseño genérico de IA"), entendible para cualquier persona, sin código repetido ni restos innecesarios. Su nombre aparece en demasiados lugares (incluido el comprobante que se lleva el cliente) y Auditoría muestra cada venta duplicada.

## Objetivos
1. **Auditoría agrupada:** una fila por venta ("Venta · $45.000 · 3 productos · Pedro") que se despliega con sus productos y cantidades. Los movimientos con `saleId` se anidan en su venta y dejan de salir sueltos. Devoluciones, compras y ajustes siguen como filas propias.
2. **Crédito discreto:** se quita "Desarrollado por…" de la barra lateral, del comprobante y del pie de login/instalación. Queda solo en Configuración → "Acerca de y legal". La cédula se quita de los textos legales que se muestran en la app (el nombre se queda: lo exige la licencia). `tauri.conf.json` (publisher/copyright) no cambia.
3. **Rediseño completo, dirección elegida "Aurora"** (futurista, espectacular pero tranquila para trabajar todo el día):
   - Oscuro por defecto: grafito profundo `#0B0E12`, superficies `#11161C`/`#161C24`, texto `#E8EEF2`; acentos menta `#3EF0B5` y cian `#38BDF8`. Claro: blanco niebla con los mismos acentos ajustados a contraste AA.
   - Momento único: un resplandor aurora (menta→cian) animado muy lento detrás del encabezado de cada página; respeta `prefers-reduced-motion`. Nada de glow en botones ni texto.
   - Vidrio esmerilado solo en lo que flota (menús, modales, popovers de ayuda, barra lateral sobre la aurora), no en el contenido.
   - Tipografía: **Space Grotesk** para títulos y cifras protagonistas; IBM Plex Sans para la interfaz.
   - Estructura: encabezado de página con título grande, una frase de qué es y su "?"; cifras grandes donde importan; secciones con jerarquía clara en vez de tarjetas iguales; estados vacíos que dicen qué hacer; indicadores con punto de color (stock bajo, conectado).
   - Se recorren **todas las pantallas** (Inicio, POS, Ventas, Cajas, Productos, Inventario, Reportes, Auditoría, Red, Usuarios, Empresa, Respaldo, Configuración, Login e Instalación) reorganizando jerarquía y textos sin perder funciones.
4. **Limpieza:** al pasar por cada pantalla se elimina código repetido (patrones de búsqueda, notices, estados de carga) hacia los componentes compartidos existentes, y se borra lo que no se usa.

## No-objetivos
- Cambiar reglas de negocio, flujos de venta, sincronización o el instalador.
- Nuevas funciones.

## Anti-objetivos
- Perder funciones existentes, accesos por rol, impresión, modo offline o tema oscuro.
- Tarjetas iguales como estructura, glow en botones o texto, texto con degradado, eyebrows encima de títulos, vidrio sobre contenido.

## Restricciones
- Sin dependencias nuevas salvo la fuente `@fontsource/space-grotesk`.
- Ahorro de tokens: cambios por componentes compartidos primero; verificación con `npm run check`, pruebas existentes y una ronda de capturas claro/oscuro.

## Enfoques considerados
- **Aurora (elegido por la usuaria)**: futurista con un solo efecto protagonista; legible todo el día.
- Cabina HUD: muy tecnológico pero frío y denso (descartado).
- Perla holográfica: claro iridiscente, más decorativo (descartado).
- Tinta y papel: elegido primero y reemplazado por la usuaria por algo más futurista.

## Decisiones del constructor
- Auditoría agrupa en el backend (`audit.repository`), así el frontend recibe una fila por venta con `details.items`.
- Componente nuevo `PageHeader` (título Space Grotesk + descripción + ayuda) reemplaza al título del `Header`; la ayuda por pantalla de `nav.ts` se muestra ahí.
