import PostalMime from 'postal-mime'

export async function confirmation(message) {
	const h = message.headers
	if (
		message.rawSize > 1024 * 1024 ||
		message.to.toLowerCase() !== 'info@ticekralt.com' ||
		(h.get('auto-submitted') || 'no').toLowerCase() !== 'no' ||
		h.has('list-id') ||
		h.has('x-autoreply') ||
		!message.from
	)
		return
	const id = h
		.get('in-reply-to')
		?.trim()
		.match(/^<([a-z0-9-]+)@(?:eu-central-1\.)?amazonses\.com>$/i)?.[1]
	if (!id) return
	const mail = await PostalMime.parse(message.raw)
	const email = mail.from?.address?.toLowerCase()
	if (
		!email ||
		!/^yes[.!]?$/i.test(mail.text?.trimStart().split(/\r?\n/)[0].trim())
	)
		return
	return { id, email }
}
export default {
	async email(message, env) {
		// Preserve the existing mailbox delivery even when parsing or the API fails.
		const match = await confirmation(message).catch(() => undefined)
		await message.forward(env.DESTINATION)
		if (!match) return
		for (let attempt = 0; attempt < 3; attempt++) {
			const result = await fetch(env.ENDPOINT + 'reply', {
				method: 'POST',
				headers: {
					authorization: env.REPLY_KEY,
					'content-type': 'application/json'
				},
				body: JSON.stringify(match),
				signal: AbortSignal.timeout(5000)
			}).catch(() => null)
			if (result?.ok) return
		}
		console.error('Reply forwarded but confirmation failed')
	}
}
