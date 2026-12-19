# dp-ops-agent (box2)

Lets cloud Claude threads check and rerun box2's DP jobs without the MacBook. The only route in is:
`relay.shiftshapr.com/ops/*` (relay Worker, bearer SEND_TOKEN) → Workers VPC service `dp-ops-agent`
(01a27649-d363-7653-a44f-e14e1f81bae0) → private Cloudflare Tunnel `dp-ops-box2` (8e50e34d-98ff-488c-a5f7-fa18750b4bdb,
no public hostname) → this agent on box2 `127.0.0.1:8787` (OPS_AGENT_TOKEN).

| Call | What it does |
|---|---|
| `GET /ops/status` | `systemctl --user list-timers` + last result of each job in `JOBS` |
| `GET /ops/logs/<job>?lines=N` | `journalctl --user -u <unit>`, N ≤ 300 |
| `POST /ops/run/<job>` | `systemctl --user start <unit>.service`, allowlisted units only |
| `GET /ops/file?path=P` | read-only, under `~/handoff/`, .json/.md/.log/.txt, ≤ 200 KB, no symlink escape |
| `GET /ops/site?path=P` | GET `https://desirableproperties.org/P`, only `/api/*` and `/roundups/*` |

No arbitrary commands. Every call is appended to `~/handoff/ops-agent/audit.log`. Tests: `npm test`.

## Live setup (14 Dec 2026)

- box2: `~/handoff/ops-agent/agent.js`, unit `dp-ops-agent.service`, secret `~/.config/dp-ops-agent/env` (600).
- box2: `~/.local/bin/cloudflared`, unit `dp-ops-tunnel.service`, run token `~/.config/dp-ops-tunnel/env` (600).
- Cloudflare: tunnel `dp-ops-box2` and VPC service `dp-ops-agent` (created with wrangler); relay Worker binding
  `OPS_VPC` and secret `OPS_AGENT_TOKEN`. No DNS record, no public hostname, so no Access app is needed.
- Check: `curl -H "authorization: Bearer $SEND_TOKEN" https://relay.shiftshapr.com/ops/status` → timers; without → 401.

Rollback: `systemctl --user disable --now dp-ops-tunnel dp-ops-agent`; `wrangler vpc service delete` and
`wrangler tunnel delete dp-ops-box2`; remove the `[[vpc_services]]` block and redeploy (the route then answers 503).
