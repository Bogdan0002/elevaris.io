# Requests by email, without a CRM

A request is saved first, together with one email job. Then the email goes to the mailbox the company confirmed. A CRM is an extra that nobody needs.

## Once for the server

1. A Resend account, and a sending domain verified there with the DNS records Resend shows. Use a separate name like `requests.example.com`, so nothing changes for existing email.
2. Settings in Vercel. Names only, the values never go into git:

| Name | Value |
| --- | --- |
| `FENCE_EMAIL_KEY` | API key that may only send |
| `FENCE_EMAIL_FROM` | Sender on the verified domain, like `Fence requests <requests@...>` |
| `FENCE_EMAIL_WEBHOOK_SECRET` | From Resend → Webhooks → new endpoint `https://www.elevaris.app/api/fence/mail-events` with delivered, delayed, bounced, complained and failed |
| `CRON_SECRET` | A long random word for the timer |
| `FENCE_DELIVERY` | `on`. The main switch, set it last |
| `FENCE_CHANNELS` | Leave it out. Then only the email to the company is sent, and no CRM, webhook or email to the homeowner |

3. A timer. It tries waiting emails again and deletes requests that are past their time. Something has to call it, `vercel.json` has none:
   - Vercel Cron: add `{ "crons": [{ "path": "/api/fence/deliver", "schedule": "*/10 * * * *" }] }`. The Hobby plan only runs once a day, which is too rare. Vercel sends `CRON_SECRET` by itself.
   - Or any scheduler that runs `node scripts/fence-deliver.mjs` with `FENCE_SITE_URL` and `CRON_SECRET`. It ends with 2 when something needs a person, so the scheduler can raise an alarm.

Without the secret the address answers 401.

## Once for each company

1. Ops → the company → "Settings" → "Delivery" → their mailbox. "Preview the email and run a test" shows the real template and sends nothing.
2. "Setup and links" → "Send a code". They read it to you, you type it in. Until then nothing goes there.
3. "Mode: Live", then "Publish". Ops refuses while something that is needed is missing, and says what.

## What the states mean

| In Ops | Meaning |
| --- | --- |
| Queued, Held back | Saved, not sent. The reason stands next to it |
| Accepted by the email service | They took it. Not yet proof that it arrived |
| Delivered | Their mail server took it, reported by Resend |
| Bounced, Failed | It did not arrive. Correct the mailbox, then "Send again" |
| Unclear | No answer came back. Automatic tries carry the same key, so Resend drops a second copy for 24 hours |

The homeowner reads "Request received" and never that an email was delivered.

Requests that wait from before sending was switched on do not go out in one go. Look at them and send the ones that still matter one by one.

## Privacy

- Links in the email open one request without a login, end after 30 days and can be switched off in Ops. They hold a random word and nothing about the person.
- Requests are deleted after the number of days in Ops, from 7 days to 3 years, once the timer runs.
- Nobody gets follow-up marketing. The box for offers in the form is empty by default, and nothing sends any today.

## Try it on this computer

```
node scripts/fence-db.mjs start
node scripts/fence-db.mjs app 3241        # Ops on 3241, a test mailbox on 3243, password from: node scripts/fence-db.mjs env
node scripts/fence-standalone-check.mjs   # company, code, request, email, bounce, outage, statistics, own address
node scripts/fence-hosts-check.mjs        # two companies behind two addresses
node scripts/fence-migrate-check.mjs      # 010 on a new and on an existing database, and taken back
node scripts/fence-db.mjs deliver         # one run of the timer
```

No email leaves the computer. This does not prove that a real key or a real mailbox works.