<script lang="ts">
	import Alerts from './Alerts.svelte'
	import Traffic from './Traffic.svelte'
	import { onMount } from 'svelte'
	import { invalidateAll } from '$app/navigation'
	import {
		LogOutIcon,
		RefreshCwIcon,
		SearchIcon,
		LockIcon,
		ArrowRightIcon,
		MailIcon,
		UsersIcon
	} from 'svelte-feather-icons'
	let { data, form } = $props()
	let query = $state('')
	let phase = $state('all')
	let view = $state('Newsletter')
	let refreshing = $state(false)
	let days = $state(7)
	let page = $state(1)
	const dashboard = $derived(data.dashboard)
	const readers = $derived(
		[...(dashboard?.readers ?? [])].sort(
			(a, b) =>
				(b.confirmed ?? b.requested ?? 0) - (a.confirmed ?? a.requested ?? 0)
		)
	)
	const active = $derived(readers.filter((r) => r.phase === 'active'))
	const visible = $derived(
		readers.filter(
			(r) =>
				(phase === 'all' || r.phase === phase) &&
				r.email.toLowerCase().includes(query.trim().toLowerCase())
		)
	)
	const format = (ms: number, options: Intl.DateTimeFormatOptions) =>
		new Intl.DateTimeFormat('en-GB', {
			...options,
			timeZone: 'Asia/Jakarta'
		}).format(ms)
	const day = (ms: number) => format(ms, { day: 'numeric', month: 'short' })
	const chart = $derived.by(() => {
		const today = dashboard?.asOf ?? 0
		const bins = Array.from({ length: days }, (_, i) => {
			const time = today - (days - i - 1) * 86400000
			return { label: day(time), count: 0 }
		})
		const localDay = (ms: number) => Math.floor((ms + 7 * 3600000) / 86400000)
		for (const r of active) {
			if (!r.confirmed) continue
			const bin =
				bins[days - 1 - localDay(today) + localDay(r.confirmed * 1000)]
			if (bin) bin.count++
		}
		return bins
	})
	const peak = $derived(Math.max(1, ...chart.map((b) => b.count)))
	const newReaders = $derived(chart.reduce((total, b) => total + b.count, 0))
	async function refresh() {
		if (refreshing) return
		refreshing = true
		try {
			await invalidateAll()
		} finally {
			refreshing = false
		}
	}
	onMount(() => {
		if (
			'serviceWorker' in navigator &&
			(location.protocol === 'https:' || window.isSecureContext)
		)
			navigator.serviceWorker
				.register('/admin-sw.js', { scope: '/admin' })
				.catch(() => {})
		function resume() {
			if (document.visibilityState === 'visible' && data.loggedIn)
				void refresh()
		}
		document.addEventListener('visibilitychange', resume)
		function onPush(event: MessageEvent) {
			if (event.data === 'signup') {
				view = 'Newsletter'
				query = ''
				phase = 'all'
				page = 1
				void refresh()
				window.scrollTo(0, 0)
			}
		}
		navigator.serviceWorker?.addEventListener('message', onPush)
		return () => {
			document.removeEventListener('visibilitychange', resume)
			navigator.serviceWorker?.removeEventListener('message', onPush)
		}
	})
</script>

<svelte:head>
	<title>Tice Kralt Admin</title>
	<meta name="robots" content="noindex,nofollow" />
	<meta name="apple-mobile-web-app-capable" content="yes" />
	<meta name="apple-mobile-web-app-title" content="Tice Admin" />
</svelte:head>

{#if !data.loggedIn}
	<main
		class="grid min-h-dvh place-items-center px-6 py-10"
		style="background:radial-gradient(ellipse at 50% 12%,#112130,transparent 58%)"
	>
		<form method="POST" action="?/login" class="w-full max-w-sm">
			<div class="font-display text-5xl font-bold tracking-tighter">
				Tice<span class="text-accent">.</span>
			</div>
			<h1 class="mt-8 text-2xl">Sign in to Tice Kralt Admin</h1>
			<label class="text-muted mt-8 block text-sm" for="password"
				>Password</label
			>
			<div
				class="border-line bg-surface focus-within:border-accent mt-2 flex items-center gap-3 rounded-xl border px-4"
			>
				<LockIcon size="17" class="text-muted" />
				<input
					class="min-w-0 flex-1 py-3.5 outline-none"
					type="password"
					id="password"
					name="password"
					autocomplete="current-password"
					required
				/>
			</div>
			{#if form?.message || !data.configured}<p
					class="mt-3 text-sm text-red-300"
					role="alert"
				>
					{form?.message ?? 'Admin access is not configured.'}
				</p>{/if}
			<button
				class="bg-accent text-paper mt-4 flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl py-3.5 font-semibold hover:bg-sky-300"
				>Sign in <ArrowRightIcon size="18" /></button
			>
		</form>
	</main>
{:else}
	<main class="mx-auto w-full max-w-3xl px-5 pb-16 sm:px-8">
		<header
			class="border-line relative flex items-center justify-between border-b py-4"
		>
			<div class="flex items-center gap-3">
				<span class="font-display text-2xl font-bold tracking-tighter"
					>Tice<span class="text-accent">.</span></span
				><span
					class="text-muted border-line border-l pl-3 font-mono text-xs tracking-widest"
					>ADMIN</span
				>
			</div>
			<div class="flex gap-1">
				{#if data.pushKey}<Alerts publicKey={data.pushKey} />{/if}
				<button
					class="tool"
					aria-label="Refresh data"
					disabled={refreshing}
					onclick={refresh}
					><span class:animate-spin={refreshing}
						><RefreshCwIcon size="17" /></span
					></button
				>
				<form action="?/logout" method="POST">
					<button class="tool" aria-label="Sign out"
						><LogOutIcon size="17" /></button
					>
				</form>
			</div>
		</header>
		<nav aria-label="Dashboard" class="border-line flex gap-6 border-b">
			{#each ['Newsletter', 'Website'] as name (name)}
				<button
					class="text-muted hover:text-ink aria-pressed:border-accent aria-pressed:text-accent cursor-pointer border-b-2 border-transparent py-4 text-sm font-medium"
					aria-pressed={view === name}
					onclick={() => (view = name)}>{name}</button
				>
			{/each}
		</nav>
		{#if view === 'Website'}
			{#if data.website}
				<Traffic report={data.website} />
			{:else}
				<p class="mt-10" role="alert">
					Google Analytics data is unavailable. <button
						class="text-accent underline"
						onclick={refresh}>Try again</button
					>
				</p>
			{/if}
		{:else if dashboard}
			{@const mail = dashboard.welcome}
			<section class="pt-8">
				<div class="flex flex-wrap items-baseline justify-between gap-2">
					<h1 class="font-display text-3xl font-bold tracking-tight">
						Newsletter
					</h1>
					<span class="text-muted font-mono text-xs" role="status"
						>{refreshing
							? 'Updating…'
							: 'Updated ' +
								format(dashboard.asOf, { hour: '2-digit', minute: '2-digit' }) +
								' WIB'}</span
					>
				</div>
				<div
					class="border-line mt-5 rounded-2xl border bg-linear-to-br from-[#101d28] to-[#101010] p-5 sm:p-7"
				>
					<div class="flex flex-wrap items-center justify-between gap-2">
						<h2 class="text-muted text-sm">Active subscribers</h2>
						<div class="flex rounded-lg bg-black/40 p-1">
							{#each [7, 30, 90] as n (n)}
								<button
									aria-pressed={days === n}
									class="range"
									onclick={() => (days = n)}>{n}d</button
								>
							{/each}
						</div>
					</div>
					<div class="flex flex-wrap items-baseline gap-3">
						<strong class="font-display text-6xl tracking-tight"
							>{active.length}</strong
						>
						<span class="text-accent text-sm"
							>{newReaders} joined in {days} days</span
						>
					</div>
					<div
						class="mt-5 flex h-24 items-end gap-[2px]"
						aria-label="Active subscribers by confirmation date"
					>
						{#each chart as bin (bin.label)}
							<div
								class="flex h-full flex-1 flex-col items-center justify-end gap-1"
								title={bin.label + ' · ' + bin.count}
							>
								{#if bin.count && days === 7}<span
										class="text-accent font-mono text-xs">{bin.count}</span
									>{/if}
								<span
									style:height={Math.max(3, (bin.count / peak) * 72) + '%'}
									class="w-full max-w-10 rounded-t bg-[#2b3945]"
									class:filled={bin.count > 0}
								></span>
							</div>
						{/each}
					</div>
					<div
						class="text-muted mt-2 flex justify-between font-mono text-[11px]"
					>
						{#if days === 7}
							{#each chart as bin (bin.label)}<span class="flex-1 text-center"
									>{bin.label.split(' ')[0]}</span
								>{/each}
						{:else}<span>{chart[0].label}</span><span
								>{chart.at(-1)?.label}</span
							>{/if}
					</div>
					<p class="text-muted mt-4 text-xs">
						Confirmations · {chart[0].label} – {chart.at(-1)?.label}
					</p>
				</div>
			</section>
			<section class="mt-9">
				<div class="flex items-center gap-2">
					<UsersIcon size="18" class="text-accent" />
					<h2 class="text-xl">Subscribers</h2>
				</div>
				<div class="mt-4 flex gap-2">
					<label
						class="border-line bg-surface focus-within:border-accent flex min-w-0 flex-1 items-center gap-2 rounded-xl border px-3"
					>
						<SearchIcon size="16" class="text-muted" />
						<input
							type="search"
							aria-label="Search subscribers"
							class="min-w-0 flex-1 py-3 outline-none"
							placeholder="Search email"
							bind:value={query}
							oninput={() => (page = 1)}
						/>
					</label>
					<select
						aria-label="Filter by status"
						class="border-line bg-surface max-w-[42%] rounded-xl border px-2 text-sm"
						bind:value={phase}
						onchange={() => (page = 1)}
					>
						<option value="all">All ({readers.length})</option>
						{#each ['active', 'pending', 'unsubscribed', 'suppressed'] as state (state)}
							<option value={state}
								>{state[0].toUpperCase() + state.slice(1)} ({readers.filter(
									(r) => r.phase === state
								).length})</option
							>
						{/each}
					</select>
				</div>
				<ul class="divide-line divide-y">
					{#each visible.slice((page - 1) * 20, page * 20) as reader (reader.email)}
						{@const time =
							reader.stopped ?? reader.confirmed ?? reader.requested}
						<li class="flex items-center justify-between gap-2 py-4">
							<div class="min-w-0">
								<p
									class="text-sm font-medium [overflow-wrap:anywhere] sm:text-base"
								>
									{reader.email}
								</p>
								<p class="text-muted mt-1 text-xs">
									{reader.stopped
										? 'Stopped'
										: reader.confirmed
											? 'Joined'
											: 'Requested'}
									{time
										? format(time * 1000, {
												day: 'numeric',
												month: 'short',
												year: 'numeric',
												hour: '2-digit',
												minute: '2-digit'
											})
										: '—'}
								</p>
							</div>
							<span class="badge" class:active={reader.phase === 'active'}
								>{reader.phase}</span
							>
						</li>
					{:else}<li class="text-muted py-8 text-center text-sm">
							No matching subscribers
						</li>{/each}
				</ul>
				{#if visible.length > 20 || page > 1}<div
						class="flex justify-between py-2 text-sm"
					>
						<button disabled={page === 1} onclick={() => page--}
							>Previous</button
						><span>{page} / {Math.ceil(visible.length / 20)}</span><button
							disabled={page * 20 >= visible.length}
							onclick={() => page++}>Next</button
						>
					</div>{/if}
			</section>
			<section class="border-line mt-5 border-t pt-7">
				<div class="flex items-center gap-2">
					<MailIcon size="18" class="text-accent" />
					<h2 class="text-xl">Welcome emails</h2>
				</div>
				<dl
					class="border-line bg-line mt-4 grid grid-cols-2 gap-px overflow-hidden rounded-xl border sm:grid-cols-3"
				>
					{#each [['Sent', mail.Send], ['Delivered', mail.Delivery], ['Bounced', mail.Bounce], ['Open rate', mail.OpenRate], ['Click rate', mail.ClickRate], ['Complaints', mail.Complaint]] as metric (metric[0])}
						<div class="bg-surface p-4">
							<dt class="text-muted text-xs">{metric[0]}</dt>
							<dd class="font-display mt-1 text-xl font-bold tabular-nums">
								{metric[1] ?? '—'}
							</dd>
						</div>
					{/each}
				</dl>
				<p class="text-muted mt-3 text-xs leading-relaxed">
					All time, including resends. Opens and clicks are estimates.
					Complaints count spam reports from email providers.
				</p>
			</section>
		{:else}
			<p class="mt-10" role="alert">
				Couldn’t load your subscribers. <button
					class="text-accent underline"
					onclick={refresh}>Try again</button
				>
			</p>
		{/if}
	</main>
{/if}

<style>
	.tool {
		display: grid;
		place-items: center;
		width: 44px;
		height: 44px;
		color: #a1a1a1;
		cursor: pointer;
	}
	.tool:hover {
		color: white;
	}
	.range {
		padding: 7px 10px;
		border-radius: 6px;
		color: #a1a1a1;
		font: 12px var(--font-mono);
		cursor: pointer;
	}
	.range[aria-pressed='true'] {
		color: #a7d6ff;
		background: #21394c;
	}
	.filled {
		background: linear-gradient(#8bcbff, #367db7);
	}
	.badge {
		display: flex;
		align-items: center;
		gap: 6px;
		font-size: 12px;
		text-transform: capitalize;
		color: #bbb;
	}
	.badge:before {
		content: '';
		width: 6px;
		height: 6px;
		border-radius: 100%;
		background: currentColor;
	}
	.active {
		color: #7eddbb;
	}
</style>
