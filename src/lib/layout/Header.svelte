<script lang="ts">
	import Wordmark from './Wordmark.svelte'
	import { afterNavigate } from '$app/navigation'
	import { onMount } from 'svelte'
	import { MailIcon, MenuIcon, MicIcon, XIcon } from 'svelte-feather-icons'

	const links = [
		{ label: 'Startups', href: '/#startups' },
		{ label: 'Podcast', href: '/#podcast', icon: MicIcon },
		{ label: 'Newsletter', href: '/#newsletter', icon: MailIcon },
		{ label: 'Contact', href: '/contact' }
	]

	let open = $state(false)
	let nav: HTMLElement
	let toggle: HTMLButtonElement

	function close() {
		open = false
	}

	function closeOutside(event: Event) {
		if (open && !event.composedPath().includes(nav)) close()
	}

	function handleKey(event: KeyboardEvent) {
		if (open && event.key === 'Escape') {
			close()
			toggle.focus()
		}
	}

	afterNavigate(close)
	onMount(() => {
		const desktop = matchMedia('(min-width: 28rem)')
		desktop.addEventListener('change', close)
		return () => desktop.removeEventListener('change', close)
	})
</script>

<svelte:window
	onpointerdown={closeOutside}
	onfocusin={closeOutside}
	onkeydown={handleKey}
/>

<header
	class="border-line/60 bg-paper/75 sticky top-0 z-30 border-b backdrop-blur-md"
>
	<div
		class="mx-auto flex h-14 w-full max-w-2xl items-center justify-between px-5"
	>
		<a href="/" class="flex"><Wordmark /></a>
		<nav bind:this={nav} aria-label="Main">
			<button
				bind:this={toggle}
				type="button"
				class="text-ink -mr-2.5 grid size-11 cursor-pointer place-items-center min-[28rem]:hidden"
				aria-controls="main-links"
				aria-expanded={open}
				aria-label={open ? 'Close menu' : 'Open menu'}
				onclick={() => (open = !open)}
			>
				{#if open}<XIcon size="22" />{:else}<MenuIcon size="22" />{/if}
			</button>
			<ul
				id="main-links"
				class="text-muted border-line bg-paper absolute inset-x-0 top-full border-y px-5 py-2 shadow-xl min-[28rem]:static min-[28rem]:flex min-[28rem]:items-center min-[28rem]:gap-4 min-[28rem]:border-0 min-[28rem]:bg-transparent min-[28rem]:p-0 min-[28rem]:text-[13px] min-[28rem]:shadow-none sm:gap-6 sm:text-sm"
				class:hidden={!open}
			>
				{#each links as link (link.href)}
					<li>
						<a
							href={link.href}
							onclick={close}
							class="hover:text-ink flex items-center justify-between gap-1.5 py-3 transition-colors min-[28rem]:py-0"
						>
							{#if link.icon}<span class="max-[28rem]:order-last"
									><link.icon size="14" /></span
								>{/if}
							{link.label}
						</a>
					</li>
				{/each}
			</ul>
		</nav>
	</div>
</header>
