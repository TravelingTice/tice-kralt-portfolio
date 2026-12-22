<script lang="ts">
	import { page } from '$app/state'
	import Plexus from '$lib/components/Plexus.svelte'
	import Footer from '$lib/layout/Footer.svelte'
	import Header from '$lib/layout/Header.svelte'
	import '../app.css'

	let { children } = $props()
	const admin = $derived(page.route.id === '/admin')
</script>

<svelte:head>
	{#if admin}
		<link rel="manifest" href="/admin/manifest.webmanifest?v=2" />
		<link
			rel="apple-touch-icon"
			sizes="180x180"
			href="/admin/icon-180.png?v=2"
		/>
	{:else}
		<link rel="manifest" href="/manifest.json" />
		<link rel="apple-touch-icon" sizes="57x57" href="/apple-icon-57x57.png" />
		<link rel="apple-touch-icon" sizes="60x60" href="/apple-icon-60x60.png" />
		<link rel="apple-touch-icon" sizes="72x72" href="/apple-icon-72x72.png" />
		<link rel="apple-touch-icon" sizes="76x76" href="/apple-icon-76x76.png" />
		<link
			rel="apple-touch-icon"
			sizes="114x114"
			href="/apple-icon-114x114.png"
		/>
		<link
			rel="apple-touch-icon"
			sizes="120x120"
			href="/apple-icon-120x120.png"
		/>
		<link
			rel="apple-touch-icon"
			sizes="144x144"
			href="/apple-icon-144x144.png"
		/>
		<link
			rel="apple-touch-icon"
			sizes="152x152"
			href="/apple-icon-152x152.png"
		/>
		<link
			rel="apple-touch-icon"
			sizes="180x180"
			href="/apple-icon-180x180.png"
		/>
	{/if}
</svelte:head>

{#if admin}
	{@render children()}
{:else}
	<Plexus />

	<Header />

	<main class="relative flex flex-grow flex-col">
		{@render children()}
	</main>

	<Footer />
{/if}
