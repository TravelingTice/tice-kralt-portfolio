<script lang="ts">
	import { env } from '$env/dynamic/public'

	type Turnstile = {
		render: (element: HTMLElement, options: Record<string, unknown>) => string
		remove: (id: string) => void
		reset: (id: string) => void
	}
	let verified = $state(false)
	let failed = $state(false)
	let reset: (() => void) | undefined

	function challenge(element: HTMLElement) {
		const browser = window as Window & { turnstile?: Turnstile }
		const script = document.createElement('script')
		let id: string | undefined
		function render() {
			if (!browser.turnstile) return
			id = browser.turnstile.render(element, {
				sitekey: env.PUBLIC_TURNSTILE_SITE_KEY,
				action: 'newsletter',
				size: 'flexible',
				theme: 'dark',
				callback: () => {
					verified = true
					failed = false
				},
				'expired-callback': () => {
					verified = false
				},
				'error-callback': () => {
					verified = false
					failed = true
				}
			})
			reset = () => {
				verified = false
				if (id) browser.turnstile?.reset(id)
			}
		}
		if (!env.PUBLIC_TURNSTILE_SITE_KEY) failed = true
		else if (browser.turnstile) render()
		else {
			script.src =
				'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'
			script.onload = render
			script.onerror = () => {
				failed = true
			}
			document.head.append(script)
		}
		return {
			destroy() {
				script.onload = script.onerror = null
				script.remove()
				if (id) browser.turnstile?.remove(id)
			}
		}
	}

	let status = $state<'idle' | 'busy' | 'sent' | 'error'>('idle')
	async function signup(
		event: SubmitEvent & { currentTarget: HTMLFormElement }
	) {
		event.preventDefault()
		if (!verified || status === 'busy') return
		const form = event.currentTarget
		status = 'busy'
		try {
			const response = await fetch('/newsletter', {
				method: 'POST',
				body: new FormData(form)
			})
			status = response.ok ? 'sent' : 'error'
		} catch {
			status = 'error'
		}
		if (status === 'error') reset?.()
	}
</script>

<section id="newsletter" class="border-line mb-16 scroll-mt-24 border-y py-7">
	<div class="flex items-center gap-2.5">
		<svg
			class="text-accent"
			width="21"
			height="21"
			viewBox="0 0 24 24"
			fill="none"
			stroke="currentColor"
			stroke-width="1.6"
			aria-hidden="true"
			><rect x="2" y="5" width="20" height="14" rx="2" /><path
				d="m3 6 9 7 9-7"
			/></svg
		>
		<h2 class="font-display text-2xl font-bold tracking-tight">
			Subscribe to my weekly newsletter
		</h2>
	</div>
	<p class="mt-2 text-base leading-relaxed text-[#c4c4c4]">
		On my favorite day of the week (Saturday) you receive a newsletter email
		from me when I share my ups, downs, learnings and takeaways for the week. A
		great way to start the weekend!
	</p>
	{#if status === 'sent'}
		<p class="text-ink mt-5" role="status">
			Thank you so much for subscribing! Please check your inbox and reply to
			the welcome email, then you are in!
		</p>
	{:else}
		<form
			class="mt-5 flex flex-wrap gap-2"
			onsubmit={signup}
			method="POST"
			action="/newsletter"
		>
			<input hidden name="company" tabindex="-1" autocomplete="off" />
			<input
				class="border-line bg-surface focus:border-accent min-w-0 flex-[1_1_12rem] rounded-lg border px-4 py-3 outline-none"
				type="email"
				placeholder="Your email address"
				aria-label="Your email address"
				name="email"
				required
				maxlength="254"
				autocomplete="email"
			/>
			<button
				class="bg-accent text-paper flex-auto cursor-pointer rounded-lg px-5 py-3 font-semibold transition-colors hover:bg-[#94cdfa] disabled:opacity-70 sm:flex-none"
				disabled={!verified || status === 'busy'}
				>{status === 'busy' ? 'Sending…' : 'Subscribe'}</button
			>
			<div class="w-full" use:challenge></div>
			{#if failed}
				<p role="alert" class="text-sm text-red-300">
					Verification failed. Allow Cloudflare challenges and reload the page.
				</p>
			{/if}
		</form>
		{#if status === 'error'}<p role="alert" class="mt-3 text-sm text-red-300">
				Couldn’t send the email. Check your address and try again later.
			</p>{/if}
	{/if}
</section>
