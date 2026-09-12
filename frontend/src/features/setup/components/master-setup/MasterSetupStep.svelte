<script lang="ts">
	import { PageHeader } from "$lib/components/layout/page-header";
	import { Form, FormField } from "$lib/components/forms/form";
	import { Input } from "$lib/components/ui/input";
	import { Button } from "$lib/components/ui/button";

	let companyName = "";
	let nit = "";
	let email = "";
	let serverName = "";
	let port = "8080";

	function nextStep() {
		// TODO:
		// Guardar en setupStore
		// Ir al siguiente paso
	}
</script>

<div class="container">

	<PageHeader
		title="Configuración del servidor principal"
		description="Esta computadora administrará el inventario y almacenará toda la información del negocio."
	/>

	<Form>

		<FormField>

			<Input
				label="Nombre de la empresa"
				required
				bind:value={companyName}
				placeholder="Comercial ABC"
			/>

		</FormField>

		<FormField>

			<Input
				label="NIT"
				bind:value={nit}
				placeholder="900123456"
			/>

		</FormField>

		<FormField>

			<Input
				label="Correo"
				type="email"
				bind:value={email}
				placeholder="contacto@empresa.com"
			/>

		</FormField>

		<FormField>

			<Input
				label="Nombre del servidor"
				required
				bind:value={serverName}
				placeholder="INVENTRA-MASTER"
			/>

		</FormField>

		<FormField>

			<Input
				label="Puerto"
				type="number"
				bind:value={port}
			/>

		</FormField>

		<div class="actions">

			<Button variant="secondary">

				Atrás

			</Button>

			<Button onclick={nextStep}>

				Continuar

			</Button>

		</div>

	</Form>

</div>

<style>

.container{

	max-width:720px;

	margin:0 auto;

	padding:2rem;

}

.actions{

	display:flex;

	justify-content:flex-end;

	gap:1rem;

	margin-top:1rem;

}

</style>