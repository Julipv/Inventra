# Cómo contribuir

¡Gracias por querer mejorar Inventra! Antes de empezar, lee [LICENCIAS.md](LICENCIAS.md): el código es
software libre bajo la AGPL-3.0.

## Reportar un error o pedir una mejora

Abre un *issue* con la plantilla correspondiente. Incluye la versión (Configuración o el nombre del
instalador), los pasos para reproducirlo y qué esperabas que pasara. **No incluyas datos reales de
clientes, ventas ni contraseñas.**

Las vulnerabilidades de seguridad **no** se reportan en issues: sigue [SECURITY.md](SECURITY.md).

## Preparar el entorno

Requisitos: Node.js 22+, npm 10+, PostgreSQL 16 (o `docker compose up -d postgres`) y Rust estable para la
app de escritorio. Los pasos están en el [README](README.md#desarrollo).

## Enviar cambios

1. Haz un fork y crea una rama desde `dev` (`feat/…`, `fix/…`, `docs/…`).
2. Mantén el estilo del código: tabulaciones en Svelte, nombres en inglés, textos de la interfaz y
   comentarios en español claro. No reformatees archivos que no cambias.
3. Agrega o actualiza pruebas. Antes de enviar, corre:
   ```bash
   cd backend && npm test
   cd frontend && npm run check && npm test && npm run lint
   ```
4. Si cambias la base de datos, agrega una migración nueva en `backend/prisma/migrations/`. Las
   migraciones solo **agregan**: nunca borres ni renombres columnas en la misma versión
   (ver [docs/publicar-version.md](docs/publicar-version.md)).
5. Abre el pull request contra `dev` explicando qué cambia y cómo lo probaste.

## Ramas

- `dev`: aquí llegan todos los cambios, por pull request desde una rama de trabajo.
- `main`: solo la versión publicada. Pasa de `dev` a `main` al sacar una versión nueva, con su etiqueta
  (`v1.0.1`, `v1.1.0`…), como explica [docs/publicar-version.md](docs/publicar-version.md).

## Licencia de tus contribuciones

Al enviar un pull request confirmas que:

- El código es tuyo o tienes derecho a aportarlo.
- Lo aportas bajo la [AGPL-3.0](LICENSE) **y** autorizas a la autora del proyecto ([Julipv](https://github.com/Julipv))
  a usarlo también en versiones a la medida bajo otras licencias, sin pago ni obligación adicional.

Así la autora puede seguir ofreciendo versiones a la medida a empresas sin pedirle permiso a cada
colaborador. Si no estás de acuerdo, no envíes el cambio y abre un issue para conversarlo.
