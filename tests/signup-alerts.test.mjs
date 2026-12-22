import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { runInNewContext } from 'node:vm'

test('only the first successful signup signals an alert', async () => {
	let reader,
		fail = false
	class AWS {
		constructor(input) {
			this.input = input
		}
		static from() {
			return new AWS()
		}
		async send({ input }) {
			if (input.Content) {
				if (fail) throw Error('SES unavailable')
				return { MessageId: 'welcome-id' }
			}
			if (input.Key?.pk === 'reader' && !input.UpdateExpression)
				return { Item: reader }
			return { Attributes: { hits: 1 } }
		}
	}
	const exports = {}
	const sdk = new Proxy({}, { get: () => AWS })
	runInNewContext(readFileSync('newsletter/handler.cjs', 'utf8'), {
		exports,
		process: { env: { SIGNUP: 'mock' } },
		console: { error() {} },
		require: (id) =>
			id.startsWith('@aws-sdk/') ? sdk : createRequire(import.meta.url)(id)
	})
	const signup = () =>
		exports.handler({
			requestContext: { http: { method: 'POST' } },
			rawPath: '/signup',
			headers: { authorization: 'mock' },
			body: JSON.stringify({ email: 'check@example.com', ip: 'test' })
		})
	assert.equal((await signup()).headers['x-new-signup'], '1')
	for (const phase of ['pending', 'active', 'suppressed', 'unsubscribed']) {
		reader = { phase, requested: 1, welcome: 'already-sent' }
		const result = await signup()
		assert.equal(result.statusCode, 200)
		assert.equal(result.headers?.['x-new-signup'], undefined)
	}
	reader = undefined
	fail = true
	const result = await signup()
	assert.equal(result.statusCode, 503)
	assert.equal(result.headers?.['x-new-signup'], undefined)
})

test('service worker keeps signup details private and distinguishes tests', async () => {
	const events = {}
	const shown = []
	runInNewContext(readFileSync('static/admin-sw.js', 'utf8'), {
		self: {
			addEventListener: (name, fn) => (events[name] = fn),
			registration: {
				showNotification: async (title, options) =>
					shown.push([title, options.body])
			}
		}
	})
	for (const test of [false, true]) {
		let pending
		events.push({
			data: { json: () => ({ test, email: 'private@example.com' }) },
			waitUntil: (p) => (pending = p)
		})
		await pending
	}
	assert.equal(shown[0][0], 'New newsletter signup')
	assert.equal(shown[1][0], 'Tice Admin test')
	assert.doesNotMatch(JSON.stringify(shown), /private@example/)
})
