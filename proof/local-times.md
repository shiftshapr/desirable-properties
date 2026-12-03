# Session pad times in the reader's own time zone

Owner request, 3 Dec 2026: every time on a session pad shows in the browser's local time, with the zone named.

## How

- `challenge-site/src/lib/local-time.ts`: `formatLocal` (an instant in a zone, zone named) and `localizeSegments`, which
  finds Pacific times already written into sentences (phase notes, banners, the phase pill, session data) and checks
  each against its weekday and UTC time before replacing it. A time that does not check out is left as written.
- `challenge-site/src/components/time/LocalTime.tsx`: `LocalTime`, `LocalRange`, `LocalText`. Server render and
  hydration show the old Pacific + UTC text (no hydration mismatch); the browser then shows local time, with the
  Pacific + UTC text as the tooltip. 12- or 24-hour clock follows the browser's locale.

## Test

`cd challenge-site && node --experimental-strip-types --import ./scripts/ts-alias-hooks.mjs --test scripts/local-time.test.mjs`
→ 7 pass, 0 fail. Also passing: current-session (15), council-screening (13), next-session-proposals (9), book-club (5),
meeting-pads (9), no-em-dash-user-copy (1). `tsc --noEmit` clean; eslint clean on changed files.

## Browser proof (next dev, Playwright with an emulated zone)

`/events/listening-2026-11-30`, no hydration errors in any zone:

| Zone | Shown |
|---|---|
| Europe/Berlin (de-DE) | "Held Mon 30 Nov, 19:04–20:32 GMT+1", "screening the draft ballot until Fri 4 Dec, 05:40 GMT+1" |
| America/New_York | "Monday 30 November, 1:04 PM–2:32 PM EST", "Thu 3 Dec, 11:40 PM EST" |
| Asia/Tokyo (ja-JP) | "Tuesday 1 December, 03:04–04:32 GMT+9", "Fri 4 Dec, 13:40 GMT+9" |

Europe/London: `/` "Monday 7 December, 18:00 GMT"; `/ballots` "Friday 4 December, 04:40 GMT"; `/pads/book-club`
"Monday 30 November, 18:00 GMT"; `/events/listening-2026-11-23` local throughout.

Screenshot: `proof/local-times-phase-berlin.png`.

Left as written: offsets into the recording ("starts at about 10:04 a.m. PT", "11:02 PT, about 00:58:07"), which name
no date and point into the transcript, and the recurring "Monday sessions start at 10:00 a.m. Pacific" on /roundups.
