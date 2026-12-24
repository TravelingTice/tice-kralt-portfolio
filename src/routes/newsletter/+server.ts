import { waitUntil } from '@vercel/functions'
import { notifySignup } from '$lib/server/push'
import { env } from '$env/dynamic/private'
import type { RequestHandler } from './$types'

export const POST: RequestHandler = async ({
	request,
	url,
	getClientAddress
}) => {
	if (request.headers.get('origin') !== url.origin)
		return new Response(null, { status: 403 })
	if (!env.NEWSLETTER_URL || !env.NEWSLETTER_KEY || !env.TURNSTILE_SECRET_KEY)
		return new Response(null, { status: 503 })
	const data = await request.formData()
	if (data.get('company')) return new Response(null, { status: 204 })
	const email = String(data.get('email') ?? '').trim()
	if (!email || email.length > 254) return new Response(null, { status: 400 })
	const token = data.get('cf-turnstile-response')
	if (typeof token !== 'string' || !token || token.length > 2048)
		return new Response(null, { status: 403 })
	const ip = getClientAddress()
	try {
		const check = await fetch(
			'https://challenges.cloudflare.com/turnstile/v0/siteverify',
			{
				method: 'POST',
				body: new URLSearchParams({
					secret: env.TURNSTILE_SECRET_KEY,
					response: token,
					remoteip: ip
				}),
				signal: AbortSignal.timeout(8000)
			}
		)
		if (!check.ok) return new Response(null, { status: 503 })
		const result = await check.json()
		if (
			result.success !== true ||
			result.action !== 'newsletter' ||
			result.hostname !== url.hostname
		)
			return new Response(null, { status: 403 })
	} catch {
		return new Response(null, { status: 503 })
	}
	const response = await fetch(env.NEWSLETTER_URL + 'signup', {
		method: 'POST',
		headers: {
			authorization: env.NEWSLETTER_KEY,
			'content-type': 'application/json'
		},
		body: JSON.stringify({ email, ip })
	})
	if (response.ok && response.headers.get('x-new-signup') === '1')
		waitUntil(notifySignup())
	return new Response(null, {
		status: response.ok ? 204 : response.status === 400 ? 400 : 503
	})
}
