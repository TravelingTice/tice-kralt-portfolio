const escape = (value) =>
	value
		.replaceAll('&', '&amp;')
		.replaceAll('<', '&lt;')
		.replaceAll('>', '&gt;')
		.replaceAll('"', '&quot;')
export function render(issue, markdown) {
	const [title, ...lines] = markdown.trim().split(/\r?\n/)
	const subject = title.replace(/^# /, '').trim()
	const body = lines.join('\n').trim()
	if (
		!/^# /.test(title) ||
		!subject ||
		!body ||
		!/^[a-z0-9_-]{1,48}$/.test(issue)
	)
		throw Error('Use a lowercase issue ID, a # subject and a body')
	const paragraphs = body
		.split(/\n\s*\n/)
		.map((block) => {
			const safe = escape(block)
				.replace(
					/\[([^\]]+)\]\((https:\/\/[^\s)]+)\)/g,
					'<a href="$2" style="color:#17659f">$1</a>'
				)
				.replaceAll('\n', '<br>')
			return safe.startsWith('## ')
				? '<h2 style="font-size:21px">' + safe.slice(3) + '</h2>'
				: '<p style="margin:0 0 20px">' + safe + '</p>'
		})
		.join('')
	const html = `<!doctype html><html lang="en"><body style="margin:0;background:#f4f4f4">
 <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center">
 <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:white;text-align:left;color:#141414;font:17px/1.65 Arial,sans-serif">
 <tr><td style="background:#0a0a0a;color:#ededed;padding:24px 28px"><strong style="font:bold 36px Arial,sans-serif;letter-spacing:-1px">Tice</strong> <span style="font:14px monospace;color:#6cb4ee">WEEKLY / ${issue}</span></td></tr>
 <tr><td style="padding:28px"><h1 style="font-size:26px;line-height:1.2;margin:0 0 24px">${escape(subject)}</h1>${paragraphs}</td></tr>
 <tr><td style="padding:22px 28px;border-top:1px solid #ddd;color:#555;font-size:14px">Tice Kralt · info@ticekralt.com<br>You signed up at ticekralt.com. <a href="{{unsubscribe}}" ses:no-track style="color:#17659f">Unsubscribe</a></td></tr>
 </table></td></tr></table></body></html>`
	return {
		issue,
		subject,
		html,
		text:
			subject +
			'\n\n' +
			body.replace(/^## /gm, '') +
			'\n\nTice Kralt · info@ticekralt.com\nYou signed up at ticekralt.com. Unsubscribe: {{unsubscribe}}'
	}
}
