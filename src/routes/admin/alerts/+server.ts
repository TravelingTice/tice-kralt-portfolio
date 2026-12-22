import { cookie, valid } from '$lib/server/adminAuth'
import { device, devices, deliver, pushKey } from '$lib/server/push'
import type { RequestHandler } from './$types'

export const POST: RequestHandler = async ({ cookies, url, request }) => {
	if (
		request.headers.get('origin') !== url.origin ||
		!(await valid(cookies.get(cookie)))
	)
		return new Response(null, { status: 403 })
	if (!pushKey()) return new Response(null, { status: 503 })
	const data = await request.json().catch(() => null)
	const sub = device(data?.subscription)
	if (!sub) return new Response(null, { status: 400 })
	try {
		if (data.action === 'test') {
			const list = await devices('list')
			const target = list.find((s) => s.endpoint === sub.endpoint)
			if (!target || !(await deliver(target, true)))
				return new Response(null, { status: 502 })
		} else if (data.action === 'save' || data.action === 'remove') {
			await devices(data.action, sub)
		} else return new Response(null, { status: 400 })
		return new Response(null, { status: 204 })
	} catch {
		return new Response(null, { status: 503 })
	}
}
