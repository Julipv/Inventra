# Inventra

**Inventario y punto de venta para tiendas**, pensado para que cualquier persona lo use sin capacitación.
Funciona en una o varias cajas dentro del mismo local, **sigue vendiendo aunque se caiga la red** y se
actualiza sin perder datos.

- **Punto de venta** rápido con lector de código de barras, efectivo/tarjeta y comprobante.
- **Inventario claro**: cantidad grande por producto y botones **＋ Entrada**, **− Salida** y **✎ Corregir**,
  con vista previa *"Hay 12 → −3 → Quedarían 9"* antes de guardar.
- **Aprobaciones opcionales**: el negocio decide si ajustes y pérdidas los revisa un supervisor.
- **Varias cajas**: las cajas secundarias encuentran solas a la caja principal en la red local.
- **Sin conexión**: si la caja principal no responde, las demás siguen vendiendo y sincronizan al volver.
- **Clientes y fiado**: registro de clientes (también desde el cobro), ventas a crédito, abonos y saldo.
- **Comprobante** en tirilla o en hoja carta, para imprimir o guardar en PDF, con logo y consecutivo propio.
- **Comprobante por correo** (opcional): se envía en PDF al cliente desde la cuenta de correo del negocio
  (Gmail, Outlook, Yahoo u otro SMTP); se marca al cobrar o se envía después desde el comprobante.
- **Descuentos por línea**, costo y stock mínimo por producto, proveedores y exportación a Excel (CSV).
- **Auditoría**: quién hizo qué, cuánto y cuándo; nada se borra.
- **Actualizaciones seguras**: el instalador nuevo respalda la base de datos antes de actualizar y vuelve atrás
  si algo falla.

| Para… | Lee |
|---|---|
| Usar la app (por rol) | [docs/manual.md](docs/manual.md) |
| Instalar en una tienda (con requisitos) | [docs/instalacion.md](docs/instalacion.md) |
| Respaldos, problemas frecuentes | [docs/soporte.md](docs/soporte.md) |
| Presentar Inventra a un cliente | [docs/ficha-comercial.md](docs/ficha-comercial.md) |
| Generar y entregar una versión nueva | [docs/publicar-version.md](docs/publicar-version.md) |
| Protocolo de sincronización entre cajas | [backend/docs/SYNC_PROTOCOL.md](backend/docs/SYNC_PROTOCOL.md) |
| Qué se puede hacer con el código (licencia) | [LICENCIAS.md](LICENCIAS.md) |
| Uso del nombre y el logo | [MARCA.md](MARCA.md) |
| Contribuir | [CONTRIBUTING.md](CONTRIBUTING.md) |
| Reportar una vulnerabilidad | [SECURITY.md](SECURITY.md) |

> **Código disponible, uso comercial con licencia.** El código es público para estudiarlo, aprenderlo y usarlo sin
> fines comerciales. Para usar Inventra en un negocio se necesita una licencia comercial. Detalle en
> [LICENCIAS.md](LICENCIAS.md).

---

## Cómo funciona

```
              Red local del negocio (no necesita internet)
 ┌──────────────────────────────┐        ┌───────────────────────────┐
 │ Caja principal (Master)       │◄──────►│ Caja secundaria           │
 │ • App Inventra                │  HTTP  │ • App Inventra            │
 │ • Servidor (servicio Windows) │        │ • Copia local del catálogo│
 │ • PostgreSQL propio           │◄─UDP───│ • Cola de ventas sin envío│
 │ • Se anuncia en la red        │ 41234  └───────────────────────────┘
 └──────────────────────────────┘
```

- **Caja principal (Master):** guarda todo. El instalador le pone su propio servidor y su propia base de
  datos como servicios de Windows; arrancan solos al prender el PC.
- **Cajas secundarias:** solo la app. Se conectan una vez con un **código de 6 dígitos** que muestra la
  Master (Red → Conectar caja) y desde ahí se reconectan solas aunque la Master cambie de IP.
- **Si se cae la red:** la secundaria vende con su última copia del catálogo y guarda las ventas en una cola.
  Al volver, la Master las acepta todas (ya se cobraron), nunca duplica una venta y deja en
  **Red → Diferencias por revisar** lo inusual: stock que quedó negativo, precio anterior o producto
  desactivado.

### Reglas de inventario

| Movimiento | Efecto | ¿Necesita aprobación? |
|---|---|---|
| Llegó mercancía (`PURCHASE`) | Suma | No |
| Devolución de cliente (`RETURN`) | Suma | No |
| Ajuste a favor (`ADJUSTMENT_IN`) | Suma | Sí* |
| Vencido o perdido (`LOSS`) | Resta | Sí* |
| Dañado (`DAMAGE`) | Resta | Sí* |
| Ajuste en contra (`ADJUSTMENT_OUT`) | Resta | Sí* |

\* Se aplica de inmediato si lo hace un **administrador**, si es la **primera carga** del producto (stock 0 y
sin movimientos previos) o si la empresa **desactivó las aprobaciones** (Empresa → Exigir aprobación de
movimientos). Todo movimiento queda registrado en Auditoría. El stock nunca queda negativo, salvo ventas
sin conexión ya cobradas, que quedan señaladas para revisión. Las ventas se registran desde el punto de venta.

### Roles

| Rol | Puede |
|---|---|
| **Administrador** | Todo, incluidos usuarios, empresa y aprobaciones |
| **Supervisor** | Productos, inventario, reportes, aprobar movimientos, red |
| **Cajero** | Vender, ver productos, conteos y todos los movimientos de inventario |
| **Billetera** | Vender y registrar llegada de mercancía |
| **Trabajador** | Conteos y movimientos (sin devoluciones de cliente) |

Cada usuario entra con su **usuario** (por ejemplo `caja1`) y contraseña; el correo se guarda para
recuperar la cuenta.

---

## Desarrollo

**Requisitos:** Node.js 22+, npm 10+, PostgreSQL 16 (o `docker compose up -d postgres`) y, para la app de
escritorio, Rust estable.

```bash
# 1. Servidor
cd backend
cp .env.example .env        # ajusta DATABASE_URL
npm install
npx prisma migrate dev
npm run seed                # empresa demo (npm run seed:reset la reinicia; bloqueado en producción)
npm run dev                 # http://localhost:3000  ·  documentación: /docs

# 2. App (otra terminal)
cd frontend
cp .env.example .env        # VITE_API_BASE_URL=http://localhost:3000
npm install
npm run tauri dev           # app de escritorio (o `npm run dev` para el navegador en :1420)
```

Usuarios demo tras `npm run seed`:

| Usuario | Contraseña | Rol |
|---|---|---|
| `admin` | `admin12345` | Administrador |
| `ana.lopez` | `supervisor123` | Supervisor |
| `pedro.ramirez` | `cajero12345` | Cajero |
| `lucia.gomez` | `cajero12345` | Cajero |

### Pruebas

```bash
cd backend && npm test        # unitarias + integración (backend/.env.test apunta a la BD inventra_test)
cd frontend && npx vitest run && npm run check
```

### Construir el instalador

```powershell
powershell -ExecutionPolicy Bypass -File scripts\windows\build-installer.ps1
```

Descarga (con caché y verificación de hash) Node, PostgreSQL y WinSW, arma el servidor y genera
`frontend\src-tauri\target\release\bundle\nsis\Inventra_<versión>_x64-setup.exe`. El instalador es
privado (Inventra se vende): se entrega a cada cliente por un canal privado. Detalle en
[docs/publicar-version.md](docs/publicar-version.md).

---

## Referencia técnica

**Pila:** Node.js + Express 5 + Prisma 6 + PostgreSQL 16 · SvelteKit + Svelte 5 (SPA) · Tauri 2 (Rust) ·
JWT + bcrypt · Tailwind 4.

### Endpoints principales

| Método | Ruta | Descripción |
|---|---|---|
| `POST` | `/auth/setup` | Crea empresa + primer administrador (una sola vez) |
| `POST` | `/auth/login` | Inicia sesión con `username` y `password` |
| `GET` | `/auth/me` · `PATCH /auth/me/password` | Usuario actual · cambiar contraseña |
| `GET`/`POST`/`PATCH`/`DELETE` | `/products` | Productos |
| `GET` | `/inventory/stock` | Existencias |
| `POST` | `/inventory/movement` | Movimiento de inventario (aplica las reglas de aprobación) |
| `GET` | `/inventory/movements/pending` | Movimientos por aprobar |
| `POST` | `/counts` | Conteo físico |
| `POST` | `/sales` · `GET /sales` | Venta (idempotente) · historial paginado |
| `GET` | `/companies/me/policy` | ¿La empresa exige aprobación de movimientos? |
| `POST` | `/network/pairing-codes` | Código de 6 dígitos para conectar una caja (admin) |
| `POST` | `/network/pair` · `/network/proof` | Emparejar caja · prueba de identidad de la Master |
| `POST` | `/network/sync/submit` | Ventas sin conexión de una caja (máx. 200) |
| `GET` | `/network/discrepancies` | Diferencias por revisar tras sincronizar |
| `GET` · `PUT` | `/mail/settings` | Correo saliente (SMTP); la contraseña nunca se devuelve (admin) |
| `POST` | `/mail/test` · `/mail/receipt` | Correo de prueba (admin) · enviar el comprobante en PDF (quien vende) |
| `GET` | `/reports/*` · `/audit/recent` | Reportes · auditoría (ventas agrupadas con sus productos) |
| `GET` | `/health` | `{ status, database }` |

### Variables de entorno (`backend/.env`)

| Variable | Descripción | Ejemplo |
|---|---|---|
| `DATABASE_URL` | Conexión a PostgreSQL | `postgresql://user:pass@127.0.0.1:5432/inventra?schema=public` |
| `JWT_SECRET` | Obligatorio en producción, ≥ 32 caracteres | salida de `crypto.randomBytes(64)` |
| `PORT` · `HOST` | Puerto y dirección de escucha | `3000` · `0.0.0.0` |
| `JWT_EXPIRES_IN` | Duración de la sesión | `12h` |
| `CORS_ORIGIN` | Orígenes permitidos, separados por comas | `http://localhost:1420,tauri://localhost,http://tauri.localhost` |
| `REPORT_TZ` | Zona horaria de reportes | `America/Bogota` |
| `LOG_LEVEL` · `ENABLE_SWAGGER` · `TRUST_PROXY` | Registro · `/docs` en producción · proxies | `info` · `false` · `1` |

El correo saliente no usa variables de entorno: se configura en la app (**Empresa → Correo**) y la contraseña
se guarda cifrada (AES-256-GCM) con una llave derivada de `JWT_SECRET`. Si cambias `JWT_SECRET`, hay que volver a
escribir la contraseña del correo.

En una instalación real el instalador genera este archivo solo (contraseñas aleatorias, puertos libres) en
`C:\ProgramData\Inventra\secrets\server.env`.

### Respaldos

Antes de cada actualización la Master guarda un respaldo automático en `C:\ProgramData\Inventra\backups`
(los 5 últimos). Respaldo manual y restauración: [docs/soporte.md](docs/soporte.md).

### Qué no incluye

Factura electrónica DIAN (el comprobante dice "no es factura electrónica"), impresión directa ESC/POS
(se imprime con el driver de Windows), recuperación de contraseña por correo (el correo solo envía comprobantes), HTTPS
en la red local, licencias por tienda ni actualizaciones automáticas (las versiones se entregan por canal privado).

### Estructura

```
Inventra/
├── backend/              API (Express + Prisma): modules/ auth, products, inventory, sales, counts,
│                         network (emparejamiento, sincronización, anuncio), audit, reports
├── frontend/             App (SvelteKit + Tauri)
│   ├── src/              routes/ pantallas · features/ pos, inventory, offline, setup… · lib/ ui y API
│   └── src-tauri/        Rust (descubrimiento, preparar Master), instalador NSIS e imágenes
├── scripts/windows/      build-installer, provision-master (instalar/actualizar), imágenes del instalador
└── docs/                 Manual, instalación, soporte, ficha comercial, publicación y textos legales
```

---

## Licencia

Inventra se publica bajo la [PolyForm Noncommercial License 1.0.0](LICENSE). En resumen:

- **Puedes** leer, estudiar, modificar y compartir el código para uso personal, educativo, de investigación o de
  organizaciones sin ánimo de lucro.
- **No puedes** usarlo para operar un negocio, venderlo, ofrecerlo como servicio ni distribuirlo con otro nombre
  sin una licencia comercial.
- El nombre **Inventra** y su logo no están incluidos en la licencia: ver [MARCA.md](MARCA.md).

Explicación completa y cómo pedir una licencia comercial: [LICENCIAS.md](LICENCIAS.md). Los términos que acepta
cada tienda al instalar están en [docs/legal](docs/legal).

El instalador **no** se publica en este repositorio ni en Releases: se entrega a cada tienda licenciada por canal
privado.
