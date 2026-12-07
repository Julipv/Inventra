import { CREDIT, PROVIDER, PROVIDER_SECTION, type LegalDocument } from "./legal";

export const license: LegalDocument = {
	id: "licencia",
	label: "Licencia",
	title: "Licencia del software",
	sections: [
		PROVIDER_SECTION,
		{
			heading: "1. Software libre y gratuito",
			paragraphs: [
				"Inventra es software libre, distribuido bajo la Licencia Pública General Affero de GNU, versión 3 (GNU AGPL-3.0), cuyo texto completo está en el archivo LICENSE del código fuente y en https://www.gnu.org/licenses/agpl-3.0.html. Ese texto es el que rige; este documento lo resume.",
				"Cualquier persona o establecimiento de comercio puede instalarlo y usarlo gratis, también en la operación de su negocio, sin pagar licencias a la Autora.",
			],
		},
		{
			heading: "2. Lo que la licencia permite y exige",
			paragraphs: [
				"Puedes usar, estudiar, copiar y modificar el software, y compartirlo con otros, con o sin cambios.",
				`Si distribuyes una versión modificada o la ofreces a otros para que la usen por red, debes publicarla bajo la misma licencia AGPL-3.0, entregar su código fuente y conservar los avisos de autoría y de licencia, entre ellos la leyenda «${CREDIT}».`,
				"La Autora es la titular de los derechos de autor sobre Inventra (Ley 23 de 1982 y Decisión Andina 351 de 1993) y puede ofrecer, además, versiones a la medida o licencias distintas a quien las solicite.",
			],
		},
		{
			heading: "3. Nombre y logo",
			paragraphs: [
				"La licencia cubre el código, no el nombre «Inventra» ni su logo. Una versión modificada que se distribuya debe usar otro nombre y otro logo, salvo autorización de la Autora.",
			],
		},
		{
			heading: "4. Instalación local",
			paragraphs: [
				"Inventra se instala y funciona en los equipos y en la red local de quien lo usa. La Autora no aloja, administra ni respalda esa información. La disponibilidad, el mantenimiento, la seguridad y las copias de respaldo de los equipos y de los datos son responsabilidad de quien usa el software.",
			],
		},
		{
			heading: "5. Sin garantía",
			paragraphs: [
				"En la máxima medida permitida por la ley, el software se entrega «tal como está», sin garantías de funcionamiento ininterrumpido, de ausencia de errores ni de idoneidad para un propósito particular, como lo establecen las secciones 15 y 16 de la AGPL-3.0. La Autora no responde por lucro cesante, pérdida de datos, interrupción del negocio ni daños derivados del uso del software, salvo en los casos que la ley no permita excluir.",
				"Inventra no es un sistema de facturación electrónica habilitado ante la DIAN y sus comprobantes de venta no reemplazan la factura electrónica. El cumplimiento de las obligaciones tributarias y contables corresponde a cada establecimiento.",
			],
		},
		{
			heading: "6. Soporte y versiones a la medida",
			paragraphs: [
				`El software gratuito no incluye soporte. Para soporte, instalación, funciones a la medida o una versión dedicada a un negocio, contacta a la Autora en ${PROVIDER.contact}.`,
			],
		},
		{
			heading: "7. Ley aplicable",
			paragraphs: [
				"En lo que la AGPL-3.0 no regule, este documento se rige por las leyes de la República de Colombia.",
			],
		},
	],
};
