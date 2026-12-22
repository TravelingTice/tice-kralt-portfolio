import { env } from '$env/dynamic/private'
import type { RequestHandler } from './$types'
function page(content: string, status = 200) {
	return new Response(
		`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Tice Weekly</title><body style="background:#0a0a0a;color:#ededed;font:17px/1.6 system-ui;max-width:500px;margin:12vh auto;padding:24px"><h1>Tice Weekly</h1>${content}</body></html>`,
		{
			status,
			headers: {
				'content-type': 'text/html; charset=utf-8',
				'cache-control': 'no-store',
				'referrer-policy': 'no-referrer',
				'x-robots-tag': 'noindex'
			}
		}
	)
}
export const GET: RequestHandler = () =>
	page(
		'<form method="post"><button style="cursor:pointer;background:#6cb4ee;font:inherit;border:0;border-radius:8px;padding:10px 20px">Unsubscribe from Tice Weekly</button></form>'
	)
export const POST: RequestHandler = async ({ params }) => {
	if (env.NEWSLETTER_URL && /^[a-f0-9-]{36}$/.test(params.token)) {
		const response = await fetch(env.NEWSLETTER_URL + 'unsubscribe', {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ token: params.token })
		})
		if (response.ok) return page('You’re unsubscribed from Tice Weekly.')
	}
	return page('Couldn’t unsubscribe. Please email info@ticekralt.com.', 503)
}
