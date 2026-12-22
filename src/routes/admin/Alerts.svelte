<script lang="ts">
	import { onMount } from 'svelte'
	import { BellIcon } from 'svelte-feather-icons'
	let { publicKey }: { publicKey: string } = $props()
	let open = $state(false)
	let busy = $state(true)
	let hint = $state('')
	let notice = $state('')
	let subscription = $state<PushSubscription | null>(null)
	let registration: ServiceWorkerRegistration
	let panel: HTMLDivElement
	let toggle: HTMLButtonElement

	async function update(
		action: 'save' | 'remove' | 'test',
		sub: PushSubscription
	) {
		const response = await fetch('/admin/alerts', {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ action, subscription: sub })
		})
		if (!response.ok) throw Error('Could not update alerts')
	}
	async function initialize() {
		const ios =
			/iPad|iPhone|iPod/.test(navigator.userAgent) ||
			(navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
		if (
			ios &&
			!matchMedia('(display-mode: standalone)').matches &&
			!(navigator as Navigator & { standalone?: boolean }).standalone
		) {
			hint =
				'In Safari, tap Share → Add to Home Screen. Open Tice Admin from that icon to enable alerts.'
			return
		}
		if (
			!(
				'serviceWorker' in navigator &&
				'PushManager' in window &&
				'Notification' in window
			)
		) {
			hint =
				'This browser doesn’t support push notifications. Try a current browser on your phone.'
			return
		}
		if (Notification.permission === 'denied') {
			hint =
				'Notifications are blocked. Allow them for Tice Admin in Settings, then reopen the app.'
			return
		}
		try {
			registration = await Promise.race([
				navigator.serviceWorker.ready,
				new Promise<never>((_, reject) =>
					setTimeout(() => reject(Error('Worker unavailable')), 12000)
				)
			])
			const existing = await registration.pushManager.getSubscription()
			if (existing) {
				await update('save', existing)
				subscription = existing
			}
		} catch {
			hint = 'Couldn’t check alerts. Refresh to try again.'
		} finally {
			busy = false
		}
	}
	onMount(() => {
		void initialize()
	})

	async function change(action: 'enable' | 'disable' | 'test') {
		if (busy) return
		busy = true
		notice = ''
		try {
			if (action === 'enable') {
				const permission = await Notification.requestPermission()
				if (permission !== 'granted') {
					notice =
						'Allow notifications in your browser or phone settings to enable alerts.'
					return
				}
				const sub = await registration.pushManager.subscribe({
					userVisibleOnly: true,
					applicationServerKey: publicKey
				})
				await update('save', sub)
				subscription = sub
				notice = 'Signup alerts are on.'
			} else if (subscription && action === 'disable') {
				await subscription.unsubscribe()
				const old = subscription
				subscription = null
				await update('remove', old)
				notice = 'Signup alerts are off.'
			} else if (subscription) {
				await update('test', subscription)
				notice = 'Test sent. Check your notifications.'
			}
		} catch {
			notice = 'Couldn’t update alerts. Check your connection and refresh.'
		} finally {
			busy = false
		}
	}
</script>

<svelte:window
	onpointerdown={(e) => {
		if (open && !e.composedPath().includes(panel)) open = false
	}}
	onkeydown={(e) => {
		if (open && e.key === 'Escape') {
			open = false
			toggle.focus()
		}
	}}
/>
<div bind:this={panel}>
	<button
		type="button"
		bind:this={toggle}
		aria-label="Signup notifications"
		aria-expanded={open}
		aria-controls="alerts"
		class="text-muted hover:text-ink relative grid size-11 cursor-pointer place-items-center"
		onclick={() => (open = !open)}
	>
		<BellIcon size="18" />
		{#if subscription}<span
				class="bg-accent ring-paper absolute top-2.5 right-2.5 size-2 rounded-full ring-2"
			></span>{/if}
	</button>
	{#if open}
		<section
			id="alerts"
			class="border-line bg-surface absolute top-full right-0 z-10 w-full max-w-sm rounded-2xl border p-5 shadow-xl shadow-black/50"
		>
			<h2 class="text-lg">Signup notifications</h2>
			<p class="text-muted mt-2 text-sm leading-relaxed">
				{hint ||
					'Get an alert on this device when a new address signs up, before confirmation. Email addresses stay private.'}
			</p>
			{#if !hint}
				<div class="mt-4 flex flex-wrap gap-2">
					{#if subscription}
						<button
							disabled={busy}
							class="bg-accent text-paper"
							onclick={() => change('test')}>Send test</button
						>
						<button
							disabled={busy}
							class="border-line border"
							onclick={() => change('disable')}>Turn off</button
						>
					{:else}
						<button
							disabled={busy}
							class="bg-accent text-paper"
							onclick={() => change('enable')}
							>{busy ? 'Checking…' : 'Enable alerts'}</button
						>
					{/if}
				</div>
			{/if}
			{#if notice}<p class="text-muted mt-3 text-sm" role="status">
					{notice}
				</p>{/if}
		</section>
	{/if}
</div>

<style>
	section button {
		min-height: 44px;
		padding: 8px 16px;
		cursor: pointer;
		font-size: 14px;
		font-weight: 600;
		border-radius: 10px;
	}
	section button:disabled {
		opacity: 0.6;
	}
</style>
