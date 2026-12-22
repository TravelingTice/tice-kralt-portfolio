import { env } from '$env/dynamic/private'
import { sendNotification, type PushSubscription } from 'web-push'

export function pushKey() {
	return env.NEWSLETTER_PUSH_KEY && env.PUSH_PRIVATE_KEY && env.PUSH_PUBLIC_KEY
		? env.PUSH_PUBLIC_KEY
		: null
}
export function device(value: unknown): PushSubscription | null {
	if (!value || typeof value !== 'object') return null
	const { endpoint, keys } = value as PushSubscription
	if (
		typeof endpoint !== 'string' ||
		endpoint.length > 4096 ||
		!keys ||
		typeof keys.auth !== 'string' ||
		typeof keys.p256dh !== 'string'
	)
		return null
	// Limit outbound requests to browser push services, even for an authenticated request.
	const url = URL.parse(endpoint)
	if (
		!url ||
		url.protocol !== 'https:' ||
		url.port ||
		url.username ||
		url.password ||
		url.hash ||
		url.pathname === '/' ||
		!/^(?:fcm\.googleapis\.com|(?:[\w-]+\.)*push\.apple\.com|(?:[\w-]+\.)*push\.services\.mozilla\.com|(?:[\w-]+\.)*notify\.windows\.com)$/.test(
			url.hostname
		)
	)
		return null
	if (
		!/^[a-zA-Z0-9_-]{22}$/.test(keys.auth) ||
		!/^B[a-zA-Z0-9_-]{86}$/.test(keys.p256dh)
	)
		return null
	return { endpoint: url.href, keys: { auth: keys.auth, p256dh: keys.p256dh } }
}

export async function devices(
	action: 'save' | 'remove' | 'list',
	subscription?: PushSubscription
): Promise<PushSubscription[]> {
	const response = await fetch(
		new URL('push', env.ADMIN_ENDPOINT || env.NEWSLETTER_URL!),
		{
			method: 'POST',
			headers: {
				authorization: env.NEWSLETTER_PUSH_KEY!,
				'content-type': 'application/json'
			},
			body: JSON.stringify({ action, subscription }),
			signal: AbortSignal.timeout(6000)
		}
	)
	if (!response.ok) throw Error('Push storage unavailable')
	if (action !== 'list') return []
	const list: unknown[] = await response.json()
	return list.map(device).filter((s) => s !== null)
}
export async function deliver(subscription: PushSubscription, test = false) {
	try {
		await sendNotification(subscription, JSON.stringify({ test }), {
			TTL: test ? 120 : 3600,
			timeout: 6000,
			vapidDetails: {
				subject: 'mailto:info@ticekralt.com',
				publicKey: env.PUSH_PUBLIC_KEY!,
				privateKey: env.PUSH_PRIVATE_KEY!
			}
		})
		return true
	} catch (error) {
		const status = (error as { statusCode?: number }).statusCode
		if (status === 404 || status === 410) await devices('remove', subscription)
		else console.warn('Signup push failed', status ?? 'network')
		return false
	}
}
export async function notifySignup() {
	if (!pushKey()) return
	try {
		const list = await devices('list')
		await Promise.allSettled(list.map((sub) => deliver(sub)))
	} catch {
		console.warn('Signup notifications unavailable')
	}
}
