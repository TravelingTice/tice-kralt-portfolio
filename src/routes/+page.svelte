<script lang="ts">
	import Weekly from '$lib/components/Weekly.svelte'
	import { track } from '$lib/analytics'
	import BrandIcon from '$lib/components/BrandIcon.svelte'
	import ProjectRow from '$lib/components/ProjectRow.svelte'
	import SEO from '$lib/components/SEO.svelte'
	import { projects, sortProjects, type SortKey } from '$lib/projects'

	const { data } = $props()

	const compact = new Intl.NumberFormat('en', {
		notation: 'compact',
		maximumFractionDigits: 2
	})

	const socials = $derived([
		{
			name: 'x' as const,
			label: 'X',
			href: 'https://x.com/travelingtice',
			count: data.counts.x
		},
		{
			name: 'youtube' as const,
			label: 'YouTube',
			href: 'https://www.youtube.com/@travelingtice',
			count: data.counts.youtube
		},
		{
			name: 'instagram' as const,
			label: 'Instagram',
			href: 'https://www.instagram.com/travelingtice/',
			count: data.counts.instagram
		},
		{
			name: 'linkedin' as const,
			label: 'LinkedIn',
			href: 'https://www.linkedin.com/in/matthijs-kralt/',
			count: data.counts.linkedin
		}
	])

	let sortKey = $state<SortKey>('revenue')
	let sortDesc = $state(true)

	const sortedProjects = $derived(
		sortProjects(projects, data.mrr?.amount ?? null, sortKey, sortDesc)
	)

	function sortBy(key: SortKey) {
		track('project_sort', key)
		if (sortKey === key) sortDesc = !sortDesc
		else {
			sortKey = key
			sortDesc = true
		}
	}

	let showAllProjects = $state(false)
	const visibleProjects = $derived(
		showAllProjects ? sortedProjects : sortedProjects.slice(0, 8)
	)

	const latest = $derived(data.episodes[0])
	let playingLatest = $state(false)

	let showAllEpisodes = $state(false)
	const olderEpisodes = $derived(data.episodes.slice(1))
	const episodes = $derived(
		showAllEpisodes ? olderEpisodes : olderEpisodes.slice(0, 3)
	)

	const formatDate = (iso: string) =>
		new Date(iso).toLocaleDateString('en', { month: 'short', year: 'numeric' })
</script>

<SEO />

<div
	class="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[640px] bg-[radial-gradient(700px_circle_at_30%_0%,rgba(108,180,238,0.09),transparent_70%)]"
	aria-hidden="true"
></div>

<div class="mx-auto w-full max-w-2xl px-5">
	<section class="pt-14 pb-12 md:pt-24">
		<div class="flex items-end gap-5 md:gap-7">
			<h1
				class="font-display to-ink/80 -mt-[0.12em] bg-gradient-to-b from-white bg-clip-text pt-[0.12em] pr-[0.06em] pb-2 text-[clamp(5.5rem,22vw,10rem)] leading-[0.85] font-bold tracking-[-0.01em] text-transparent"
			>
				Tice
			</h1>
			<img
				src="/avatar.webp"
				alt="Tice Kralt"
				width="80"
				height="80"
				class="ring-line mb-4 h-16 w-16 rounded-full object-cover ring-1 md:mb-6 md:h-20 md:w-20"
			/>
		</div>
		<p class="text-muted mt-5 text-lg tracking-tight">
			Solo founder &amp; online builder
		</p>

		<div class="mt-10 space-y-5 text-[17px] leading-[1.75] text-[#c4c4c4]">
			<p>
				My real name is <span class="text-ink">Matthijs Kralt</span>, and after
				launching and failing <span class="text-ink">10+ apps</span>, I'm still
				on my way to becoming an app founder. I'm interested in building apps
				that really help people. I excel at building them. Marketing is still
				something I struggle with, but I will get there.
			</p>
			<p>
				I also speak <span class="text-ink">Chinese, Indonesian and Dutch</span>
				besides English. I went to China two times to try to launch an app for Chinese
				factory owners. Also becoming a
				<span class="text-ink">dad in January 2027</span>, which is really
				exciting!
			</p>
		</div>

		<ul class="mt-10 flex flex-wrap items-center gap-x-7 gap-y-3">
			{#each socials as social (social.name)}
				<li>
					<a
						href={social.href}
						onclick={() => track('social_click', social.label)}
						target="_blank"
						rel="noopener noreferrer"
						class="text-muted hover:text-ink flex items-center gap-2 transition-colors"
						aria-label={social.count
							? `${social.label}: ${social.count} followers`
							: social.label}
					>
						<BrandIcon name={social.name} class="h-[18px] w-[18px]" />
						{#if social.count}
							<span class="tabular-nums">{compact.format(social.count)}</span>
						{/if}
					</a>
				</li>
			{/each}
		</ul>
	</section>

	<Weekly />

	<section id="startups" class="mb-20 scroll-mt-20">
		<div
			class="border-line mb-2 flex items-baseline justify-between border-b pb-3"
		>
			<h2 class="eyebrow">
				My startups<span class="text-faint ml-2 tabular-nums"
					>{projects.length}</span
				>
			</h2>
			<div class="flex gap-1 text-xs" role="group" aria-label="Sort startups">
				{#each ['revenue', 'date'] as const as key (key)}
					<button
						onclick={() => sortBy(key)}
						aria-pressed={sortKey === key}
						class="rounded-full px-2.5 py-1 capitalize transition-colors {sortKey ===
						key
							? 'bg-surface text-ink ring-line ring-1'
							: 'text-faint hover:text-ink'}"
					>
						{key}{#if sortKey === key}<span class="ml-1" aria-hidden="true"
								>{sortDesc ? '↓' : '↑'}</span
							>{/if}
					</button>
				{/each}
			</div>
		</div>
		<ul>
			{#each visibleProjects as project (project.title)}
				<li><ProjectRow {...project} mrr={data.mrr} /></li>
			{/each}
		</ul>
		{#if !showAllProjects}
			<button
				onclick={() => {
					showAllProjects = true
					track('projects_expand')
				}}
				class="text-muted hover:text-ink mt-4 text-sm transition-colors"
			>
				Show all {projects.length} &darr;
			</button>
		{/if}
	</section>

	<section id="podcast" class="mb-20 scroll-mt-20">
		<div
			class="border-line mb-5 flex items-baseline justify-between border-b pb-3"
		>
			<h2 class="eyebrow">
				Podcast<span
					class="text-muted ml-2 font-sans font-normal tracking-normal normal-case"
					>Tice's Tech Trek</span
				>
			</h2>
			<div class="text-faint flex items-center gap-4 text-xs">
				<a
					href="https://www.youtube.com/@TicesTechTrek"
					onclick={() => track('podcast_click', 'YouTube')}
					target="_blank"
					rel="noopener noreferrer"
					class="hover:text-ink flex items-center gap-1.5 transition-colors"
					aria-label="Podcast on YouTube: {data.counts.podcast} subscribers"
				>
					<BrandIcon name="youtube" class="h-4 w-4" />
					<span class="tabular-nums">{compact.format(data.counts.podcast)}</span
					>
				</a>
				<a
					href="https://open.spotify.com/show/1XNO8yjHVI8NXfywgEnMMy"
					onclick={() => track('podcast_click', 'Spotify')}
					target="_blank"
					rel="noopener noreferrer"
					class="hover:text-ink transition-colors"
					aria-label="Podcast on Spotify"
				>
					<BrandIcon name="spotify" class="h-4 w-4" />
				</a>
			</div>
		</div>
		{#if latest}
			<div class="mb-6">
				<div
					class="bg-surface ring-line relative mb-4 aspect-video overflow-hidden rounded-2xl ring-1"
				>
					{#if playingLatest}
						<iframe
							src="https://www.youtube-nocookie.com/embed/{latest.id}?autoplay=1&rel=0"
							title={latest.title}
							allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
							allowfullscreen
							class="absolute inset-0 h-full w-full"
						></iframe>
					{:else}
						<button
							onclick={() => {
								playingLatest = true
								track('podcast_play_click', latest.id)
							}}
							class="group absolute inset-0 h-full w-full"
							aria-label="Play {latest.title}"
						>
							<img
								src="https://i.ytimg.com/vi/{latest.id}/sddefault.jpg"
								alt=""
								class="h-full w-full object-cover opacity-90 transition duration-500 group-hover:scale-[1.02] group-hover:opacity-100"
							/>
							<span
								class="absolute inset-0 bg-gradient-to-t from-black/50 to-transparent"
							></span>
							<span
								class="text-paper absolute top-1/2 left-1/2 flex h-16 w-16 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 shadow-2xl backdrop-blur transition group-hover:scale-110 group-hover:bg-white"
							>
								<svg
									viewBox="0 0 24 24"
									class="ml-1 h-7 w-7"
									fill="currentColor"
									><path d="M8 5.14v13.72L19 12 8 5.14z" /></svg
								>
							</span>
						</button>
					{/if}
				</div>
				<p class="text-faint mb-1 text-xs tabular-nums">
					Latest episode &middot;
					{latest.number ? `#${latest.number} · ` : ''}{formatDate(
						latest.published
					)}
				</p>
				<a
					href="https://www.youtube.com/watch?v={latest.id}"
					onclick={() => track('episode_click', latest.id)}
					target="_blank"
					rel="noopener noreferrer"
					class="text-ink hover:text-ink/80 text-xl tracking-tight transition-colors"
					>{latest.title}</a
				>
			</div>

			<ul class="space-y-1">
				{#each episodes as episode (episode.id)}
					<li>
						<a
							href="https://www.youtube.com/watch?v={episode.id}"
							onclick={() => track('episode_click', episode.id)}
							target="_blank"
							rel="noopener noreferrer"
							class="group hover:bg-surface -mx-3 grid grid-cols-[112px_1fr] items-center gap-4 rounded-xl p-3 transition-colors sm:grid-cols-[148px_1fr] sm:gap-5"
						>
							<div
								class="bg-surface ring-line overflow-hidden rounded-lg ring-1"
							>
								<img
									src={episode.thumbnail}
									alt=""
									loading="lazy"
									class="aspect-video w-full object-cover opacity-75 saturate-[.8] transition duration-300 group-hover:opacity-100 group-hover:saturate-100"
								/>
							</div>
							<div class="min-w-0">
								<p class="text-faint mb-1 text-xs tabular-nums">
									{episode.number ? `#${episode.number} · ` : ''}{formatDate(
										episode.published
									)}
								</p>
								<p
									class="text-ink/85 group-hover:text-ink line-clamp-2 text-[15px] leading-snug transition-colors"
								>
									{episode.title}
								</p>
							</div>
						</a>
					</li>
				{/each}
			</ul>
			{#if !showAllEpisodes && olderEpisodes.length > episodes.length}
				<button
					onclick={() => {
						showAllEpisodes = true
						track('episodes_expand')
					}}
					class="text-muted hover:text-ink mt-6 text-sm transition-colors"
				>
					Show all {data.episodes.length} episodes &darr;
				</button>
			{/if}
		{/if}
	</section>

	<section class="mb-16 flex items-center gap-4">
		<img
			src="/travelingtice/silhouette.png"
			alt=""
			class="h-10 w-10 shrink-0 object-contain opacity-50"
		/>
		<p class="text-muted text-sm leading-relaxed">
			Before building apps I cycled through 13 countries as
			<span class="text-ink">TravelingTice</span>.
			<a
				href="https://www.youtube.com/@TravelingTice"
				onclick={() => track('travel_click', 'YouTube')}
				target="_blank"
				rel="noopener noreferrer"
				class="hover:text-ink decoration-line ml-1 whitespace-nowrap underline underline-offset-4 transition-colors"
				>YouTube</a
			>
			&middot;
			<a
				href="https://travelingtice.com"
				onclick={() => track('travel_click', 'Website')}
				target="_blank"
				rel="noopener noreferrer"
				class="hover:text-ink decoration-line whitespace-nowrap underline underline-offset-4 transition-colors"
				>Website</a
			>
		</p>
	</section>
</div>
