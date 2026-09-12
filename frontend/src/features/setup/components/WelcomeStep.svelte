<script lang="ts">
	import { setupService } from "../services/setup.service";
	import logo from "$lib/assets/logo/logo.png";
</script>

<div class="welcome">
	<img class="logo" src={logo} alt="Inventra" />

	<h1>Bienvenido a Inventra</h1>

	<p>

		Antes de comenzar debemos configurar esta instalación.

		Este proceso solo se realizará una vez.

	</p>

	<button
		on:click={() => setupService.next("NODE_TYPE")}
	>
		Comenzar
	</button>

</div>

<style>

.welcome{

	height:100%;

	display:flex;

	flex-direction:column;

	align-items:center;

	justify-content:center;

	text-align:center;

	gap:24px;

}

.logo{
	width:85px;
	height:85px;
	object-fit:contain;
}

h1{

	font-size:2.3rem;

	margin:0;

}

p{

	max-width:550px;

	line-height:1.6;

	color:#94a3b8;

}

button{

	padding:14px 34px;

	border:none;

	border-radius:12px;

	background:#22c55e;

	color:white;

	font-size:1rem;

	font-weight:600;

	cursor:pointer;

	transition:.2s;

}

button:hover{

	transform:translateY(-2px);

	background:#16a34a;

}

</style>
