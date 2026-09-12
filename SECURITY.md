# Security Policy

## Supported Versions

| Version | Supported |
|---|---|
| 1.x.x  | Yes |

## Reporting a Vulnerability

Por favor NO abras un issue publico para reportar vulnerabilidades. Escribenos a
**security@inventra.local** (placeholder - reemplazar con tu correo real) con:

- Descripcion detallada del problema
- Pasos para reproducir
- Impacto potencial
- Tu nombre y contacto si quieres ser acreditado

Responderemos en menos de 72 horas.

## Buenas practicas de despliegue

- Cambia `JWT_SECRET` antes de salir a produccion (>= 64 bytes aleatorios).
- Usa HTTPS en el reverse proxy (Nginx, Caddy, Traefik).
- Si expones la API en una red LAN para nodos secundarios, considera VPN o TLS mutuo.
- Restringe `CORS_ORIGIN` a tus dominios reales.
- Configura backups periodicos de PostgreSQL.
- Aplica actualizaciones de Node.js y dependencias (`npm audit`).
