# Licencias de Inventra

Este documento explica, en lenguaje sencillo, qué puedes hacer con Inventra y qué no. Si hay diferencia
entre este resumen y el texto legal, manda el texto legal: [LICENSE](LICENSE) para el código y
[docs/legal/licencia.md](docs/legal/licencia.md) para el programa instalado en una tienda.

## En una frase

**El código de Inventra es visible y gratuito para usos sin ánimo de lucro, pero no se puede vender ni usar
en un negocio sin una licencia comercial de la autora.**

Inventra se publica bajo la [PolyForm Noncommercial License 1.0.0](https://polyformproject.org/licenses/noncommercial/1.0.0).
No es "open source" en el sentido de la Open Source Initiative, porque limita el uso comercial: es
**código fuente disponible** (*source-available*).

## Lo que SÍ puedes hacer, gratis

| Uso | ¿Permitido? |
|---|---|
| Leer el código, aprender de él y estudiarlo | Sí |
| Descargarlo, compilarlo y probarlo en tu computador | Sí |
| Usarlo en proyectos personales, de estudio o pasatiempo | Sí |
| Usarlo en colegios, universidades, fundaciones, ONG y entidades públicas | Sí |
| Modificarlo para esos mismos fines | Sí |
| Compartir copias o versiones modificadas para esos fines, incluyendo el archivo `LICENSE` y los avisos `Required Notice` | Sí |
| Reportar errores o proponer mejoras (ver [CONTRIBUTING.md](CONTRIBUTING.md)) | Sí |

## Lo que NO puedes hacer sin licencia comercial

| Uso | ¿Permitido? |
|---|---|
| Usar Inventra para operar un negocio: tienda, minimercado, restaurante, distribuidora, etc. | No |
| Venderlo, revenderlo, alquilarlo o cobrar por instalarlo | No |
| Ofrecerlo como servicio (en la nube o a terceros) a cambio de dinero | No |
| Incluirlo, total o parcialmente, en un producto o servicio comercial | No |
| Publicarlo con otro nombre o hacerlo pasar como propio | No |
| Usar el nombre "Inventra" o su logo para tus propios productos (ver [MARCA.md](MARCA.md)) | No |

Un negocio que usa Inventra para vender **es uso comercial**, aunque no cobre por el software. Por eso cada
tienda necesita su licencia de uso.

## Cómo obtener una licencia comercial

Abre un [issue con la etiqueta "licencia comercial"](https://github.com/Julipv/Inventra/issues/new?labels=licencia%20comercial&title=Licencia%20comercial)
con el nombre del negocio, la ciudad y cuántas cajas va a usar. Los datos privados se piden después por un canal privado.
La licencia comercial incluye:

- Derecho de uso por establecimiento, según la [Licencia de uso](docs/legal/licencia.md).
- El instalador para Windows, que **no se publica** en GitHub ni en sitios públicos: se entrega por un canal
  privado (ver [docs/publicar-version.md](docs/publicar-version.md)).
- Soporte e instalación según lo acordado.

También se pueden acordar licencias para integradores o revendedores autorizados.

## Qué hay en este repositorio y qué no

| Se publica | No se publica |
|---|---|
| Código del servidor, la app y el instalador | Instaladores `.exe` ya compilados |
| Migraciones de base de datos y pruebas | Archivos `.env` con secretos (solo hay `.env.example`) |
| Documentación de uso, instalación y soporte | Bases de datos, respaldos o datos de clientes reales |
| Textos legales (términos, licencia de uso, privacidad) | Certificados de firma de código |

Los usuarios y contraseñas que aparecen en el código (por ejemplo `admin12345`) son **solo de la base de
demostración** y de las pruebas automáticas; una instalación real genera los suyos.

## Componentes de terceros

Inventra usa bibliotecas de código abierto con licencias permisivas (MIT, Apache-2.0, BSD, ISC) y las
fuentes IBM Plex Sans y Space Grotesk (SIL Open Font License 1.1). El instalador incluye PostgreSQL
(licencia PostgreSQL), Node.js (MIT), WinSW (MIT) y el instalador sin conexión de Microsoft WebView2,
cada uno bajo su propia licencia. Estas licencias siguen aplicando a esos componentes; la licencia
de Inventra cubre solo el código propio de Inventra.

## Contribuciones

Si envías código, aceptas que la autora pueda distribuirlo bajo esta licencia y también bajo licencias
comerciales. Detalle en [CONTRIBUTING.md](CONTRIBUTING.md).

## Preguntas frecuentes

**¿Puedo instalarlo gratis en la tienda de mi familia?** No: es un negocio. Escribe para una licencia.

**¿Puedo usarlo para mi trabajo de grado o un curso?** Sí, es uso educativo.

**¿Una fundación puede usarlo para su bodega de donaciones?** Sí, las organizaciones benéficas están
permitidas.

**¿Puedo hacer un fork y mejorarlo?** Sí, para fines no comerciales y manteniendo `LICENSE` y los avisos.
Si quieres que tu mejora llegue a todos, envíala como pull request.
