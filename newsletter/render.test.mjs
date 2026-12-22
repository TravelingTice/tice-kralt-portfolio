import test from 'node:test'
import assert from 'node:assert/strict'
import { render } from './render.mjs'

test('Produce safe HTML and plain text with unsubscribe placeholders', () => {
	const issue = render(
		'001',
		'# My first letter\n\n## Update\n\n<script> & [Read more](https://ticekralt.com)'
	)
	assert.match(issue.html, /&lt;script&gt;/)
	assert.match(issue.html, /href="https:\/\/ticekralt.com"/)
	assert.match(issue.html, /href="{{unsubscribe}}"/)
	assert.match(issue.text, /Unsubscribe: {{unsubscribe}}/)
	assert.equal(issue.subject, 'My first letter')
})
test('Prevent empty issues and unsafe issue IDs', () => {
	assert.throws(() => render('001', '# Missing body'))
	assert.throws(() => render('<bad>', '# Hello\n\nWorld'))
})
