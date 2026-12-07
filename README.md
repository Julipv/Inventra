<p align="center">
  <img src="frontend/src/lib/assets/logo/logo.png" alt="Inventra" width="96" />
</p>

<h1 align="center">Inventra</h1>

<p align="center">
  Inventario y punto de venta para tiendas de barrio, minimercados y locales pequeños.<br />
  Funciona en una o varias cajas del mismo local, sin internet, y sigue vendiendo aunque se caiga la red.
</p>

<p align="center">
  <a href="https://github.com/Julipv/Inventra/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/Julipv/Inventra/actions/workflows/ci.yml/badge.svg" /></a>
  <a href="LICENSE"><img alt="Licencia: PolyForm Noncommercial 1.0.0" src="https://img.shields.io/badge/licencia-PolyForm%20Noncommercial%201.0.0-blue" /></a>
  <img alt="Plataforma: Windows" src="https://img.shields.io/badge/plataforma-Windows%2010%2F11-informational" />
</p>

> **Código disponible, uso comercial con licencia.** Puedes estudiar, modificar y usar el código sin fines
> comerciales. Para operar un negocio con Inventra se necesita una licencia comercial: ver [LICENCIAS.md](LICENCIAS.md).

---

## Contenido

- [Capturas](#capturas)
- [Funcionalidades](#funcionalidades)
- [Cómo funciona](#cómo-funciona)
- [Tecnologías](#tecnologías)
- [Desarrollo](#desarrollo)
- [Pruebas](#pruebas)
- [Estructura del proyecto](#estructura-del-proyecto)
- [Construir el instalador](#construir-el-instalador)
- [Documentación](#documentación)
- [Licencia](#licencia)
- [Contribuir y seguridad](#contribuir-y-seguridad)

## Capturas

<!-- Pendiente: agregar las imágenes de docs/img (ver docs/img/README.md) y quitar este comentario.
| Punto de venta | Inventario | Comprobante |
|---|---|---|
| ![Punto de venta](docs/img/punto-de-venta.png) | ![Inventario](docs/img/inventario.png) | ![Comprobante](docs/img/comprobante.png) |
-->

Las capturas se agregarán pronto.

## Funcionalidades

- **Punto de venta** rápido con lector de código de barras, efectivo, tarjeta, transferencia, mixto o fiado,
  descuentos por línea y cálculo del cambio. Avisa si se pide más de lo que hay en inventario.
- **Comprobante** en tirilla de 80 mm o en hoja carta: imprimir, guardar en PDF o enviarlo por correo
  (opcional, desde la cuenta del negocio). Lleva logo, consecutivo con prefijo y desglose de IVA.
- **Inventario** con entradas, salidas y correcciones, vista previa de cómo queda el stock y aprobación
  opcional por un supervisor para pérdidas y ajustes.
- **Cajas** con apertura, cierre, efectivo contado, esperado y diferencia.
- **Clientes y fiado**: ventas a crédito, abonos y saldo por cliente.
- **Anulaciones y devoluciones** parciales o totales, con regreso del stock.
- **Reportes** de ventas, IVA por tarifa y productos, con exportación a Excel (CSV).
- **Auditoría**: quién hizo qué, cuánto y cuándo. Nada se borra.
- **Varias cajas**: las secundarias encuentran solas a la principal en la red local y se conectan con un
  código de 6 dígitos.
- **Sin conexión**: si la caja principal no responde, las secundarias siguen vendiendo y sincronizan al volver.
- **Actualizaciones seguras**: el instalador respalda la base de datos antes de actualizar y vuelve atrás si
  algo falla.

Roles: **Administrador**, **Supervisor**, **Cajero**, **Billetera** (vender y recibir mercancía) y
**Trabajador** (conteos y movimientos). El detalle por rol está en el [manual](docs/manual.md).

## Cómo funciona

```
              Red local del negocio (no necesita internet)
 ┌───────────────────────────────┐        ┌────────────────────────────┐
 │ Caja principal (Master)       │◄──────►│ Caja secundaria            │
 │ • App Inventra                │  HTTP  │ • App Inventra             │
 │ • API (servicio de Windows)   │        │ • Copia local del catálogo │
 │ • PostgreSQL propio           │◄─UDP───│ • Cola de ventas sin enviar│
 │ • Se anuncia en la red        │ 41234  └────────────────────────────┘
 └───────────────────────────────┘
```

- **Caja principal (Master):** guarda todos los datos. El instalador le deja su propia API y su propio
  PostgreSQL como servicios de Windows, que arrancan solos al prender el PC.
- **Cajas secundarias:** solo la app. Se emparejan una vez con el código de 6 dígitos que muestra la Master
  (Red → Conectar caja) y luego la encuentran sola por UDP aunque cambie de IP.
- **Sin red:** la secundaria vende con su última copia del catálogo y guarda las ventas en una cola. Al
  volver, la Master las acepta (ya se cobraron), nunca duplica una venta (cada una lleva una llave de
  idempotencia) y deja en **Red → Diferencias por revisar** lo inusual: stock negativo, precio distinto o
  producto desactivado. Protocolo completo en [backend/docs/SYNC_PROTOCOL.md](backend/docs/SYNC_PROTOCOL.md).

## Tecnologías

| Parte | Tecnología |
|---|---|
| API | Node.js 22, Express 5, Prisma 6, PostgreSQL 16, zod, JWT + bcrypt, pino |
| App | SvelteKit (SPA) con Svelte 5, Tailwind CSS 4, jsPDF |
| Escritorio | Tauri 2 (Rust), instalador NSIS, servicios con WinSW |
| Pruebas | `node --test` (API), Vitest y svelte-check (app), GitHub Actions |

## Desarrollo

**Requisitos:** Node.js 22+, npm 10+, Docker (o un PostgreSQL 16 propio) y, para la app de escritorio,
[Rust estable](https://www.rust-lang.org/tools/install) con los
[requisitos de Tauri](https://v2.tauri.app/start/prerequisites/).

```bash
# 1. Base de datos
docker compose up -d postgres

# 2. API  →  http://localhost:3000  (documentación interactiva en /docs)
cd backend
cp .env.example .env
npm install
npx prisma migrate dev
npm run seed          # empresa de ejemplo con datos ficticios
npm run dev

# 3. App, en otra terminal
cd frontend
cp .env.example .env  # VITE_API_BASE_URL=http://localhost:3000
npm install
npm run tauri dev     # app de escritorio  (o `npm run dev` para verla en el navegador)
```

Usuarios de ejemplo después de `npm run seed`:

| Usuario | Contraseña | Rol |
|---|---|---|
| `admin` | `admin12345` | Administrador |
| `ana.lopez` | `supervisor123` | Supervisor |
| `pedro.ramirez` | `cajero12345` | Cajero |

### Scripts útiles

| Dónde | Comando | Para qué |
|---|---|---|
| `backend` | `npm run dev` | API con recarga automática |
| `backend` | `npm run seed` · `npm run seed:reset` | Datos de ejemplo · reiniciarlos (bloqueado en producción) |
| `backend` | `npx prisma migrate dev` | Crear o aplicar migraciones |
| `frontend` | `npm run dev` · `npm run tauri dev` | App en el navegador · app de escritorio |
| `frontend` | `npm run lint` · `npm run check` | ESLint · tipos con svelte-check |

### Variables de entorno

La API se configura con `backend/.env` (ver [backend/.env.example](backend/.env.example)): `DATABASE_URL`,
`JWT_SECRET` (obligatorio en producción, 32 caracteres o más), `PORT`, `HOST`, `CORS_ORIGIN`, `REPORT_TZ`,
`LOG_LEVEL`, `ENABLE_SWAGGER` y `TRUST_PROXY`. En una tienda, el instalador genera este archivo con
contraseñas aleatorias en `C:\ProgramData\Inventra\secrets\server.env`.

El correo saliente no usa variables de entorno: se configura en la app (Empresa → Correo) y la contraseña se
guarda cifrada (AES-256-GCM) con una llave derivada de `JWT_SECRET`.

## Pruebas

```bash
# API: unitarias + integración (necesita la base inventra_test; ver backend/.env.test.example)
cd backend && npm test

# App: pruebas, tipos y lint
cd frontend && npm test && npm run check && npm run lint
```

GitHub Actions corre todo esto en cada push y pull request ([.github/workflows/ci.yml](.github/workflows/ci.yml)).

## Estructura del proyecto

```
Inventra/
├── backend/                API REST
│   ├── src/core/           configuración, errores, seguridad, validación, base de datos
│   ├── src/modules/        un módulo por dominio: auth, products, inventory, sales, cash, customers,
│   │                       providers, counts, reports, audit, mail, network (emparejar y sincronizar)
│   ├── prisma/             esquema, migraciones y datos de ejemplo
│   └── tests/              unit/ e integration/
├── frontend/               App de escritorio
│   ├── src/routes/         pantallas
│   ├── src/features/       lógica por área: pos, sales, inventory, offline, setup, mail, legal…
│   ├── src/lib/            cliente de la API, componentes de interfaz, stores
│   └── src-tauri/          Rust (descubrir y preparar la Master, guardar PDF), instalador NSIS
├── scripts/windows/        construir el instalador, preparar la Master, restablecer el administrador
└── docs/                   manual, instalación, soporte, publicación de versiones y textos legales
```

Cada módulo de la API sigue la misma forma: `*.routes.js` (rutas y permisos) → `*.controller.js` →
`*.service.js` (reglas de negocio) → `*.repository.js` (Prisma), con la validación en `*.validators.js`.

## Construir el instalador

```powershell
powershell -ExecutionPolicy Bypass -File scripts\windows\build-installer.ps1
```

Descarga Node, PostgreSQL y WinSW (con caché y verificación de hash, ver
`scripts/windows/runtime.lock.json`), arma la API y genera
`frontend\src-tauri\target\release\bundle\nsis\Inventra_<versión>_x64-setup.exe`.

El instalador oficial **no se distribuye en este repositorio ni en Releases**: se entrega a cada tienda con
licencia. Ver [docs/publicar-version.md](docs/publicar-version.md).

## Documentación

| Para… | Lee |
|---|---|
| Usar la app, por rol | [docs/manual.md](docs/manual.md) |
| Instalar en una tienda | [docs/instalacion.md](docs/instalacion.md) |
| Respaldos y problemas frecuentes | [docs/soporte.md](docs/soporte.md) |
| Publicar una versión nueva | [docs/publicar-version.md](docs/publicar-version.md) |
| Sincronización entre cajas | [backend/docs/SYNC_PROTOCOL.md](backend/docs/SYNC_PROTOCOL.md) |
| Cambios por versión | [CHANGELOG.md](CHANGELOG.md) |

Con la API en marcha, la referencia de endpoints está en `http://localhost:3000/docs` (Swagger).

**No incluye:** factura electrónica DIAN (el comprobante dice "no es factura electrónica"), impresión directa
ESC/POS (se imprime con el driver de Windows), HTTPS en la red local ni actualizaciones automáticas.

## Licencia

[PolyForm Noncommercial License 1.0.0](LICENSE). En resumen:

- **Puedes** leer, estudiar, modificar y compartir el código para uso personal, educativo, de investigación o de
  organizaciones sin ánimo de lucro.
- **No puedes** usarlo para operar un negocio, venderlo, ofrecerlo como servicio ni distribuirlo con otro nombre
  sin una licencia comercial.
- El nombre **Inventra** y su logo no están incluidos en la licencia: ver [MARCA.md](MARCA.md).

Explicación completa y cómo pedir una licencia comercial: [LICENCIAS.md](LICENCIAS.md). Los términos que
acepta cada tienda al instalar están en [docs/legal](docs/legal).

## Contribuir y seguridad

- Cómo proponer cambios: [CONTRIBUTING.md](CONTRIBUTING.md).
- Fallas de seguridad: repórtalas en privado como indica [SECURITY.md](SECURITY.md), nunca en un issue público.

Hecho por [Julipv](https://github.com/Julipv).
