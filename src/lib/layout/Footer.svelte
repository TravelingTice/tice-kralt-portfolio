<script lang="ts">
	import { onMount } from 'svelte'
	import { afterNavigate } from '$app/navigation'
	import {
		track,
		chooseAnalytics,
		preference,
		startAnalytics,
		pageView
	} from '$lib/analytics'
	import BrandIcon from '$lib/components/BrandIcon.svelte'

	let available = $state(false)
	let asking = $state(false)
	onMount(() => {
		available = location.origin === 'https://ticekralt.com'
		if (!available) return
		const choice = preference()
		asking = !choice
		if (choice === 'yes') startAnalytics()
	})
	afterNavigate(({ from, to }) => {
		if (from && from.url.pathname !== to?.url.pathname) pageView()
	})
	function decide(allow: boolean) {
		asking = false
		chooseAnalytics(allow)
	}

	const links = [
		{ name: 'x', label: 'X', href: 'https://x.com/travelingtice' },
		{
			name: 'github',
			label: 'GitHub',
			href: 'https://github.com/travelingtice'
		},
		{
			name: 'linkedin',
			label: 'LinkedIn',
			href: 'https://www.linkedin.com/in/matthijs-kralt/'
		},
		{
			name: 'instagram',
			label: 'Instagram',
			href: 'https://www.instagram.com/travelingtice/'
		}
	] as const
</script>

<footer class="mt-auto">
	<figure class="group relative mx-auto block w-full max-w-2xl px-5">
		<img
			src="/header_image_smaller.webp"
			srcset="/header_image_smaller.webp 800w, /header_image.webp 1600w"
			sizes="(min-width: 672px) 672px, 100vw"
			alt="Tice at the Canton Fair in Guangzhou, China"
			class="aspect-[5/2] w-full rounded-2xl object-cover object-[center_40%] opacity-45 grayscale transition duration-700 [mask-image:linear-gradient(to_bottom,transparent,black_25%,black_75%,transparent)] group-hover:opacity-70 group-hover:grayscale-0 sm:aspect-[4/1]"
			loading="lazy"
		/>
		<div
			class="from-paper/60 pointer-events-none absolute inset-x-5 inset-y-0 rounded-2xl bg-gradient-to-t to-transparent"
		></div>
		<figcaption
			class="absolute bottom-3 left-9 text-xs text-[#c4c4c4] drop-shadow"
		>
			Canton Fair, Guangzhou
		</figcaption>
	</figure>
	<div class="border-line/60 mt-8 border-t">
		<div
			class="text-faint mx-auto flex w-full max-w-2xl items-center justify-between px-5 py-8 text-sm"
		>
			<p>
				&copy; {new Date().getFullYear()} Tice Kralt &middot;
				<a
					href="/sitemap.xml"
					data-sveltekit-reload
					class="hover:text-ink transition-colors">Sitemap</a
				>
				{#if available}
					&middot; <button
						class="hover:text-ink"
						onclick={() => (asking = true)}>Cookies</button
					>
				{/if}
			</p>
			<div class="flex gap-4">
				{#each links as link (link.name)}
					<a
						href={link.href}
						onclick={() => track('social_click', link.label)}
						target="_blank"
						rel="noopener noreferrer"
						class="hover:text-ink transition-colors"
						aria-label={link.label}><BrandIcon name={link.name} /></a
					>
				{/each}
			</div>
		</div>
	</div>
</footer>

{#if asking}
	<aside
		aria-label="Analytics cookies"
		class="border-line bg-surface text-ink fixed inset-x-4 bottom-4 z-50 mx-auto flex max-w-xl flex-wrap items-center gap-3 rounded-xl border p-4 text-sm shadow-xl"
	>
		<p class="min-w-52 flex-1">
			Allow Google Analytics cookies to measure visits and see which projects
			people explore?
		</p>
		{#each ['Decline', 'Allow'] as choice (choice)}
			<button
				class="border-muted hover:bg-ink hover:text-paper rounded-full border px-4 py-2"
				onclick={() => decide(choice === 'Allow')}>{choice}</button
			>
		{/each}
	</aside>
{/if}
