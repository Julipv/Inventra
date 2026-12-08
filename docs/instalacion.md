# Instalar Ivystock

Un solo instalador para todas las cajas: **`Ivystock_<versión>_x64-setup.exe`**. No necesita internet ni nada
instalado antes: trae su propio servidor, su propia base de datos (PostgreSQL 16) y no toca otros programas
del equipo (si ya hay otro PostgreSQL, Ivystock usa uno propio en otro puerto).

**Puertos:** el servidor usa el **47300** y la base de datos el **47432** (si están ocupados, el siguiente libre).
Ivystock nunca toma puertos de otros programas conocidos (SQL Server, MySQL, Docker, Escritorio remoto…) ni los
que Windows reserva; la lista está en [soporte](soporte.md#puertos). Las instalaciones anteriores conservan sus
puertos. Los puertos en uso se ven en **Red › Esta caja**.

## Requisitos

| | Caja principal (Master) | Caja secundaria |
|---|---|---|
| Sistema | Windows 10 u 11 de 64 bits, actualizado | Igual |
| Procesador | 4 núcleos (Intel Core i3 de 8.ª generación, Ryzen 3 o mejor) | 2 núcleos |
| Memoria | 8 GB (mínimo 4 GB) | 4 GB |
| Disco | SSD con 20 GB libres | 2 GB libres |
| Pantalla | 1366×768 o más (mínimo 1024×680) | Igual |
| Red | Por **cable** al router o switch, IP fija | Cable o WiFi en la misma red |
| Energía | **UPS** para la Master, el router y el switch | Recomendada |
| Periféricos | Lector de código de barras USB (modo teclado), opcional | Igual |

- No necesita internet: el instalador trae WebView2 (el motor con el que Windows muestra la app) por si el equipo
  no lo tiene.
- Impresora opcional: cualquiera instalada en Windows. Una térmica de 80 mm con su driver es lo ideal; en una
  impresora normal el comprobante sale en la esquina de la hoja.
- La Master debe estar encendida mientras se vende. Si se apaga, las secundarias siguen vendiendo sin conexión.

## 1. Caja principal (Master)

1. Ejecuta el instalador. Si Windows muestra "Windows protegió su PC": **Más información → Ejecutar de todas formas**.
2. Abre Ivystock. En la primera pantalla elige **Caja principal**.
3. Llena los datos del negocio y del administrador y pulsa **Crear empresa**. Windows pedirá permiso de
   administrador **una vez**: acéptalo. En 1–2 minutos quedan listos la base de datos y el servidor como
   servicios de Windows (arrancan solos al prender el PC, aunque nadie abra la app).

Recomendado: la Master conectada por **cable**, con IP fija en el router y en una **UPS** junto con el switch.

## 2. Cajas secundarias

1. En la Master: **Red → Conectar caja**. Aparece un código de 6 dígitos (vale 10 minutos, un solo uso).
2. En la caja nueva: ejecuta el instalador, abre Ivystock, elige **Caja secundaria**. La app encuentra la Master
   sola; escribe el código y el nombre de la caja.
3. Listo: si la Master cambia de dirección, la caja la vuelve a encontrar sola. Si se cae la red, la caja sigue
   vendiendo y envía las ventas al volver.

La red debe estar como **Privada** en Windows, en la Master y en cada caja: en redes "Públicas" el firewall bloquea
la conexión entre cajas y la app lo avisa. Cámbiala en Configuración → Red e Internet → Wi-Fi (o Ethernet) → tu red →
Tipo de perfil de red → Privada.

Si la red bloquea la búsqueda (WiFi con "aislamiento de clientes"), usa **Opciones avanzadas** en el paso 2 para
conectar con dirección y token (Red → Registro manual).

## Dónde queda todo (Master)

| Qué | Dónde |
|---|---|
| Base de datos, respaldos, registros | `C:\ProgramData\Ivystock` (`db`, `backups`, `logs`) |
| Servicios de Windows | `IvystockDB` (base de datos) e `IvystockServer` (servidor) |
| Puertos | Servidor 47300, base de datos 47432 (solo en el propio equipo), búsqueda de cajas UDP 41234. Se ven en **Red › Esta caja** |
| Firewall | "Ivystock Servidor" (el programa del servidor, en cualquier puerto) e "Ivystock Descubrimiento" (UDP 41234), solo redes privadas |

Desinstalar quita servicios y reglas, **nunca los datos**. Reinstalar los vuelve a usar.

## Actualizar

Cierra Ivystock y ejecuta el instalador de la versión nueva encima del anterior, empezando por la caja principal.
En la Master se respalda la base de datos antes; si algo falla, vuelve sola a la versión anterior con los datos
intactos y el instalador lo avisa. Cómo generar y entregar versiones: [publicar-version.md](publicar-version.md).
