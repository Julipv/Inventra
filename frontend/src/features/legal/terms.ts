import { PROVIDER, PROVIDER_SECTION, type LegalDocument } from "./legal";

export const terms: LegalDocument = {
	id: "terminos",
	label: "Términos",
	title: "Términos y condiciones de uso",
	sections: [
		PROVIDER_SECTION,
		{
			heading: "1. Aceptación",
			paragraphs: [
				"Estos términos regulan el uso de Inventra por parte del establecimiento de comercio que lo instala (en adelante, «el Establecimiento»). La persona que realiza la instalación declara que actúa en nombre del Establecimiento y que cuenta con facultades para obligarlo.",
				"La aceptación se manifiesta al marcar la casilla correspondiente durante la instalación. El software registra la versión aceptada, la fecha de aceptación y el usuario administrador que la realizó. Sin esa aceptación no es posible completar la instalación.",
			],
		},
		{
			heading: "2. Descripción del software",
			paragraphs: [
				"Inventra es un software de punto de venta e inventario que se instala y ejecuta localmente en los equipos del Establecimiento. La información que se registra en él (productos, existencias, ventas, clientes, usuarios y movimientos de caja) se guarda en la base de datos instalada en esos equipos y no se envía a la Proveedora.",
			],
		},
		{
			heading: "3. Cuentas de usuario y contraseñas",
			paragraphs: [
				"El usuario administrador crea las cuentas de las personas que usan el software y les asigna un rol. Cada cuenta es personal: su titular debe mantener la contraseña en reserva y no compartirla.",
				"El Establecimiento responde por las acciones realizadas con las cuentas de sus usuarios. Debe desactivar oportunamente las cuentas de quienes ya no trabajen en él y cambiar las contraseñas ante cualquier sospecha de uso indebido.",
			],
		},
		{
			heading: "4. Responsabilidades del Establecimiento",
			paragraphs: [
				"a) Registrar información exacta y mantenerla actualizada, en particular precios, impuestos, existencias y datos de clientes. Los cálculos y reportes del software dependen de la información que se registra.",
				"b) Hacer copias de respaldo periódicas de su información y guardarlas fuera del equipo principal. La pérdida de información por falta de copias de respaldo no es responsabilidad de la Proveedora.",
				"c) Cumplir la normativa que le aplica, incluidas sus obligaciones tributarias y contables ante la DIAN. Los comprobantes que emite Inventra no son facturas electrónicas; cuando el Establecimiento esté obligado a facturar electrónicamente deberá hacerlo por un medio habilitado para ello.",
				"d) Cumplir, como Responsable del Tratamiento, el régimen de protección de datos personales respecto de la información de sus clientes, empleados y proveedores, según la Política de tratamiento de datos personales de Inventra.",
				"e) Mantener seguros los equipos y la red en que funciona el software: sistema operativo actualizado, protección contra programas maliciosos y acceso físico restringido.",
			],
		},
		{
			heading: "5. Uso permitido",
			paragraphs: [
				"El software solo puede usarse para la operación lícita del Establecimiento y dentro de los límites de la Licencia de uso del software, que forma parte integral de estos términos.",
			],
		},
		{
			heading: "6. Disponibilidad",
			paragraphs: [
				"El funcionamiento de Inventra depende de los equipos, de la energía eléctrica y de la red local del Establecimiento. La Proveedora no garantiza un funcionamiento ininterrumpido ni libre de errores.",
			],
		},
		{
			heading: "7. Cambios a estos términos",
			paragraphs: [
				"La Proveedora podrá actualizar estos términos. Cada versión se identifica con su fecha y las nuevas versiones podrán requerir una nueva aceptación para seguir usando el software.",
			],
		},
		{
			heading: "8. Ley aplicable y contacto",
			paragraphs: [
				"A estos términos se aplican las mismas reglas de ley aplicable y solución de controversias previstas en la Licencia de uso del software.",
				`Las consultas sobre estos términos se dirigen a un issue en ${PROVIDER.contact}.`,
			],
		},
	],
};
