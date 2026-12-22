import { JWT } from 'google-auth-library'
import { env } from '$env/dynamic/private'

import { summarize, ranges, type Report } from './trafficSummary'
const filter = {
	andGroup: {
		expressions: [
			{
				filter: {
					fieldName: 'hostName',
					inListFilter: { values: ['ticekralt.com', 'www.ticekralt.com'] }
				}
			},
			{
				notExpression: {
					filter: {
						fieldName: 'pagePath',
						stringFilter: { matchType: 'BEGINS_WITH', value: '/admin' }
					}
				}
			}
		]
	}
}
const dateRange = (days: number) => ({
	startDate: days - 1 + 'daysAgo',
	endDate: 'today'
})
const views = { name: 'screenPageViews' }
async function report() {
	const { GA4_CLIENT_EMAIL, GA4_PRIVATE_KEY, GA4_PROPERTY_ID } = env
	if (
		!GA4_CLIENT_EMAIL ||
		!GA4_PRIVATE_KEY ||
		!GA4_PROPERTY_ID ||
		!/^\d+$/.test(GA4_PROPERTY_ID)
	)
		return null
	const client = new JWT({
		email: GA4_CLIENT_EMAIL,
		key: atob(GA4_PRIVATE_KEY),
		scopes: ['https://www.googleapis.com/auth/analytics.readonly']
	})
	const property = 'properties/' + GA4_PROPERTY_ID
	const requests = [
		{
			dimensions: [{ name: 'date' }],
			metrics: [views],
			dateRanges: [dateRange(90)]
		},
		...ranges.map((days) => ({
			metrics: [views, { name: 'totalUsers' }, { name: 'sessions' }],
			dateRanges: [dateRange(days)]
		}))
	].map((request) => ({ ...request, property, dimensionFilter: filter }))
	const response = await client.request<{ reports: Report[] }>({
		method: 'POST',
		url:
			'https://analyticsdata.googleapis.com/v1beta/' +
			property +
			':batchRunReports',
		data: { requests },
		timeout: 6000,
		retry: false
	})
	return summarize(response.data.reports, Date.now())
}

let cached: Awaited<ReturnType<typeof report>> = null
export async function traffic() {
	if (cached && Date.now() - cached.fetched < 300000) return cached
	try {
		cached = await report()
		return cached
	} catch {
		// Never log Google request objects or credentials.
		console.warn('GA4 report unavailable')
		return null
	}
}
