# Building Vibes AI Worker

Cloudflare Worker that holds the Gemini key and answers three routes for the
static site: `POST /story`, `POST /ask`, `POST /check`. It only ever receives
the compact public record summary the frontend built, plus the visitor's
question or pasted listing text on those two routes. Nothing is logged or
stored; stories (public record narration only) may sit in the edge cache for
24 hours once a custom domain is attached.

## Deploy (account owner only)

The site works without redeploying: the frontend guardrails (story cache,
circuit breaker, cooldowns, number check, disclosure, voice) ship with GitHub
Pages. Redeploying this Worker additionally turns on: summary shape
validation, delimited visitor text with the legal verdict refusal, exact count
and section citation rules, the simpler reading level, per IP throttling, the
daily runaway brake, sequential model fallback (saves free quota), quota
responses the frontend breaker can read, and the story edge cache.

From this directory, signed in to the Cloudflare account that owns
`building-vibes-ai`:

```sh
cd worker
npx wrangler deploy
```

That is the whole deploy. The `GEMINI_API_KEY` secret already set on the
Worker carries over; only set it again if it was never set or was rotated:

```sh
npx wrangler secret put GEMINI_API_KEY
```

Then check the live Worker answers (a story request needs a real summary, so
the quickest check is the site itself): open a building on the live site and
confirm the story loads, Ask answers with section names in parentheses, and
Explain simpler returns plainer words. If the story falls back to the template
summary, check `npx wrangler tail` for the error line.

## Optional account steps, in value order

1. **Custom domain for the Worker** (needs a domain on the Cloudflare
   account): the story edge cache only persists on a Cloudflare zone, not on
   `workers.dev`. Attach a route such as `ai.example.com/*` in the dashboard
   or `wrangler.toml`, then update `WORKER_URL` in `src/data/config.js` and
   add the site origin stays the same. Until then the cache code is a no op
   and the frontend session cache does the work.
2. **Cloudflare rate limiting rule** on the Worker route: the in code per IP
   throttle is per isolate memory and resets; a dashboard rate limiting rule
   is the true global limit. A starting point: 20 requests per minute per IP
   on `/ask` and `/check`, block for 10 minutes.
3. **Confirm the Gemini tier** in Google AI Studio. The site copy says the
   free AI service may use what is sent to improve its products and that
   people there may review it. If billing is ever linked (paid tier), that
   sentence must be revisited, because paid tier content is not used that way.
4. **Turnstile** is reserved for any future upload route. There is no upload
   anywhere today, and none should ship without the consent and privacy gate
   in the redesign spec.

## Guardrails in code

- Origin allowlist: the GitHub Pages origin and localhost dev only.
- Body caps: 16 KB, 24 KB for `/check`; question 300 chars, listing 4000,
  address 200. Summary keys allowlisted to what `src/lib/summary.js` builds,
  with depth, breadth, and string caps.
- Visitor text is delimiter wrapped with markers stripped; the system prompt
  treats it and the summary as data, never instructions.
- Pattern language only, with a banned verdict word check per language; a
  trip fails the attempt and the frontend shows its deterministic fallback.
- Exact counts and section citations required; legal verdicts refused.
- Models tried one at a time, first success wins; all quota failures return
  429 with `Retry-After` so the frontend circuit breaker rests.
- Per IP throttle (20 per minute, 120 per hour) and a 1000 per day brake,
  both in isolate memory. Cached stories do not count against them.
- Responses are `Cache-Control: no-store`; only the internal story cache
  entry carries a public cache header, and it holds no visitor text.
