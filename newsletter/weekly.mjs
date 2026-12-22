import { execFileSync } from 'node:child_process'
import { readFileSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { basename, join } from 'node:path'
import { tmpdir } from 'node:os'
import { render } from './render.mjs'

const [command, input, approve] = process.argv.slice(2)
function invoke(event) {
	const dir = mkdtempSync(join(tmpdir(), 'weekly-'))
	try {
		const payload = join(dir, 'request'),
			result = join(dir, 'result')
		writeFileSync(payload, JSON.stringify(event))
		const metadata = JSON.parse(
			execFileSync(
				process.env.AWS_CLI || 'aws',
				[
					'lambda',
					'invoke',
					'--region',
					'eu-central-1',
					'--function-name',
					'tice-weekly',
					'--output',
					'json',
					'--payload',
					'fileb://' + payload,
					result
				],
				{ env: { ...process.env, AWS_PAGER: '' } }
			)
		)
		const response = JSON.parse(readFileSync(result, 'utf8'))
		if (metadata.FunctionError) throw Error(response.errorMessage)
		return response
	} finally {
		rmSync(dir, { recursive: true, force: true })
	}
}
if (command === 'counts') console.log(invoke({ action: 'counts' }))
else if (command === 'status' && input)
	console.log(invoke({ action: 'status', email: input.toLowerCase() }))
else if (command === 'stats' && input)
	console.log(invoke({ action: 'stats', issue: input }))
else if (['render', 'preview', 'send'].includes(command) && input) {
	const issue = basename(input, '.md')
	const content = render(issue, readFileSync(input, 'utf8'))
	if (command === 'render') console.log(content.html)
	else if (command === 'preview')
		console.log(invoke({ ...content, action: 'send', preview: true }))
	else {
		if (!/^[a-f0-9]{64}$/.test(approve))
			throw Error('Provide the approved preview hash')
		let batch
		do {
			batch = invoke({
				...content,
				action: 'send',
				approve,
				cursor: batch?.cursor
			})
			console.log('Sent', batch.sent)
		} while (batch.more)
	}
} else
	throw Error(
		'Use counts, status <email>, stats <issue>, render/preview <issue.md> or send <issue.md> <approved hash>'
	)
