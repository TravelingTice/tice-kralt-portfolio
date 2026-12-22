/* eslint-disable @typescript-eslint/no-require-imports -- CloudFormation inline Node.js handlers use CommonJS. */
const { DynamoDBClient } = require('@aws-sdk/client-dynamodb')
const {
	DynamoDBDocumentClient,
	GetCommand,
	PutCommand,
	UpdateCommand,
	QueryCommand
} = require('@aws-sdk/lib-dynamodb')
const { SESv2Client, SendEmailCommand } = require('@aws-sdk/client-sesv2')
const { randomUUID, createHash } = require('node:crypto')
const db = DynamoDBDocumentClient.from(new DynamoDBClient({}))
const ses = new SESv2Client({ maxAttempts: 1 })
const { TABLE: TableName, SIGNUP, REPLY, OWNER } = process.env
const inbox = 'info@ticekralt.com'
const reader = (sk) => ({ pk: 'reader', sk })
const now = () => Math.floor(Date.now() / 1000)
function request(Command, input) {
	// Escape DynamoDB reserved words in expressions, never in user data.
	for (const field of [
		'UpdateExpression',
		'ConditionExpression',
		'KeyConditionExpression'
	]) {
		if (!input[field]) continue
		input[field] = input[field].replace(
			/(?<![:#])\b(token|digest|confirmed|expires|hits|phase|stopped|reason|welcome|messageId)\b/g,
			(name) => {
				input.ExpressionAttributeNames ??= {}
				input.ExpressionAttributeNames['#' + name] = name
				return '#' + name
			}
		)
	}
	return db.send(new Command({ TableName, ...input }))
}
const get = async (Key) =>
	(await request(GetCommand, { Key, ConsistentRead: true })).Item
const put = (Item, ConditionExpression, ExpressionAttributeValues) =>
	request(PutCommand, { Item, ConditionExpression, ExpressionAttributeValues })
const update = (
	Key,
	UpdateExpression,
	ExpressionAttributeValues,
	ConditionExpression
) =>
	request(UpdateCommand, {
		Key,
		UpdateExpression,
		ExpressionAttributeValues,
		ConditionExpression,
		ReturnValues: 'ALL_NEW'
	})
async function* rows(pk, ExclusiveStartKey) {
	do {
		const page = await request(QueryCommand, {
			KeyConditionExpression: 'pk=:p',
			ExpressionAttributeValues: { ':p': pk },
			ExclusiveStartKey,
			ConsistentRead: true
		})
		yield* page.Items
		ExclusiveStartKey = page.LastEvaluatedKey
	} while (ExclusiveStartKey)
}
function send(email, issue, subject, text, html, headers = []) {
	return ses.send(
		new SendEmailCommand({
			FromEmailAddress: 'Tice Kralt <tice@news.ticekralt.com>',
			ReplyToAddresses: [inbox],
			Destination: { ToAddresses: [email] },
			ConfigurationSetName: 'tice-weekly',
			EmailTags: [{ Name: 'issue', Value: issue }],
			Content: {
				Simple: {
					Subject: { Data: subject, Charset: 'UTF-8' },
					Body: {
						Text: { Data: text, Charset: 'UTF-8' },
						Html: { Data: html, Charset: 'UTF-8' }
					},
					Headers: headers
				}
			}
		})
	)
}
async function signup(email, ip) {
	const key = reader(email),
		old = await get(key),
		time = now()
	if (
		old &&
		(!['pending', 'unsubscribed'].includes(old.phase) ||
			old.requested > time - 900)
	)
		return
	for (const [bucket, max] of [
		[createHash('sha256').update(ip).digest('hex'), 5],
		['all', 100]
	]) {
		const count = await update(
			{ pk: 'limit', sk: bucket + ':' + Math.floor(time / 3600) },
			'SET expires=:ttl ADD hits :one',
			{ ':ttl': time + 7200, ':one': 1 }
		)
		if (count.Attributes.hits > max) throw Error('Rate limited')
	}
	const token = randomUUID()
	await put(
		{
			...key,
			phase: 'pending',
			token,
			requested: time,
			expires: time + 30 * 86400,
			consent: 'weekly-v1'
		},
		old ? 'phase=:previous AND token=:old' : 'attribute_not_exists(pk)',
		old ? { ':previous': old.phase, ':old': old.token } : undefined
	)
	const text = `Dear subscriber,

Thank you so much for subscribing to my newsletter! Look forward to seeing you every Saturday morning, the favorite part of my week, with the latest tidbits from my life in online startups and tech.

There is one more step needed before you are subscribed, though, and that is replying with "YES" to this email. I do this to help ensure that future emails do not land in spam!

You can also reply to this email with any questions, as well as if you'd like to unsubscribe.

Thanks for being here!

Kind regards,

Tice Kralt
@travelingtice`
	const { MessageId } = await send(
		email,
		'welcome',
		"One last step before you are subscribed to Tice's newsletter!",
		text,
		'<div style="font:17px/1.65 Arial,sans-serif;max-width:560px;margin:auto">' +
			text.replaceAll('\n', '<br>').replace('YES', '<strong>YES</strong>') +
			'</div>'
	)
	await update(
		key,
		'SET welcome=:id',
		{ ':id': MessageId, ':token': token },
		'token=:token'
	)
	// Only signal a first successful welcome, never a resend.
	return !old?.welcome
}

async function pushDevices({ action, subscription }) {
	if (action === 'list') {
		const devices = []
		for await (const row of rows('push')) {
			if (row.subscription) devices.push(row.subscription)
		}
		return {
			statusCode: 200,
			headers: {
				'content-type': 'application/json',
				'cache-control': 'no-store'
			},
			body: JSON.stringify(devices)
		}
	}
	if (typeof subscription?.endpoint !== 'string') return { statusCode: 400 }
	const key = {
		pk: 'push',
		sk: createHash('sha256').update(subscription.endpoint).digest('hex')
	}
	if (action === 'save') await put({ ...key, subscription })
	else if (action === 'remove') await put({ ...key, expires: now() + 3600 })
	else return { statusCode: 400 }
	return { statusCode: 204 }
}
async function confirm({ email, id }) {
	const key = reader(email === OWNER ? inbox : email)
	let pending = await get(key)
	if (email === OWNER && pending?.welcome !== id)
		pending = await get(reader(email))
	if (
		!pending ||
		pending.phase !== 'pending' ||
		pending.welcome !== id ||
		pending.expires <= now()
	)
		return
	await update(
		reader(pending.sk),
		'SET phase=:active, confirmed=:at REMOVE expires',
		{ ':active': 'active', ':at': now(), ':id': id, ':pending': 'pending' },
		'phase=:pending AND welcome=:id'
	)
}
async function feedback(event) {
	const { mail, eventType: type } = event
	const issue = mail.tags.issue[0]
	const email = mail.destination[0].toLowerCase()
	await put({ pk: 'stats:' + issue, sk: type + ':' + mail.messageId })
	if (
		type === 'Complaint' ||
		(type === 'Bounce' && event.bounce.bounceType === 'Permanent')
	) {
		await update(
			reader(email),
			'SET phase=:s, reason=:r, stopped=:at REMOVE expires',
			{ ':s': 'suppressed', ':r': type, ':at': now() }
		)
	}
}
async function stats(issue) {
	const result = {
		Send: 0,
		Delivery: 0,
		Open: 0,
		Click: 0,
		Complaint: 0,
		Bounce: 0,
		Reject: 0
	}
	for await (const { sk } of rows('stats:' + issue)) {
		const type = sk.split(':')[0]
		result[type] = (result[type] || 0) + 1
	}
	for (const k of ['Open', 'Click', 'Complaint'])
		result[k + 'Rate'] = result.Delivery
			? (((result[k] || 0) * 100) / result.Delivery).toFixed(2) + '%'
			: null
	return result
}
// The dashboard key only exposes audience fields and aggregate metrics.
async function dashboard(data) {
	if (data.action === 'attempt') {
		const bucket = Math.floor(now() / 900)
		const count = await update(
			{
				pk: 'limit',
				sk:
					'login:' +
					bucket +
					':' +
					createHash('sha256').update(data.ip).digest('hex')
			},
			'SET expires=:ttl ADD hits :one',
			{ ':ttl': now() + 1800, ':one': 1 }
		)
		return { statusCode: count.Attributes.hits <= 10 ? 204 : 429 }
	}
	const readers = []
	for await (const {
		sk,
		phase,
		requested,
		confirmed,
		stopped,
		expires
	} of rows('reader')) {
		if (phase === 'pending' && expires <= now()) continue
		readers.push({ email: sk, phase, requested, confirmed, stopped })
	}
	return {
		statusCode: 200,
		headers: {
			'content-type': 'application/json',
			'cache-control': 'private, no-store'
		},
		body: JSON.stringify({
			readers,
			welcome: await stats('welcome'),
			asOf: Date.now()
		})
	}
}
async function unsubscribe(token) {
	const link = await get({ pk: 'stop', sk: token })
	if (link)
		await update(
			reader(link.email),
			'SET phase=:u, stopped=:at',
			{ ':u': 'unsubscribed', ':at': now(), ':t': token, ':a': 'active' },
			'token=:t AND phase=:a'
		)
}
const ok = { statusCode: 200, body: 'ok' }
exports.handler = async (event) => {
	if (event.Records) {
		for (const record of event.Records)
			await feedback(JSON.parse(record.Sns.Message))
		return
	}
	if (!event.requestContext) {
		if (event.action === 'counts') {
			const counts = { pending: 0, active: 0, suppressed: 0, unsubscribed: 0 }
			for await (const row of rows('reader')) counts[row.phase]++
			return counts
		}
		if (event.action === 'stats') return stats(event.issue)
		if (event.action === 'status')
			return (await get(reader(event.email)))?.phase || 'missing'
		if (event.action === 'send') return publish(event)
		throw Error('Unknown action')
	}
	const path = event.rawPath
	if (event.requestContext.http.method !== 'POST') return { statusCode: 405 }
	try {
		// Mailbox providers POST without a browser Origin. Keep site CSRF checks intact.
		const direct = path.match(/^\/oneclick\/([a-f0-9-]{36})$/)
		if (direct) {
			await unsubscribe(direct[1])
			return ok
		}
		const data = JSON.parse(event.body || '{}')
		if (
			path === '/push' &&
			process.env.PUSH_KEY &&
			event.headers.authorization === process.env.PUSH_KEY
		)
			return await pushDevices(data)
		if (
			path === '/dashboard' &&
			process.env.READ_KEY &&
			event.headers.authorization === process.env.READ_KEY
		)
			return await dashboard(data)
		if (
			path === '/signup' &&
			SIGNUP &&
			event.headers.authorization === SIGNUP
		) {
			if (
				typeof data.email !== 'string' ||
				data.email.length > 254 ||
				!/^[A-Za-z0-9._%+~-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/.test(data.email)
			)
				return { statusCode: 400 }
			if (await signup(data.email.toLowerCase(), data.ip))
				return { ...ok, headers: { 'x-new-signup': '1' } }
		} else if (
			path === '/reply' &&
			REPLY &&
			event.headers.authorization === REPLY
		) {
			await confirm(data)
		} else if (
			path === '/unsubscribe' &&
			typeof data.token === 'string' &&
			/^[a-f0-9-]{36}$/.test(data.token)
		) {
			await unsubscribe(data.token)
		} else return { statusCode: 403 }
		return ok
	} catch (error) {
		if (error.name === 'ConditionalCheckFailedException') return ok
		console.error(
			error.name,
			error.name === 'ValidationException' ? error.message : ''
		)
		return { statusCode: 503 }
	}
}

async function publish({
	issue,
	subject,
	html,
	text,
	approve,
	preview,
	cursor
}) {
	if (
		!/^[a-z0-9_-]{1,48}$/.test(issue) ||
		issue === 'welcome' ||
		issue.startsWith('test-') ||
		!subject ||
		!html.includes('{{unsubscribe}}') ||
		!text.includes('{{unsubscribe}}')
	)
		throw Error('Missing issue or unsubscribe placeholder')
	const hash = createHash('sha256')
		.update(JSON.stringify([issue, subject, html, text]))
		.digest('hex')
	if (preview === true) {
		await send(
			inbox,
			'test-' + issue,
			'[Preview] ' + subject,
			text.replaceAll('{{unsubscribe}}', '(preview)'),
			html.replaceAll('{{unsubscribe}}', 'https://ticekralt.com')
		)
		return { hash }
	}
	if (!process.env.ONE_CLICK) throw Error('Missing one-click endpoint')
	if (approve !== hash) throw Error('Approval does not match issue')
	const campaign = await update(
		{ pk: 'issue', sk: issue },
		'SET digest=:hash, cutoff=if_not_exists(cutoff,:time)',
		{ ':hash': hash, ':time': now() },
		'attribute_not_exists(pk) OR digest=:hash'
	)
	let sent = 0,
		scanned = 0
	for await (const row of rows('reader', cursor ? reader(cursor) : undefined)) {
		if (row.phase !== 'active' || row.confirmed > campaign.Attributes.cutoff)
			continue
		if (sent === 10 || scanned >= 100) return { sent, more: true, cursor }
		cursor = row.sk
		scanned++
		const key = { pk: 'sent:' + issue, sk: row.sk }
		const previous = await get(key)
		if (previous) {
			if (!previous.messageId)
				throw Error('Unresolved prior send. Reconcile before resuming.')
			continue
		}
		const current = await get(reader(row.sk))
		if (current?.phase !== 'active' || current.token !== row.token) continue
		await put({ pk: 'stop', sk: row.token, email: row.sk })
		await put({ ...key, claimed: now() }, 'attribute_not_exists(pk)')
		const url = 'https://ticekralt.com/newsletter/unsubscribe/' + row.token
		const result = await send(
			row.sk,
			issue,
			subject,
			text.replaceAll('{{unsubscribe}}', url),
			html.replaceAll('{{unsubscribe}}', url),
			[
				{
					Name: 'List-Unsubscribe',
					Value: '<' + process.env.ONE_CLICK + 'oneclick/' + row.token + '>'
				},
				{ Name: 'List-Unsubscribe-Post', Value: 'List-Unsubscribe=One-Click' }
			]
		)
		await update(key, 'SET messageId=:id', { ':id': result.MessageId })
		sent++
		await new Promise((resolve) => setTimeout(resolve, 125))
	}
	return { sent, more: false }
}
