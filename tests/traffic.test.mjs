import { test } from 'node:test'
import assert from 'node:assert/strict'
import { summarize } from '../src/lib/server/trafficSummary.ts'

const fetched = Date.parse('2026-12-31T20:00:00Z')
const daily = {
	metadata: { timeZone: 'Asia/Jakarta' },
	rows: [
		{
			dimensionValues: [{ value: '20270101' }],
			metricValues: [{ value: '12' }]
		},
		{ dimensionValues: [{ value: '20261230' }], metricValues: [{ value: '4' }] }
	]
}
const totals = (...values) => ({
	rows: [{ metricValues: values.map((value) => ({ value: String(value) })) }]
})

test('chart uses the property day and fills gaps without shifting dates', () => {
	const summary = summarize([daily, {}, {}, {}], fetched)
	assert.equal(summary.series.length, 90)
	assert.deepEqual(summary.series.slice(-3), [
		{ date: '2026-12-30', views: 4 },
		{ date: '2026-12-31', views: 0 },
		{ date: '2027-01-01', views: 12 }
	])
})
test('keeps unique user and session totals from each report', () => {
	const summary = summarize(
		[daily, totals(16, 3, 7), totals(34, 8, 14), totals(69, 12, 22)],
		fetched
	)
	assert.deepEqual(summary.periods, [
		{ days: 7, views: 16, users: 3, sessions: 7 },
		{ days: 30, views: 34, users: 8, sessions: 14 },
		{ days: 90, views: 69, users: 12, sessions: 22 }
	])
})
test('empty reports represent zero traffic, incomplete batches do not', () => {
	assert.equal(summarize([{}, {}, {}, {}], fetched).periods[0].views, 0)
	assert.throws(() => summarize([daily], fetched))
})
