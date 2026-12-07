# Política de seguridad

## Versiones con soporte

| Versión | Soporte |
|---|---|
| 1.x.x | Sí |

## Reportar una vulnerabilidad

No la publiques en un issue. Repórtala en privado en la pestaña **Security → Report a vulnerability**
(https://github.com/Julipv/Inventra/security/advisories/new) con:

- Descripción del problema
- Pasos para reproducirlo
- Impacto posible
- Tu nombre y contacto si quieres que te demos crédito

Respondemos en menos de 72 horas.

## Buenas prácticas en la tienda

Inventra corre en la red local del negocio, sin internet.

- El instalador genera solo un `JWT_SECRET` y contraseñas de base de datos aleatorias en
  `C:\ProgramData\Inventra\secrets`; no los copies ni los compartas.
- No expongas el puerto del servidor a internet (ni lo redirijas desde el router). Las reglas de firewall de
  Inventra solo abren los perfiles de red privada y de dominio.
- El tráfico entre cajas va por HTTP sin cifrar dentro de la red local: usa una red cableada o un WiFi con
  contraseña, separada del WiFi de clientes.
- Cada persona debe tener su propio usuario; desactiva las cuentas de quien ya no trabaje en el local.
- Guarda respaldos fuera de la caja principal (ver README → Respaldos).
- Mantén Windows actualizado e instala las versiones nuevas de Inventra que recibas.
