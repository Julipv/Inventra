<script lang="ts">
	import { Monitor, Server } from '@lucide/svelte';
	import { setupStore } from "../stores/setup.store";
	import { setupService } from "../services/setup.service";

	function selectMaster() {
		setupStore.update((state) => ({
			...state,
			data: {
				...state.data,
				nodeRole: "MASTER"
			}
		}));

		setupService.next("MASTER");
	}

	function selectSecondary() {
		setupStore.update((state) => ({
			...state,
			data: {
				...state.data,
				nodeRole: "SECONDARY"
			}
		}));

		setupService.next("SECONDARY");
	}
</script>

<div class="container">

	<h1>¿Cómo deseas instalar Inventra?</h1>

	<p>
		Selecciona el tipo de instalación para esta computadora.
	</p>

	<div class="cards">

		<div class="card">

			<h2><Server size={20} /> Master</h2>

			<p>
				Esta computadora será el servidor principal del negocio.
			</p>

			<ul>
				<li>Base de datos principal</li>
				<li>Usuarios</li>
				<li>Productos</li>
				<li>Inventario</li>
				<li>Sincronización</li>
			</ul>

			<button onclick={selectMaster}>
				Seleccionar
			</button>

		</div>

		<div class="card">

			<h2><Monitor size={20} /> Caja secundaria</h2>

			<p>
				Se conectará a una Master existente.
			</p>

			<ul>
				<li>Ventas</li>
				<li>Compras</li>
				<li>Modo Offline</li>
				<li>Sincronización automática</li>
			</ul>

			<button onclick={selectSecondary}>
				Seleccionar
			</button>

		</div>

	</div>

</div>

<style>

.container{

	display:flex;

	flex-direction:column;

	gap:18px;

}

.cards{

	display:grid;

	grid-template-columns:1fr 1fr;

	gap:24px;

	margin-top:20px;

}

.card{

	padding:24px;

	border-radius:18px;

	border:1px solid rgba(255,255,255,.08);

	background:rgba(255,255,255,.02);

	display:flex;

	flex-direction:column;

	gap:18px;

	transition:.2s;

}

.card:hover{

	transform:translateY(-4px);

	border-color:#22c55e;

}

button{

	margin-top:auto;

	padding:12px;

	border:none;

	border-radius:10px;

	background:#22c55e;

	color:white;

	font-weight:600;

	cursor:pointer;

}

ul{

	padding-left:18px;

	margin:0;

	display:flex;

	flex-direction:column;

	gap:8px;

}

h1,h2,p{

	margin:0;

}

h2{
	display:flex;
	align-items:center;
	gap:8px;
}

</style>
