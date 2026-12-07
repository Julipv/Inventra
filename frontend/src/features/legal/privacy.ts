import { LEGAL_VERSION, PROVIDER, PROVIDER_SECTION, type LegalDocument } from "./legal";

export const privacy: LegalDocument = {
	id: "privacidad",
	label: "Privacidad",
	title: "Política de privacidad y tratamiento de datos personales",
	sections: [
		PROVIDER_SECTION,
		{
			heading: "1. Marco legal",
			paragraphs: [
				"Esta política se expide conforme a la Ley Estatutaria 1581 de 2012, el Decreto 1377 de 2013, compilado en el Decreto Único Reglamentario 1074 de 2015, y las demás normas colombianas sobre protección de datos personales.",
			],
		},
		{
			heading: "2. Responsable del tratamiento",
			paragraphs: [
				"Inventra se instala y funciona localmente en los equipos de cada establecimiento de comercio. Por eso, cada establecimiento que usa el software es el Responsable del Tratamiento de los datos personales que registra en él: decide qué datos recolecta, para qué los usa y cómo los protege.",
				"El establecimiento debe dar a conocer a los titulares su propia política de tratamiento, con su razón social, NIT, domicilio y canales de atención. Este documento describe el funcionamiento del software y sirve de base para esa política.",
			],
		},
		{
			heading: "3. Papel de la Proveedora",
			paragraphs: [
				"La Proveedora no recolecta, almacena ni consulta los datos personales que los establecimientos registran en Inventra, pues el software no le envía esa información.",
				"Solo cuando un establecimiento autoriza expresamente un soporte técnico que implique acceder a sus equipos o a una copia de su base de datos, la Proveedora actúa como Encargada del Tratamiento: trata los datos únicamente para atender ese soporte, siguiendo las instrucciones del establecimiento, con reserva y confidencialidad, y elimina las copias que haya recibido al terminarlo.",
			],
		},
		{
			heading: "4. Datos que almacena el software",
			paragraphs: [
				"a) Usuarios del sistema: nombre, correo electrónico, rol, contraseña guardada de forma irreversible (hash) y registros de actividad, sesiones y auditoría.",
				"b) Clientes del establecimiento: nombre, número de identificación, teléfono y correo electrónico, según lo que el establecimiento decida registrar.",
				"c) Ventas y devoluciones: productos, cantidades, valores, impuestos, medio de pago, fecha, usuario que las registró y cliente asociado, cuando lo hay.",
				"d) Proveedores del establecimiento: nombre, identificación tributaria, teléfono y correo electrónico.",
				"El software no requiere datos sensibles ni datos de niñas, niños y adolescentes. El establecimiento no debe registrarlos en ningún campo.",
			],
		},
		{
			heading: "5. Finalidades",
			paragraphs: [
				"Los datos se tratan para registrar ventas y emitir comprobantes; gestionar inventario, caja y devoluciones; identificar a los clientes en sus compras, cambios y garantías; administrar los accesos de los usuarios y la trazabilidad de sus operaciones; y cumplir las obligaciones contables y tributarias del establecimiento.",
			],
		},
		{
			heading: "6. Autorización del titular",
			paragraphs: [
				"Antes de registrar los datos de una persona, el establecimiento debe obtener su autorización previa, expresa e informada, salvo en los casos en que la ley no la exige, y conservar prueba de ella. Al solicitarla debe informar al titular las finalidades del tratamiento y sus derechos.",
			],
		},
		{
			heading: "7. Derechos de los titulares",
			paragraphs: [
				"Conforme al artículo 8 de la Ley 1581 de 2012, el titular tiene derecho a: a) conocer, actualizar y rectificar sus datos personales; b) solicitar prueba de la autorización otorgada; c) ser informado sobre el uso que se ha dado a sus datos; d) presentar quejas ante la Superintendencia de Industria y Comercio; e) revocar la autorización y solicitar la supresión de sus datos cuando no exista un deber legal o contractual de conservarlos; f) acceder gratuitamente a sus datos personales.",
			],
		},
		{
			heading: "8. Consultas y reclamos",
			paragraphs: [
				"Los titulares ejercen sus derechos ante el establecimiento con el que se relacionaron, por los canales que este informe. Inventra permite al establecimiento consultar, actualizar y rectificar los datos de sus clientes para atender estas solicitudes.",
				"Las consultas se responden en un término máximo de diez (10) días hábiles contados desde su recibo. Si no es posible atenderlas en ese término, se informará al titular el motivo y la nueva fecha de respuesta, que no podrá superar cinco (5) días hábiles adicionales.",
				"Los reclamos para corregir, actualizar o suprimir datos, o por presunto incumplimiento de la ley, se atienden en un término máximo de quince (15) días hábiles contados desde el día siguiente a su recibo, prorrogable hasta por ocho (8) días hábiles más, informando al titular el motivo. Si el reclamo está incompleto, se pedirá al titular completarlo dentro de los cinco (5) días siguientes; si pasan dos (2) meses sin que lo haga, se entenderá que desistió.",
				"La supresión no procede respecto de la información que el establecimiento deba conservar para cumplir obligaciones legales, como los registros de ventas exigidos por las normas contables y tributarias.",
			],
		},
		{
			heading: "9. Medidas de seguridad del software",
			paragraphs: [
				"Inventra guarda las contraseñas mediante una función de hash, controla el acceso por roles, limita los intentos de inicio de sesión, revoca las sesiones al cerrar sesión o cambiar la contraseña y registra en auditoría las operaciones relevantes. La información permanece en la base de datos local del establecimiento y las copias de respaldo quedan bajo su control.",
				"La seguridad física de los equipos, del sistema operativo, de la red y de las copias de respaldo corresponde al establecimiento.",
			],
		},
		{
			heading: "10. Circulación de los datos",
			paragraphs: [
				"Inventra no transfiere ni transmite los datos personales a la Proveedora ni a terceros. Cuando el establecimiento conecta varias cajas, la información circula solo entre sus propios equipos.",
			],
		},
		{
			heading: "11. Contacto",
			paragraphs: [
				`Para asuntos relacionados con el software o con el papel de la Proveedora como Encargada del Tratamiento: un issue en ${PROVIDER.contact}. Para ejercer derechos sobre los datos que un establecimiento tiene registrados, el titular debe dirigirse a ese establecimiento.`,
			],
		},
		{
			heading: "12. Vigencia",
			paragraphs: [
				`Esta política rige a partir del ${LEGAL_VERSION}, fecha de su versión vigente. Los datos se conservan mientras sean necesarios para las finalidades descritas y para el cumplimiento de las obligaciones legales del establecimiento.`,
			],
		},
	],
};
