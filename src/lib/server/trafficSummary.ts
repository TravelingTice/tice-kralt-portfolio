type Row = {
	dimensionValues?: { value: string }[]
	metricValues: { value: string }[]
}
export type Report = { rows?: Row[]; metadata?: { timeZone?: string } }
export const ranges = [7, 30, 90]
export function summarize(reports: Report[], fetched: number) {
	if (reports.length !== ranges.length + 1) throw Error('Incomplete GA4 batch')
	const [daily, ...totals] = reports
	const zone = daily.metadata?.timeZone || 'UTC'

	const day = new Intl.DateTimeFormat('sv-SE', {
		timeZone: zone,
		year: 'numeric',
		month: '2-digit',
		day: '2-digit'
	}).format(fetched)
	const byDate = new Map(
		daily.rows?.map((row) => [
			row.dimensionValues?.[0].value,
			Number(row.metricValues[0].value)
		])
	)
	const series = Array.from({ length: 90 }, (_, i) => {
		const date = new Date(Date.parse(day + 'T00:00:00Z') - (89 - i) * 86400000)
			.toISOString()
			.slice(0, 10)
		return { date, views: byDate.get(date.replaceAll('-', '')) ?? 0 }
	})
	return {
		zone,
		fetched,
		series,
		periods: ranges.map((days, i) => {
			const values = totals[i].rows?.[0]?.metricValues
			return {
				days,
				views: Number(values?.[0].value ?? 0),
				users: Number(values?.[1].value ?? 0),
				sessions: Number(values?.[2].value ?? 0)
			}
		})
	}
}
