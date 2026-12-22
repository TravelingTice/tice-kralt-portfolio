// Network only. Never persist subscriber data in a service worker cache.
self.addEventListener('fetch', (event) => {
	const url = new URL(event.request.url)
	if (event.request.mode !== 'navigate' || url.pathname !== '/admin') return
	event.respondWith(
		fetch(event.request).catch(
			() =>
				new Response(
					'<meta name="viewport" content="width=device-width, initial-scale=1"><body style="background:#0a0a0a;color:white;font:18px system-ui;padding:2rem"><h1>Tice Admin</h1>Connect to the internet to view your subscribers.<p><a style="color:#6cb4ee" href="/admin">Try again</a></p>',
					{
						headers: {
							'Content-Type': 'text/html',
							'Cache-Control': 'no-store'
						}
					}
				)
		)
	)
})

self.addEventListener('push', (event) => {
	const test = event.data?.json()?.test === true
	event.waitUntil(
		self.registration.showNotification(
			test ? 'Tice Admin test' : 'New newsletter signup',
			{
				body: test
					? 'Signup alerts are working on this device.'
					: 'Someone signed up and is awaiting confirmation.',
				icon: '/admin/icon-192.png?v=2'
			}
		)
	)
})

self.addEventListener('notificationclick', (event) => {
	event.notification.close()
	event.waitUntil(
		(async () => {
			const windows = await self.clients.matchAll({
				type: 'window',
				includeUncontrolled: true
			})
			const admin = windows.find(
				(client) => new URL(client.url).pathname === '/admin'
			)
			if (!admin) return self.clients.openWindow('/admin')
			await admin.focus()
			admin.postMessage('signup')
		})()
	)
})

self.addEventListener('install', (event) => event.waitUntil(self.skipWaiting()))
self.addEventListener('activate', (event) =>
	event.waitUntil(self.clients.claim())
)
