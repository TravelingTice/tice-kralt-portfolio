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
