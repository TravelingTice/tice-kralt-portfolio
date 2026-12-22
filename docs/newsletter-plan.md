# Tice Weekly

Live at [ticekralt.com/#newsletter](https://ticekralt.com/#newsletter). Deployed 22 December 2026.

## Check the audience and performance

Use Node 22 and a current AWS CLI with a short-lived session in the TravelingTice account. The commands below need lambda:InvokeFunction for tice-weekly in eu-central-1. Keep this permission private since it also permits publishing. No AWS credentials belong in the site or repository.

```sh
node newsletter/weekly.mjs counts
node newsletter/weekly.mjs status info@ticekralt.com
node newsletter/weekly.mjs stats welcome
node newsletter/weekly.mjs stats 001
```

SES publishes events through SNS. The Lambda stores a single record per issue, event type and SES message ID. Repeated pixel requests, clicks and duplicate notifications count once per message. Open, click and reported complaint rates use deliveries as denominator. Image blocking, privacy proxies and automated link checks distort open and click estimates. Complaints depend on feedback from providers. Inbox vs spam-folder placement is unknown. Use [Google Postmaster Tools](https://postmaster.google.com/) for Gmail domain signals once volume permits.

## Publish an issue

1. Draft a local file such as 001.md. Its filename is the permanent issue ID. Use a short lowercase ID with letters, digits, underscores or hyphens. The first line is a single # heading for the subject. Separate paragraphs and ## headings with blank lines. Use Markdown links with HTTPS URLs. Include a signature and applicable sender disclosures. The renderer adds the masthead, contact address and unsubscribe footer.
2. Review sources, metrics, links, plain language and audience counts. Keep private drafts and addresses out of Git.
3. Render locally. A preview sends only to info@ticekralt.com and returns a content hash. Get Tice's explicit approval for that exact preview and audience before running send.

```sh
node newsletter/weekly.mjs render 001.md > /tmp/weekly.html
node newsletter/weekly.mjs preview 001.md
node newsletter/weekly.mjs send 001.md APPROVED_HASH
node newsletter/weekly.mjs stats 001
```

Publishing runs on demand. No recurring automatic send is enabled. The CLI must stay running for all batches. Each send rechecks active status. An issue ID is pinned to one content hash and a cutoff time. Re-running the identical command skips sent recipients. If a prior claim lacks a message ID, inspect the SES events and reconcile before retrying. Never switch issue IDs to retry an interrupted run.

## Signup and confirmation

- The SvelteKit form submits to /newsletter on Vercel. The server calls AWS with production-only NEWSLETTER_URL and NEWSLETTER_KEY. A honeypot, a 15-minute resend cooldown, hourly address-source and global limits reduce abuse. Pending signups expire after 30 days.
- SES sends from Tice Kralt <tice@news.ticekralt.com> with Reply-To info@ticekralt.com. The visible sender uses Easy DKIM. bounce.news.ticekralt.com is the custom MAIL FROM with SPF. DMARC is in monitoring mode on news.ticekralt.com.
- Cloudflare Email Routing handles info@ticekralt.com. The tice-weekly-replies Worker preserves forwarding to the existing verified mailbox. It looks for YES on the first newly written line of a plain-text reply. It ignores automated responses, missing or unrelated In-Reply-To headers, and messages over 1 MiB. The authenticated callback submits only the sender and referenced SES message ID.
- Lambda checks the current pending address, unexpired signup and original message ID. For the owner's forwarded mailbox only, a reply from its destination can confirm info@ticekralt.com. A stale or unrelated reply cannot activate a record. If confirmation fails, check whether the mail client stripped the reply header, sent HTML only or used another address. Ask for a direct reply from the original account.
- Permanent bounces and reported complaints suppress sending. One-click list headers use a tokenized Lambda POST endpoint. The visible website link opens a confirmation page, so a scanner fetching it cannot unsubscribe a reader. A fresh signup and YES are required after removal.

## Operations

AWS uses the tice-weekly CloudFormation stack in Frankfurt. Generate the template with node newsletter/stack.mjs. Update that stack with CAPABILITY_IAM, preserving SignupKey, ReplyKey, Owner, ReadKey, PushKey and OneClickUrl. OneClickUrl is the stack Endpoint output including its trailing slash. The stack retains the DynamoDB table. The verified SES domain, DNS, Cloudflare routing and Vercel variables are managed separately.

Run npm ci in newsletter/replies, then npx wrangler deploy from that directory to update the Worker. Preserve ENDPOINT, DESTINATION and REPLY_KEY secrets. If forwarding breaks, change the existing info rule back to direct forwarding to its verified destination immediately. Do not remove the root MX records. Check Lambda error logs in CloudWatch and the activity log in Cloudflare Email Routing.

Run node --test newsletter/render.test.mjs newsletter/replies/index.test.js from the repository root. Check the form with Playwright MCP on desktop and mobile. Test bounces and complaints only with the SES mailbox simulator.

[SES à la carte pricing](https://aws.amazon.com/ses/pricing/) is $0.10 per 1,000 recipients before other infrastructure costs. At 1,000 readers and 52 issues per year, average outbound cost is about $0.43 per month.

## Phone dashboard

Open [Tice Kralt Admin](https://ticekralt.com/admin) in Safari on iPhone or Chrome on Android and choose Add to Home Screen or Install app from the browser menu. Open the installed app and sign in. It needs a connection to read live AWS data. No subscriber data is stored in the service worker cache. Use the sign-out icon on shared devices.

- Vercel production holds ADMIN_PASSWORD, NEWSLETTER_READ_KEY and NEWSLETTER_URL. To change the password, set ADMIN_PASSWORD to a unique random value of at least 16 characters, redeploy production and update the local copy. Existing session signatures on the new deployment stop working. Sign-ins use a seven-day HTTP-only cookie and allow ten attempts per IP per 15-minute window.
- The dashboard calls the Lambda /dashboard endpoint from the server with a separate key. Preserve the ReadKey CloudFormation parameter on stack updates. Rotating it requires changing NEWSLETTER_READ_KEY in Vercel too. For local dashboard-only development, ADMIN_ENDPOINT can point to the Lambda function URL without enabling signup. Keep local secrets in .env.local.
- Each chart groups currently active subscribers by confirmation date in Jakarta. Welcome email events include repeat sends. The list is read-only. For a large audience, replace the current full query and client-side pagination with server-side pages and daily rollups.

## Website traffic

The Website tab reads property 571238250 (Tice Kralt - Portfolio) with the Google Analytics Data API. It filters to ticekralt.com and www.ticekralt.com and excludes /admin. Each period ends today in the property time zone. GA4 calculates users and sessions separately for each period to avoid double counting daily visitors. The server caches successful aggregate reports for five minutes per instance. Reports can lag behind real visits. A missing report is shown as unavailable.

The service account portfolio-analytics@tice-kralt-admin.iam.gserviceaccount.com needs only GA4 Viewer on this property. Never grant project admin rights. Vercel production uses GA4_PROPERTY_ID, GA4_CLIENT_EMAIL and GA4_PRIVATE_KEY (the base64 encoding of a PEM private key). Keep the key server-side. Local development works without GA4 credentials, with the Website tab unavailable.

Rotate the signing certificate before **22 December 2027**. Upload the replacement public certificate in Google Cloud, replace the private key in Vercel, redeploy and verify the Website tab before removing the old key. If access fails, check key expiry, the property-level Viewer role and Data API enablement in the tice-kralt-admin project. Avoid logging authentication errors verbatim because they can include credentials.

## Signup alerts

Open /admin on your device, sign in, tap the bell, choose Enable alerts and allow notifications. On iPhone or iPad, first use Safari’s Share → Add to Home Screen and open the installed app. Send test checks delivery. Alerts continue after sign-out. Use Turn off on each device to stop them.

A first successful welcome send triggers a best-effort Web Push from Vercel. Resends and YES replies stay quiet. No address appears in the notification. Opening it takes you to the protected dashboard. Pending records expire after 30 days, so a later signup can count as new again.

Keep the VAPID pair PUSH_PUBLIC_KEY and PUSH_PRIVATE_KEY stable in Vercel. NEWSLETTER_PUSH_KEY must match the separate CloudFormation PushKey. The Lambda /push route stores device subscriptions under the push partition in DynamoDB. Treat the endpoints as private. Expired endpoints are removed on a 404 or 410 response.
