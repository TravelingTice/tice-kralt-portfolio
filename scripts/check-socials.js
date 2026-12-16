// Run: node --experimental-strip-types scripts/check-socials.js
import { linkedinFollowers } from './linkedin.js'
import assert from 'node:assert'
import saved from '../src/lib/server/follower-counts.json' with { type: 'json' }
import {
	parseCompact,
	parseFeed,
	refreshCounts,
	platforms
} from '../src/lib/server/socials.ts'

assert.equal(parseCompact('4.98K'), 4980)
assert.equal(parseCompact('1,234'), 1234)
assert.equal(parseCompact('2.1M'), 2100000)
assert.ok(Number.isNaN(parseCompact('')))

const [episode] = parseFeed(
	"<entry><yt:videoId>abc</yt:videoId><title>Benefits of &quot;Monk Mode&quot; - Tice's Tech Trek Podcast #6</title><published>2024-03-01</published></entry>"
)
assert.equal(episode.title, 'Benefits of "Monk Mode"')
assert.equal(episode.number, '6')
assert.equal(episode.thumbnail, 'https://i.ytimg.com/vi/abc/mqdefault.jpg')

const originalFetch = globalThis.fetch
try {
	globalThis.fetch = async (url) => {
		if (String(url).includes('linkedin.com'))
			return new Response(
				'<meta name="description" content="Matthijs Kralt · 345 followers · 341 connections">'
			)
		if (String(url).includes('instagram.com'))
			return new Response('content="759 Followers"')
		return new Response('{"user":{"followers":null}}')
	}
	const { counts, failed } = await refreshCounts(platforms)
	assert.deepEqual(counts, { ...saved, instagram: 759, linkedin: 345 })
	assert.deepEqual(failed, ['podcast', 'x', 'youtube'])
	globalThis.fetch = async () => new Response('Sign in', { status: 403 })
	assert.deepEqual((await refreshCounts(platforms)).counts, saved)
	await assert.rejects(linkedinFollowers('test'), /403/)
	globalThis.fetch = async () =>
		Response.json({ elements: [{ memberFollowersCount: 381 }] })
	assert.equal(await linkedinFollowers('test'), 381)
	globalThis.fetch = async () => Response.json({ elements: [] })
	await assert.rejects(linkedinFollowers('test'), /Invalid/)
} finally {
	globalThis.fetch = originalFetch
}
console.log('socials ok')
