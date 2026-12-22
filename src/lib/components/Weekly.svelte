<script lang="ts">
	let status = $state<'idle' | 'busy' | 'sent' | 'error'>('idle')
	async function signup(
		event: SubmitEvent & { currentTarget: HTMLFormElement }
	) {
		event.preventDefault()
		if (status === 'busy') return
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
		<div class="mt-5" role="status">
			<p class="text-ink">
				Check your inbox and reply <strong class="text-accent">YES</strong> to confirm.
			</p>
			<button
				class="text-muted hover:text-ink mt-2 cursor-pointer text-sm underline"
				onclick={() => (status = 'idle')}>Use a different email</button
			>
		</div>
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
				disabled={status === 'busy'}
				>{status === 'busy' ? 'Sending…' : 'Subscribe'}</button
			>
		</form>
		{#if status === 'error'}<p role="alert" class="mt-3 text-sm text-red-300">
				Couldn’t send the email. Check your address and try again later.
			</p>{/if}
	{/if}
</section>
