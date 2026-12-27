# Owner replies: reply to a job email, Claude acts on it

Box jobs (box #1 `~/owner-reminders`, the `notify-owner-remote.js` reports, any "needs your yes" email) used to
send from `notifications@canopi.live`, which has no mailbox, so Daveed's replies bounced. Now:

```
box job ── owner-mail.js ──POST /jobs/send──▶ relay Worker ──▶ daveed@bridgit.io
                                                From / Reply-To claude@reply.shiftshapr.com
Daveed replies ──▶ claude@reply.shiftshapr.com ──Email Routing──▶ relay Worker (owner + DKIM check)
                                                 ▼ queued in KV under job:
box #2 owner-replies.timer (5 min) ── GET /jobs/inbox ──▶ ~/owner-replies/queue/
   ── "Got it" email ── claude -p (prompt.md + reply) ── report email, same thread
```

- Only mail from `daveed@bridgit.io` that passes DKIM/DMARC for bridgit.io is accepted; anything else bounces at SMTP.
- Every reply ends with an email back: the report, or a failure notice after two tries.
- `prompt.md` holds the rules for the unattended run (PRs into staging only, irreversible steps only when the reply
  names them, never daveroom@gmail.com).
- Every mail sent through the relay is saved in `~/owner-replies/sent/` by its Message-ID (kept 180 days). When a
  reply's In-Reply-To matches one, the run gets that mail as an "ORIGINAL JOB EMAIL" section, so Daveed can cut the
  quoted text. Forwards don't match and run on their quoted text. Only mails sent from box #2 are saved there.
- If the relay is down, `owner-mail.js` falls back to Canopi's Resend sender with `Reply-To: claude@reply.shiftshapr.com`.

## Install (box #2)

```
mkdir -p ~/owner-replies ~/.config/owner-replies
cp owner-replies.js owner-mail.js send-cli.js prompt.md ~/owner-replies/
printf 'JOBS_TOKEN=%s\n' "<token>" > ~/.config/owner-replies/env && chmod 600 ~/.config/owner-replies/env
cp owner-replies.service owner-replies.timer ~/.config/systemd/user/
systemctl --user daemon-reload && systemctl --user enable --now owner-replies.timer
node ~/owner-replies/owner-replies.js --dry-run
```

Box #1 senders: copy `owner-mail.js` to `~/owner-replies/` with the same env file, and have
`~/owner-reminders/owner-reminders.js` and `notify-owner-remote.js` call `sendOwnerMail`.

The relay needs `JOBS_TOKEN` (`wrangler secret put JOBS_TOKEN`) and an Email Routing rule
`claude@reply.shiftshapr.com -> Worker substack-mail-relay`.

## Test

`node --test test/owner-replies.test.js`
