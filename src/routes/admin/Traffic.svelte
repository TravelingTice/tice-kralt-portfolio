<script lang="ts">
	import type { PageData } from './$types'
	let { report }: { report: NonNullable<PageData['website']> } = $props()
	let days = $state(7)
	const period = $derived(report.periods.find((p) => p.days === days)!)
	const series = $derived(report.series.slice(-days))
	const peak = $derived(Math.max(1, ...series.map((p) => p.views)))
	const number = new Intl.NumberFormat('en-US')
	function label(date: string) {
		return new Date(date + 'T00:00:00Z').toLocaleDateString('en-GB', {
			month: 'short',
			day: 'numeric',
			timeZone: 'UTC'
		})
	}
</script>

<section class="pt-8" aria-labelledby="traffic-heading">
	<div class="flex flex-wrap items-baseline justify-between gap-2">
		<h1
			id="traffic-heading"
			class="font-display text-3xl font-bold tracking-tight"
		>
			Website
		</h1>
		<span class="text-muted font-mono text-xs">ticekralt.com</span>
	</div>
	<div
		class="border-line mt-5 rounded-2xl border bg-linear-to-br from-[#101d28] to-[#101010] p-5 sm:p-7"
	>
		<div class="flex flex-wrap items-center justify-between gap-2">
			<h2 class="text-muted text-sm">Page views</h2>
			<div class="flex rounded-lg bg-black/40 p-1">
				{#each report.periods as p (p.days)}
					<button
						aria-pressed={days === p.days}
						class="text-muted cursor-pointer rounded-md px-2.5 py-2 font-mono text-xs aria-pressed:bg-[#21394c] aria-pressed:text-[#a7d6ff]"
						onclick={() => (days = p.days)}>{p.days}d</button
					>
				{/each}
			</div>
		</div>
		<strong class="font-display text-5xl tracking-tight sm:text-6xl"
			>{number.format(period.views)}</strong
		>
		<div
			class="mt-6 flex h-32 items-end gap-[2px]"
			aria-label="Daily page views"
		>
			{#each series as bin (bin.date)}
				<div
					class="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1"
					title={label(bin.date) + ' · ' + bin.views}
				>
					{#if days === 7 && bin.views}<span
							class="text-accent font-mono text-[11px]"
							>{number.format(bin.views)}</span
						>{/if}
					<span
						style:height={Math.max(2, (bin.views / peak) * 78) + '%'}
						class="w-full max-w-10 rounded-t bg-[#2b3945]"
						class:filled={bin.views > 0}
					></span>
				</div>
			{/each}
		</div>
		<div class="text-muted mt-2 flex justify-between font-mono text-[11px]">
			{#if days === 7}
				{#each series as bin (bin.date)}<span class="flex-1 text-center"
						>{bin.date.slice(-2)}</span
					>{/each}
			{:else}<span>{label(series[0].date)}</span><span
					>{label(series[days - 1].date)}</span
				>{/if}
		</div>
		<p class="text-muted mt-4 text-xs">
			{label(series[0].date)} – {label(series[days - 1].date)} · {report.zone}
		</p>
	</div>
	<dl
		class="border-line bg-line mt-4 grid grid-cols-2 gap-px overflow-hidden rounded-xl border"
	>
		{#each [['Total users', period.users], ['Sessions', period.sessions]] as metric (metric[0])}
			<div class="bg-surface p-4">
				<dt class="text-muted text-xs">{metric[0]}</dt>
				<dd class="font-display mt-1 text-xl font-bold tabular-nums">
					{number.format(Number(metric[1]))}
				</dd>
			</div>
		{/each}
	</dl>
	<p class="text-muted mt-4 text-xs leading-relaxed">
		Google Analytics 4 · Excludes admin pages. Today’s figures may change as
		Google processes visits.
	</p>
</section>

<style>
	.filled {
		background: linear-gradient(#8bcbff, #367db7);
	}
</style>
