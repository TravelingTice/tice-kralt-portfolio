import { env } from '$env/dynamic/private'
export const cookie = 'tice_admin'
export const ttl = 7 * 24 * 60 * 60
const encoder = new TextEncoder()
export const configured = () =>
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
export async function sign(value: string) {
	return new Uint8Array(
		await crypto.subtle.sign('HMAC', await key(), encoder.encode(value))
	)
}
export async function verify(
	value: string,
	signature: Uint8Array<ArrayBuffer>
) {
	return crypto.subtle.verify(
		'HMAC',
		await key(),
		signature,
		encoder.encode(value)
	)
}
export const sessionData = (expiry: string) =>
	JSON.stringify(['admin', expiry, env.ADMIN_PASSWORD])
export async function valid(token = '') {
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
