import { traffic } from '$lib/server/traffic'
import { env } from '$env/dynamic/private'
import { dev } from '$app/environment'
import { fail, redirect } from '@sveltejs/kit'
import type { Actions, PageServerLoad } from './$types'

const cookie = 'tice_admin'
const ttl = 7 * 24 * 60 * 60
const encoder = new TextEncoder()
const configured = () =>
	Boolean(
		env.ADMIN_PASSWORD &&
			env.ADMIN_PASSWORD.length >= 16 &&
			env.NEWSLETTER_READ_KEY &&
			(env.ADMIN_ENDPOINT || env.NEWSLETTER_URL)
	)

async function key() {
	return crypto.subtle.importKey(
		'raw',
		encoder.encode(env.NEWSLETTER_READ_KEY),
		{ name: 'HMAC', hash: 'SHA-256' },
		false,
		['sign', 'verify']
	)
}
async function sign(value: string) {
	return new Uint8Array(
		await crypto.subtle.sign('HMAC', await key(), encoder.encode(value))
	)
}
async function verify(value: string, signature: Uint8Array<ArrayBuffer>) {
	return crypto.subtle.verify(
		'HMAC',
		await key(),
		signature,
		encoder.encode(value)
	)
}
const sessionData = (expiry: string) =>
	JSON.stringify(['admin', expiry, env.ADMIN_PASSWORD])
async function valid(token = '') {
	if (!configured() || !/^\d{13}\.[A-Za-z0-9+/]{43}=$/.test(token)) return false
	const [expiry, signature] = token.split('.')
	return (
		Number(expiry) > Date.now() &&
		verify(
			sessionData(expiry),
			Uint8Array.from(atob(signature), (c) => c.charCodeAt(0))
		)
	)
}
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
	return { loggedIn: true, dashboard, website }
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
