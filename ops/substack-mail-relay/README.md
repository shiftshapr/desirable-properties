# Substack mail relay

A Cloudflare Worker that lets Daveed reply to a Substack summary email and have Claude act on the reply within seconds.

```
scheduled task ──POST /send──▶ Worker ──email──▶ daveed@bridgit.io (Zoho)
                                                   │ Daveed hits Reply
                                                   ▼
             substack@reply.shiftshapr.com ──Email Routing──▶ Worker
                                                   │ owner + DKIM/DMARC check
                                                   ▼
             POST api.anthropic.com/v1/claude_code/routines/<trig>/fire  { text: reply + quoted summary }
                                                   ▼
             "Substack reply" scheduled task runs the skill's reply handling
             and confirms through POST /send (threaded under Daveed's reply)
```

- Summaries arrive **from** `Claude (Substack) <substack@reply.shiftshapr.com>`, **to** `daveed@bridgit.io`, with **Reply-To** `substack@reply.shiftshapr.com`.
- The Worker sends to one address only (`send_email` binding locked to `daveed@bridgit.io`), whatever a caller passes.
- Inbound mail is accepted only from `daveed@bridgit.io` with DKIM or DMARC pass for `bridgit.io`. Anything else is rejected at SMTP time.
- If starting the task fails, the reply bounces with the HTTP status, so a lost reply is never silent.
- Nothing here touches the `bridgit.io` apex MX, so Zoho keeps working.

## Setup (one time)

1. **Cloudflare → Email Routing → shiftshapr.com → Settings → Subdomains.** Add the subdomain `reply` (shiftshapr.com already uses Email Routing; bridgit.io is not on Cloudflare and its MX must stay with Zoho). Cloudflare adds the subdomain's MX and SPF TXT records itself (they show on the page before you confirm). The apex records stay as they are.
2. **Destination address.** Under Email Routing → Destination addresses, add `daveed@bridgit.io` and click the verification link Cloudflare emails to it. The Worker can only send to a verified address.
3. **Deploy the Worker** (from this folder): `npm ci && npx wrangler deploy`.
4. **Secrets.** `npx wrangler secret put SEND_TOKEN` (a long random string; the tasks send it on `/send`) and, after step 6, `npx wrangler secret put ROUTINE_TOKEN`.
5. **Routing rule.** Email Routing → Routing rules → Custom address `substack@reply.shiftshapr.com` → action *Send to a Worker* → `substack-mail-relay`.
6. **Reply task.** The "Substack reply (email)" scheduled task exists (`trig_01Vohwi2d3Wx7zMNmuQFH2m3`, prompt in [TASKS.md](TASKS.md)). Open it at claude.ai/code/routines → Edit → Trigger **+** → **API** → **Generate token**. Put the token in `ROUTINE_TOKEN`.
7. **HTTP endpoint for /send.** Workers → substack-mail-relay → Settings → Domains & Routes → add custom domain `relay.shiftshapr.com` (or use the workers.dev URL).
8. **Cloud environment for the Substack tasks.** Allow host `relay.shiftshapr.com`, and add a Network secret for it that sends `Authorization: Bearer <SEND_TOKEN>`.
9. **Point the summaries at the relay.** Update the Substack task prompts and the skill as in [TASKS.md](TASKS.md).

## Test

```
npm test                                  # unit + Worker tests (cloudflare:email stubbed)
curl -X POST https://relay.shiftshapr.com/send \
  -H "authorization: Bearer $SEND_TOKEN" -H 'content-type: application/json' \
  -d '{"subject":"Relay test","text":"Reply to this with: test only, do nothing"}'
```

Reply to the test email, then check `npx wrangler tail` for `fired session_…`. If it logs `rejected: not DKIM/DMARC authenticated`, the log line shows the Authentication-Results headers Cloudflare added; adjust `isAuthenticatedFrom` to match them.

## Limits

- The fire API allows 30 fires per hour per task and 100 per hour per account. Each fire is a new session, billed to the Claude subscription.
- No idempotency key: a resent reply starts a second run. The reply task records handled `Message-ID`s in the tracker's Run log and skips repeats.
