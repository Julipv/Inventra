import { CREDIT, PROVIDER, PROVIDER_SECTION, type LegalDocument } from "./legal";

export const license: LegalDocument = {
	id: "licencia",
	label: "Licencia",
	title: "Licencia de uso del software",
	sections: [
		PROVIDER_SECTION,
		{
			heading: "1. Objeto de la licencia",
			paragraphs: [
				"Mediante este documento la Autora concede al establecimiento de comercio que instala Inventra (en adelante, «el Licenciatario») una licencia de uso no exclusiva, intransferible, revocable y limitada, para instalar y ejecutar el software en los equipos de su propio establecimiento y utilizarlo en la operación interna de su negocio.",
				"La licencia otorga únicamente un derecho de uso. No implica venta, cesión ni transferencia alguna de la propiedad del software, de su código fuente ni de los derechos de autor sobre él.",
			],
		},
		{
			heading: "2. Titularidad y derechos de autor",
			paragraphs: [
				"Inventra, incluidos su código fuente y objeto, su estructura, sus interfaces, su documentación, su nombre y sus logotipos, es una obra protegida por la Ley 23 de 1982, la Decisión Andina 351 de 1993 y las demás normas colombianas sobre derecho de autor, que reconocen al software la protección de las obras literarias.",
				"Todos los derechos morales y patrimoniales sobre el software pertenecen exclusivamente a la Autora, quien conserva el derecho de reproducirlo, distribuirlo, licenciarlo, modificarlo y comercializarlo a su libre criterio. Los derechos no concedidos de forma expresa en esta licencia quedan reservados a la Autora.",
			],
		},
		{
			heading: "3. Prohibiciones para el Licenciatario",
			paragraphs: [
				"Queda prohibida su comercialización, reventa, redistribución o sublicenciamiento por parte del licenciatario. Tampoco podrá el Licenciatario, por sí mismo ni por medio de terceros y salvo autorización previa y escrita de la Autora:",
				`a) arrendar, prestar, ceder o transferir el software o esta licencia a cualquier título; b) copiarlo, salvo lo estrictamente necesario para su instalación en los equipos del establecimiento y para las copias de respaldo; c) descompilarlo, desensamblarlo o aplicarle ingeniería inversa, salvo en la medida en que la ley lo permita expresamente; d) modificarlo, traducirlo, adaptarlo o crear obras derivadas a partir de él; e) utilizarlo para prestar servicios a terceros ajenos a su establecimiento; f) eliminar u ocultar los avisos de autoría, entre ellos la leyenda «${CREDIT}».`,
			],
		},
		{
			heading: "4. Instalación local",
			paragraphs: [
				"Inventra se instala y funciona en los equipos y en la red local del Licenciatario. La Autora no aloja, administra ni respalda la información del Licenciatario. La disponibilidad, el mantenimiento y la seguridad de los equipos, del sistema operativo y de la red son responsabilidad del Licenciatario.",
			],
		},
		{
			heading: "5. Actualizaciones y soporte",
			paragraphs: [
				"La Autora podrá publicar actualizaciones o nuevas versiones del software, sin que esté obligada a hacerlo salvo acuerdo escrito en contrario. Las actualizaciones que el Licenciatario instale se rigen por esta licencia o por la versión de ella que las acompañe.",
				"El soporte técnico se presta solo cuando así se acuerde con la Autora. Cualquier acceso a los equipos o a los datos del Licenciatario con ocasión del soporte requiere su autorización previa y se limita a la finalidad del soporte solicitado.",
			],
		},
		{
			heading: "6. Ausencia de garantías",
			paragraphs: [
				"En la máxima medida permitida por la ley, el software se entrega «tal como está», sin garantías de funcionamiento ininterrumpido, de ausencia de errores ni de idoneidad para un propósito particular.",
				"Inventra no es un sistema de facturación electrónica habilitado ante la DIAN y sus comprobantes de venta no reemplazan la factura electrónica. El cumplimiento de las obligaciones tributarias y contables del establecimiento corresponde exclusivamente al Licenciatario.",
			],
		},
		{
			heading: "7. Limitación de responsabilidad",
			paragraphs: [
				"La Autora no será responsable por lucro cesante, pérdida de datos, interrupción del negocio ni por daños indirectos o consecuenciales derivados del uso o de la imposibilidad de uso del software, incluidos los que resulten de fallas de los equipos, cortes de energía, ausencia de copias de respaldo o información registrada de forma incorrecta.",
				"En cualquier caso, la responsabilidad total de la Autora se limita al valor efectivamente pagado por el Licenciatario por la licencia durante los doce (12) meses anteriores al hecho que la origine. Esta limitación no aplica en casos de dolo o culpa grave, conforme al artículo 1522 del Código Civil.",
			],
		},
		{
			heading: "8. Vigencia y terminación",
			paragraphs: [
				"La licencia rige desde la aceptación de este documento y se mantiene mientras se cumplan sus condiciones y las pactadas con la Autora. El incumplimiento de cualquiera de las prohibiciones de esta licencia la termina de pleno derecho, sin perjuicio de las acciones legales que correspondan a la Autora.",
				"Terminada la licencia, el Licenciatario deberá dejar de usar el software y desinstalarlo. Antes de hacerlo podrá conservar las copias de respaldo de su propia información.",
			],
		},
		{
			heading: "9. Ley aplicable y solución de controversias",
			paragraphs: [
				"Esta licencia se rige por las leyes de la República de Colombia. Las partes procurarán resolver cualquier diferencia por arreglo directo dentro de los treinta (30) días calendario siguientes a la comunicación escrita en que una de ellas la plantee. Si no se llega a un acuerdo, la controversia se someterá a los jueces competentes de la ciudad de Medellín.",
			],
		},
		{
			heading: "10. Contacto",
			paragraphs: [
				`Las solicitudes de autorización y las comunicaciones relacionadas con esta licencia se dirigen a un issue en ${PROVIDER.contact}.`,
			],
		},
	],
};
