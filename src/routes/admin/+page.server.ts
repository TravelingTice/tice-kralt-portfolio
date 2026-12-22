import { traffic } from '$lib/server/traffic'
import { env } from '$env/dynamic/private'
import { dev } from '$app/environment'
import { fail, redirect } from '@sveltejs/kit'
import type { Actions, PageServerLoad } from './$types'

import {
	cookie,
	ttl,
	configured,
	sign,
	verify,
	sessionData,
	valid
} from '$lib/server/adminAuth'
import { pushKey } from '$lib/server/push'

function backend(body: object) {
	return fetch(
		new URL('dashboard', env.ADMIN_ENDPOINT || env.NEWSLETTER_URL!),
		{
			method: 'POST',
			headers: {
				authorization: env.NEWSLETTER_READ_KEY!,
				'content-type': 'application/json'
			},
			body: JSON.stringify(body),
			signal: AbortSignal.timeout(10000)
		}
	)
}

type Dashboard = {
	readers: {
		email: string
		phase: 'active' | 'pending' | 'suppressed' | 'unsubscribed'
		requested?: number
		confirmed?: number
		stopped?: number
	}[]
	asOf: number
	welcome: {
		Send: number
		Delivery: number
		Bounce: number
		Complaint: number
		OpenRate: string | null
		ClickRate: string | null
		ComplaintRate: string | null
	}
}
export const load: PageServerLoad = async ({ cookies, setHeaders }) => {
	setHeaders({
		'cache-control': 'private, no-store',
		'x-robots-tag': 'noindex, nofollow',
		'x-frame-options': 'DENY',
		'referrer-policy': 'same-origin'
	})
	if (!(await valid(cookies.get(cookie))))
		return { loggedIn: false, configured: configured() }
	const [dashboard, website] = await Promise.all([
		backend({})
			.then(async (response) =>
				response.ok ? ((await response.json()) as Dashboard) : null
			)
			.catch(() => null),
		traffic()
	])
	return { loggedIn: true, dashboard, website, pushKey: pushKey() }
}

export const actions: Actions = {
	login: async ({ request, cookies, getClientAddress }) => {
		if (!configured())
			return fail(503, { message: 'Admin access is not configured.' })
		const response = await backend({
			action: 'attempt',
			ip: getClientAddress()
		}).catch(() => null)
		if (response?.status === 429)
			return fail(429, {
				message: 'Too many attempts. Try again in 15 minutes.'
			})
		if (!response?.ok)
			return fail(503, { message: 'Sign-in is temporarily unavailable.' })
		const password = (await request.formData()).get('password')
		if (
			typeof password !== 'string' ||
			!(await verify(
				'password:' + password,
				await sign('password:' + env.ADMIN_PASSWORD)
			))
		)
			return fail(400, { message: 'Incorrect password. Try again.' })
		const expiry = String(Date.now() + ttl * 1000)
		const mac = btoa(String.fromCharCode(...(await sign(sessionData(expiry)))))
		cookies.set(cookie, expiry + '.' + mac, {
			httpOnly: true,
			sameSite: 'strict',
			secure: !dev,
			path: '/admin',
			maxAge: ttl
		})
		redirect(303, '/admin')
	},
	logout: async ({ cookies }) => {
		cookies.delete(cookie, { path: '/admin', secure: !dev })
		redirect(303, '/admin')
	}
}
