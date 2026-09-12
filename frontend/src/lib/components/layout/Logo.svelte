<script lang="ts">
	import logo from '$lib/assets/logo/logo.png';
</script>

<div class="logo">
	<div class="logo-icon">
		<img src={logo} alt="Inventra" draggable="false" />
	</div>

	<div class="text">
		<h2>Inventra</h2>
		<span>Inventory Management</span>
	</div>
</div>

<style>
	.logo {
		display: flex;
		align-items: center;
		gap: 14px;
		user-select: none;
	}

	.logo-icon {
		width: 56px;
		height: 56px;
		display: flex;
		align-items: center;
		justify-content: center;
		flex-shrink: 0;
	}

	.logo-icon img {
		width: 100%;
		height: 100%;
		object-fit: contain;
		pointer-events: none;
	}

	.text {
		display: flex;
		flex-direction: column;
		justify-content: center;
	}

	h2 {
		margin: 0;
		font-size: 1.35rem;
		font-weight: 700;
		line-height: 1.1;
		color: var(--text-primary, #ffffff);
	}

	span {
		margin-top: 2px;
		font-size: 0.82rem;
		color: var(--text-secondary, #94a3b8);
	}
</style>