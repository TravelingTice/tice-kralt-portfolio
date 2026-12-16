export async function linkedinFollowers(token) {
	const response = await fetch(
		'https://api.linkedin.com/rest/memberFollowersCount?q=me',
		{
			headers: {
				Authorization: `Bearer ${token}`,
				'LinkedIn-Version': '202609',
				'X-Restli-Protocol-Version': '2.0.0'
			},
			redirect: 'error',
			signal: AbortSignal.timeout(10000)
		}
	)
	if (!response.ok) throw new Error(`LinkedIn API returned ${response.status}`)
	const n = (await response.json()).elements?.[0]?.memberFollowersCount
	if (!Number.isSafeInteger(n) || n <= 0)
		throw new Error('Invalid LinkedIn follower count')
	return n
}
