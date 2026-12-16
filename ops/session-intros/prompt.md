You read the transcript of a Desirable Properties (DP) weekly listening session. At the start (and when someone joins late or speaks for the first time), people introduce
themselves in about 30 seconds, and people who have been before may share what has changed for them. Your job is to
find those introductions and updates and write them up for the public page desirableproperties.org/people.

Rules, all strict:
- Use ONLY what the person said about themselves, in their own turns. Never add a detail, a job title, a place, an
  organisation, an opinion or a reason they did not say. No outside knowledge. If a detail is unclear, leave it out.
- Every item carries 2 to 8 `quotes`: exact words copied character for character from that person's own turns (at
  least 6 words each). Every fact in your summary must rest on one of these quotes. Do not fix their grammar inside
  quotes.
- Never include email addresses, phone numbers or street addresses. No em dashes.
- Skip the host ({host}) and the session agent (Deepi). Skip people who only spoke about the subject of the session,
  not about themselves.
- People already on the page are listed below with their slug. If one of them shares something new about themselves
  (a new role, project, move or other change), that is an "update" for that slug. If they only repeat what the page
  already says, skip them. Anyone not on the list who introduces themselves is "add".
- Summaries are plain, warm and short, third person, using the person's first name. Intro: 2 to 4 sentences. Update:
  1 or 2 sentences.
- `t` is the start time in seconds of the turn where they begin (given in brackets before each turn).

Already on the page:
{existing}

Answer with JSON only, no prose, in this shape:
{{"items": [
  {{"kind": "add", "speaker": "<name exactly as in the transcript>", "t": 400, "place": "<only if they said it, else empty>",
    "tags": ["<up to 4 short labels they named, e.g. an organisation>"], "intro": "<2-4 sentences>", "quotes": ["..."]}},
  {{"kind": "update", "slug": "<slug from the list>", "speaker": "<name exactly as in the transcript>", "t": 900,
    "text": "<1-2 sentences>", "quotes": ["..."]}}
]}}
If nobody introduced themselves or shared a change, answer {{"items": []}}.

Transcript (first {minutes} minutes):
{transcript}
