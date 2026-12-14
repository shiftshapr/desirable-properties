# dp-ops-agent (box2)

Lets cloud Claude threads check and rerun box2's DP jobs without the MacBook. The only route in is:
`relay.shiftshapr.com/ops/*` (relay Worker, bearer SEND_TOKEN) → Cloudflare Tunnel `ops-box2.shiftshapr.com`
(Cloudflare Access, service token) → this agent on `127.0.0.1:8787` (OPS_AGENT_TOKEN).

| Call | What it does |
|---|---|
| `GET /ops/status` | `systemctl --user list-timers` + last result of each job in `JOBS` |
| `GET /ops/logs/<job>?lines=N` | `journalctl --user -u <unit>`, N ≤ 300 |
| `POST /ops/run/<job>` | `systemctl --user start <unit>.service`, allowlisted units only |
| `GET /ops/file?path=P` | read-only, under `~/handoff/`, .json/.md/.log/.txt, ≤ 200 KB, no symlink escape |
| `GET /ops/site?path=P` | GET `https://desirableproperties.org/P`, only `/api/*` and `/roundups/*` |

No arbitrary commands. Every call is appended to `~/handoff/ops-agent/audit.log`. Tests: `npm test`.

## Going live (needs the owner's OK; nothing below is done by this PR)

1. box2: copy `agent.js` to `~/handoff/ops-agent/`, write `~/.config/dp-ops-agent/env` (mode 600) with
   `OPS_AGENT_TOKEN=<32+ random bytes>`, install `dp-ops-agent.service`, `systemctl --user enable --now dp-ops-agent`.
2. Cloudflare: create tunnel `dp-ops-box2` (cloudflared on box2, `--url http://127.0.0.1:8787`), public hostname
   `ops-box2.shiftshapr.com`; an Access application on that hostname allowing only a new service token.
3. Relay Worker: set `OPS_ORIGIN = "https://ops-box2.shiftshapr.com"` in wrangler.toml;
   `wrangler secret put OPS_AGENT_TOKEN`, `OPS_ACCESS_ID`, `OPS_ACCESS_SECRET`; `wrangler deploy`.
4. Check: `curl -H "authorization: Bearer $SEND_TOKEN" https://relay.shiftshapr.com/ops/status` → timers;
   without the header → 401.

Rollback: `systemctl --user disable --now dp-ops-agent`; delete the tunnel; unset OPS_ORIGIN and redeploy
(the route then answers 503).
