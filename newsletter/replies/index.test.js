import test from 'node:test'
import assert from 'node:assert/strict'
import worker, { confirmation } from './index.js'
function reply(body, headers = {}) {
	return {
		to: 'info@ticekralt.com',
		from: 'reader@example.com',
		headers: new Headers({
			'in-reply-to': '<123-456@eu-central-1.amazonses.com>',
			...headers
		}),
		raw:
			'From: Reader <reader@example.com>\r\nContent-Type: text/plain\r\n\r\n' +
			body
	}
}
test('Accept a short reply and ignore signatures', async () => {
	assert.deepEqual(await confirmation(reply(' yes!\r\nSent from mobile')), {
		id: '123-456',
		email: 'reader@example.com'
	})
})
test('Ignore quotes, vacation messages and unrelated mail', async () => {
	for (const item of [
		reply('> YES'),
		reply('No\nYES'),
		reply('YES', { 'auto-submitted': 'auto-replied' }),
		reply('YES', { 'in-reply-to': '<other@example.com>' })
	])
		assert.equal(await confirmation(item), undefined)
})
test('Keep forwarding unrecognized replies', async () => {
	let destination
	await worker.email(
		{
			...reply('Hello'),
			forward: (to) => {
				destination = to
			}
		},
		{ DESTINATION: 'mailbox' }
	)
	assert.equal(destination, 'mailbox')
})
