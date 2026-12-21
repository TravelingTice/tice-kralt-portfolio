const measurementId = 'G-1Y0K18BLDH'
const key = 'portfolio-analytics'
let enabled = false

declare global {
	interface Window {
		dataLayer: unknown[]
	}
}

function gtag(...args: unknown[]): void
function gtag() {
	// Google tag distinguishes command arguments from ordinary data layer arrays.
	// eslint-disable-next-line prefer-rest-params
	window.dataLayer.push(arguments)
}

export function preference() {
	try {
		return localStorage.getItem(key)
	} catch {
		return null
	}
}

export function chooseAnalytics(allow: boolean) {
	try {
		localStorage.setItem(key, allow ? 'yes' : 'no')
	} catch {
		// Storage may be disabled. Apply the choice for this page.
	}
	if (allow) startAnalytics()
	else if (enabled) {
		enabled = false
		Object.assign(window, { ['ga-disable-' + measurementId]: true })
		for (const cookie of document.cookie.split(';')) {
			const name = cookie.trim().split('=')[0]
			if (name === '_ga' || name === '_ga_' + measurementId.slice(2)) {
				document.cookie = name + '=; Max-Age=0; Path=/; Domain=ticekralt.com'
			}
		}
		location.reload()
	}
}

export function startAnalytics() {
	if (enabled || location.origin !== 'https://ticekralt.com') return
	enabled = true
	window.dataLayer ??= []
	gtag('consent', 'default', {
		analytics_storage: 'granted',
		ad_storage: 'denied',
		ad_user_data: 'denied',
		ad_personalization: 'denied'
	})
	gtag('js', new Date())
	gtag('config', measurementId, {
		...pageDetails(),
		allow_google_signals: false,
		allow_ad_personalization_signals: false
	})
	const script = document.createElement('script')
	script.async = true
	script.src = 'https://www.googletagmanager.com/gtag/js?id=' + measurementId
	document.head.append(script)
}

function pageDetails() {
	const url = new URL(location.origin + location.pathname)
	for (const [name, value] of new URLSearchParams(location.search)) {
		if (
			/^utm_(source|medium|campaign|content|term|id)$/.test(name) &&
			!value.includes('@')
		)
			url.searchParams.set(name, value)
	}
	return { page_location: url.href, page_title: document.title }
}

// Config sends the initial view. Only send explicit views for route changes.
export function pageView() {
	if (!enabled) return
	gtag('set', pageDetails())
	gtag('event', 'page_view')
}

export function track(event: string, item?: string) {
	if (enabled) gtag('event', event, item ? { portfolio_item: item } : {})
}
