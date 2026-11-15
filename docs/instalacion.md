# Instalar Inventra

Un solo instalador para todas las cajas: **`Inventra_<versión>_x64-setup.exe`**. No necesita internet ni nada
instalado antes: trae su propio servidor, su propia base de datos (PostgreSQL 16) y no toca otros programas
del equipo (si ya hay otro PostgreSQL, Inventra usa uno propio en otro puerto).

## 1. Caja principal (Master)

1. Ejecuta el instalador. Si Windows muestra "Windows protegió su PC": **Más información → Ejecutar de todas formas**.
2. Abre Inventra. En la primera pantalla elige **Caja principal**.
3. Llena los datos del negocio y del administrador y pulsa **Crear empresa**. Windows pedirá permiso de
   administrador **una vez**: acéptalo. En 1–2 minutos quedan listos la base de datos y el servidor como
   servicios de Windows (arrancan solos al prender el PC, aunque nadie abra la app).

Recomendado: la Master conectada por **cable**, con IP fija en el router y en una **UPS** junto con el switch.

## 2. Cajas secundarias

1. En la Master: **Red → Conectar caja**. Aparece un código de 6 dígitos (vale 10 minutos, un solo uso).
2. En la caja nueva: ejecuta el instalador, abre Inventra, elige **Caja secundaria**. La app encuentra la Master
   sola; escribe el código y el nombre de la caja.
3. Listo: si la Master cambia de dirección, la caja la vuelve a encontrar sola. Si se cae la red, la caja sigue
   vendiendo y envía las ventas al volver.

Si la red bloquea la búsqueda (WiFi con "aislamiento de clientes"), usa **Opciones avanzadas** en el paso 2 para
conectar con dirección y token (Red → Registro manual).

## Dónde queda todo (Master)

| Qué | Dónde |
|---|---|
| Base de datos, respaldos, registros | `C:\ProgramData\Inventra` (`db`, `backups`, `logs`) |
| Servicios de Windows | `InventraDB` (base de datos) e `InventraServer` (servidor) |
| Firewall | "Inventra Servidor" (TCP) e "Inventra Descubrimiento" (UDP 41234), solo redes privadas |

Desinstalar quita servicios y reglas, **nunca los datos**. Reinstalar los vuelve a usar.

## Actualizar

Cierra Inventra y ejecuta el instalador de la versión nueva encima del anterior, empezando por la caja principal.
En la Master se respalda la base de datos antes; si algo falla, vuelve sola a la versión anterior con los datos
intactos y el instalador lo avisa. Cómo generar y entregar versiones: [publicar-version.md](publicar-version.md).
