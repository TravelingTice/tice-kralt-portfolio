import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import ts from 'typescript'

const source = ts.transpileModule(
	readFileSync('src/routes/newsletter/+server.ts', 'utf8'),
	{
		compilerOptions: {
			module: ts.ModuleKind.CommonJS,
			target: ts.ScriptTarget.ES2022
		}
	}
).outputText
const valid = { success: true, hostname: 'ticekralt.com', action: 'newsletter' }
for (const [name, token, result, status] of [
	['missing', '', valid, 403],
	['oversized', 'x'.repeat(2049), valid, 403],
	['forged', 'token', { ...valid, success: false }, 403],
	['wrong hostname', 'token', { ...valid, hostname: 'other.example' }, 403],
	['wrong action', 'token', { ...valid, action: 'other' }, 403],
	['offline', 'token', null, 503],
	['valid', 'token', valid, 204]
]) {
	test('newsletter verification - ' + name, async () => {
		const exports = {}
		const env = {
			NEWSLETTER_URL: 'https://mock/',
			NEWSLETTER_KEY: 'mock',
			TURNSTILE_SECRET_KEY: 'secret'
		}
		const calls = []
		runInNewContext(source, {
			exports,
			require: () => ({ env }),
			Response,
			URLSearchParams,
			AbortSignal,
			async fetch(url) {
				calls.push(url)
				if (url === 'https://mock/signup')
					return new Response(null, { status: 204 })
				if (!result) throw Error('offline')
				return Response.json(result)
			}
		})
		const url = new URL('https://ticekralt.com/newsletter')
		const request = new Request(url, {
			method: 'POST',
			headers: { origin: url.origin },
			body: new URLSearchParams({
				email: 'test@example.com',
				'cf-turnstile-response': token
			})
		})
		const response = await exports.POST({
			url,
			request,
			getClientAddress: () => '127.0.0.1'
		})
		assert.equal(response.status, status)
		const expected =
			token === 'token'
				? ['https://challenges.cloudflare.com/turnstile/v0/siteverify']
				: []
		if (status === 204) expected.push('https://mock/signup')
		assert.deepEqual(calls, expected)
	})
}
