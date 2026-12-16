import { appendFile, writeFile } from 'node:fs/promises'
import { setTimeout as sleep } from 'node:timers/promises'
import { platforms, refreshCounts } from '../src/lib/server/socials.ts'

import { linkedinFollowers } from './linkedin.js'

let linkedin
if (process.env.LINKEDIN_ACCESS_TOKEN) {
	try {
		linkedin = await linkedinFollowers(process.env.LINKEDIN_ACCESS_TOKEN)
	} catch (error) {
		console.warn('LinkedIn API unavailable', error.message)
	}
}
const { counts, failed } = await refreshCounts(
	platforms.filter((key) => key !== 'linkedin' || !linkedin)
)
if (linkedin) counts.linkedin = linkedin
let pending = failed
for (const delay of [5000, 15000]) {
	if (!pending.length) break
	await sleep(delay)
	const retry = await refreshCounts(pending)
	for (const key of pending) counts[key] = retry.counts[key]
	pending = retry.failed
}

if (pending.some((key) => ['instagram', 'linkedin'].includes(key))) {
	try {
		const { browserCounts } = await import('./browser-counts.js')
		const recovered = await browserCounts(pending)
		Object.assign(counts, recovered)
		pending = pending.filter((key) => !Object.hasOwn(recovered, key))
	} catch (error) {
		console.warn('Browser unavailable', error.message)
	}
}

console.log('Counts', counts)
console.log('Kept previous values for', pending)
await writeFile(
	new URL('../src/lib/server/follower-counts.json', import.meta.url),
	JSON.stringify(counts, null, '\t') + '\n'
)
if (process.env.GITHUB_OUTPUT) {
	await appendFile(process.env.GITHUB_OUTPUT, `failed=${pending.join(', ')}\n`)
}
