import { chromium } from 'playwright-core'
import { parseCompact } from '../src/lib/server/socials.ts'

const profiles = {
	instagram: 'https://www.instagram.com/travelingtice/',
	linkedin: 'https://www.linkedin.com/in/matthijs-kralt/'
}

export async function browserCounts(pending) {
	const keys = Object.keys(profiles).filter((key) => pending.includes(key))
	const found = {}
	if (!keys.length) return found
	const browser = await chromium.launch({ channel: 'chrome' })
	try {
		await Promise.all(
			keys.map(async (key) => {
				const page = await browser.newPage({ locale: 'en-US' })
				try {
					const response = await page.goto(profiles[key], {
						waitUntil: 'commit',
						timeout: 20000
					})
					console.log(key, response?.status())
					if (response?.status() === 999) return
					const header = page
						.locator(key === 'instagram' ? 'main header' : 'main section')
						.first()
					const meta = page
						.locator(
							'meta[property="og:description"], meta[name="description"]'
						)
						.first()
					const description = await meta
						.getAttribute('content', { timeout: 2000 })
						.catch(() => '')
					const pattern = /\b([\d,]+(?:\.\d+)?[KM]?)\s+followers\b/i
					let match = description?.match(pattern)
					if (!match) {
						await header.getByText(pattern).first().waitFor({ timeout: 10000 })
						match = (await header.innerText()).match(pattern)
					}
					const n = parseCompact(match?.[1] ?? '')
					if (
						new URL(page.url()).pathname === new URL(profiles[key]).pathname &&
						Number.isSafeInteger(n) &&
						n > 0
					)
						found[key] = n
				} catch (error) {
					console.log(
						key,
						'browser lookup unavailable',
						error.message.split('\n')[0],
						new URL(page.url()).pathname
					)
				}
			})
		)
	} finally {
		await browser.close()
	}
	return found
}
