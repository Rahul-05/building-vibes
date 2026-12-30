# NYC Rent Hub — Design System

This project's own system, written from zero for this problem, audience, and
place. It is not a template for other projects, and no other project's look is
a template for this one.

## Who it serves

New York renters, many reading on a cheap phone, many in a second language,
often mid-decision: about to sign, being charged a fee, facing a renewal, or
waiting on a deposit. The design must feel **civic, trustworthy, and warm** —
a public service with a friendly face, not a startup landing page and not a
government form. Phone-first at 360px; laptop is secondary.

Hard rules that shape everything:

- **No face on the logo, ever.** The brand mark is one building, one lit
  window, one arch, two stoop steps. The mascot (Vibe) is quarantined to
  empty/help states — never the logo, never in the masthead, never stacked
  above search, never on crisis or severity surfaces.
- **No login, nothing stored about the visitor.** The only exceptions, stated
  in copy: the language preference, a URL the visitor copies (it contains the
  building/tool they checked), and a public-record AI summary cache.
- **Pattern language, never verdicts.** Flags are pattern matches in public
  records, not judgments. No safe/unsafe/avoid/good/bad-building words in any
  language, UI or AI. Disclaimers stay visible next to any summary.
- **Multilingual by default.** 41 languages, RTL included. Logical properties
  (`ms-/me-/ps-/pe-/start-/end-`) everywhere; no physical left/right in new
  code. Layouts must survive long translations at 360px.
- **Showcase, don't gate.** Every tool is visible and directly tappable from
  the landing atlas, grouped by renter journey. Long pages collapse behind
  honest headers (count + severity + caveat), never behind mystery meat.

## Brand: Windowlight (Dec 29, 2026)

**One lit window, one clear next step.** A renter at night, one window lit,
plain answer, one yellow button. Every surface passes the logo-hidden test:
deep ink type on warm paper, one yellow action, numbers big and exact.

Model: **Wise's discipline, transposed — not copied** (research:
`ui-brand-research.md`, audit: `ui-brand-audit.md` in the goal hidden files).
Wise is built for the same job — a stressed non-expert, in a second language,
on a phone, deciding about money under time pressure, trusting a
non-government service with no sign-in wall in front of the answer. What
transfers is discipline only: two owned colors, the loud color is the primary
action with dark ink text, heavy display type + neutral body, a simple mark
that inverts cleanly, rationed illustration, plain exact tone. Wise's lime +
forest becomes windowlight yellow + stoop ink (NYC taxi / lit-window yellow
is generic city vocabulary); Wise Sans + Inter becomes Archivo 800 + Inter;
the Fast Flag becomes a one-building stoop mark. Nothing of Wise's assets,
flag geometry, greens, name, or copy is used.

The Stoop Sheet UX spine survives underneath: GOV.UK/NHS civic clarity
(answer summary, accordion contract with Show/Hide words, summary-list facts,
flat evidence), a physical pressable ledge, Transit glanceable rows, Apple
grouped lists, JustFix plain language. Windowlight is the brand layer on top
of those contracts; it replaces the borrowed tokens (Nunito, Duolingo
Bee/Macaw/Cardinal/Fox hexes, rainbow tool identity, three-building logo,
skyline/sun/cloud backdrop) that kept the hybrid reading as borrowed parts.

## Casual Windowlight (Dec 29, 2026 — outranks skills, prompt pack)

Rahul's verdict on the visual pass: "very bad and harsh", button icons had
lost their meaning, dropdowns text-heavy. Diagnosis (audit
`ui-casual-audit.md`): five loudness systems stacked at once — ink band,
Archivo 800 everywhere, 2px borders, ledge shadows, uppercase eyebrows —
plus a 96px building on every tile with the meaningful icon shrunk to a
16px badge (13px on rows). **Casual = same brand, lower volume: warm
paper, soft edges, friendly weight for everything except the answer; the
icon — not the building — is the tool's face.** This section and the
tokens below outrank every skill; the casual prompt pack
(`ui-casual-prompts.md`, goal hidden files) is the working tone guide —
warm / soft / rounded / plain / human, like a helpful neighbour, never a
government form, bank, or analyst dashboard. Second-language friendly:
short sentences, common words, one idea per line, numerals, jargon
glossed in plain words, no idioms. Pictures before paragraphs; icons
always travel with words; one main thing per section; one yellow action.

Binding budgets (grep gates in acceptance):

- **Warm tokens:** canvas `#FAF6EC`, paper `#FFFDF7`, canvas-deep
  `#EFE7D3`; ink/windowlight/severity/link hexes unchanged (AA kept:
  ink/canvas 14.04:1, ink/70/canvas 5.54:1, ink/paper 14.90:1).
  `ink-soft #24344E` illustration fills only, never body text.
- **Zero ink bands.** Landing hero is a light warm field (canvas-deep,
  radius 28, soft shadow); ink returns to being ink, not a wall.
- **Archivo 800 budget:** landing/results/checker H1, section H2
  (`.tier-section`), mood line, big numbers ≥28px, primary button,
  wordmark. Everything else Inter 700/600/400. Gate:
  `font-extrabold` in `src` ≤70 (was 216), all display/number/primary.
- **Border budget:** 2px solid ink only for selected choice + focus.
  Surfaces 1px ink/8, chips 1px ink/12, icon tiles borderless, severity
  dot ring-1 ink/25. Gate: `border-2` only selected/focus.
- **Ledge budget:** `0 3px 0 #D9A800` under the primary yellow button
  only (map Full screen counts as its region's primary). Everything
  else flat or `--shadow-soft` (`0 2px 10px rgb(23 38 63/.08)`).
- **Eyebrow budget:** `.label-soft` (meta, Inter 600, ink/70, sentence
  case) is the default label. Uppercase only for: borough in results
  hero, severity word inside flag tiles, Compare table column heads.
- **Radius up:** card/group 20, hero 28, button/input 18, icon tile 18,
  chip full, badge 10. No square corners except print. No dot texture.
- **Severity softened, semantics unchanged:** paper hero/outcome
  surfaces; tint only behind the stack cluster / level pill; flag rows
  are paper hairline rows with dot+word. Still dot+word+count, pattern
  fills, never color-only, never solid yellow for a yellow flag.
- **Icon meaning (the restoration):** one icon per tool everywhere —
  registry `src/components/toolIcons.js` (`TOOL_ICONS`/`ROW_ICONS`),
  atlas = row = intro = outcome = cross-sell. Identity = 48px
  canvas-deep `IconTile`, 24px Lucide stroke 2 (crisis 52/26, rows
  44/22, featured 56/28). Building art only on landing hero, results
  hero, checker intro/outcome, empty/help — never atlas tiles or
  accordion rows. Icon sizes: 24 identity, 20 buttons/rows, 18
  tabs/chips, 16 chevron/check/external only; nothing below 16.
  Registry fixes: record `Building2`, 3D `Rotate3d`, scam
  `ShieldAlert`, SOI `TicketCheck`, lottery `Ticket`, violations
  `ListChecks`, check-a-listing `FileSearch`, negotiate `Handshake`,
  vibe card `Share2`, more-checks `Compass`.
- **Buttons/chips:** icon + short label always (search "Check" visible
  even compact; Ask = Send + "Ask" primary; Listen/Stop worded).
  Results hero primary = Check a listing; See in 3D and Compare quiet.
  Group chips carry no colour-only dot; sticky counts cluster is
  labelled "Flags". Zero truncated text at 360px — labels wrap.
- **Opened rows (chunk 2, shipped):** infographic first, whole story in
  seconds — big number + ≤7-word meaning (`InfoHead`), picture, labels
  ≤4 words, exactly one honest caveat line, one next tap, evidence,
  detail collapsed (`MoreDetail`; full caveat + sources in the row's
  "Caveats and sources" detail). Kit in `VisualKit.jsx`: existing 13
  restyled casual-soft (24px pill bars) + `InfoHead`, `IconRow`,
  `MoneyStack`, `CalendarStrip`, `BuildingDiagram`, `ChecklistMeter`,
  `RangeBar`, `EmptyPicture`, `SeverityWord`. One windowlight per
  picture ("you / this building / today"); severity colors only as
  dot + word + count (Serious / Worth asking / Looks fine); zero is a
  calm 0 picture, unknown/error is a dashed "?" picture, never zero;
  exact numbers beside every picture; city text in detail only;
  pattern language, never verdicts; letters/routes/receipts never
  collapsed. All 25 building dropdowns + hero + Compare follow it.
- **Checkers (chunk 3, shipped):** every checker intro carries a
  schematic picture (labelled example where numbers are made up) and
  every result hero carries its picture in the `OutcomeHero` visual
  slot — composed only from the kit in `CheckerPictures.jsx` (311 route
  flow, buyout offer-vs-given-up `MoneyStack`s, roommate people split,
  sublet timeline + 24-month meter, tour/move-in room grids, diary/HP,
  succession, SOI, lottery AMI staircase, eviction timeline, history
  hero `StepChart`, lease/true-cost/benefits/scam/rights/protected/
  freeze/fee/renewal/deposit). Outcome eyebrow carries the severity
  word (Serious / Worth asking / Looks fine) beside the dot. Below-hero
  rule/numbers/reasons/stat cards collapse behind `CheckerDetail`
  (Show/Hide words); letters, scripts, official routes, receipts and
  crisis cards never collapse. New picture labels are `pic.*` keys
  (en + es; other dictionaries fall back to English until translated).

What casual must not become: rainbow tool colours, blob/gradient/glass,
emoji, face, yellow decoration, Nunito comeback, new hues. Warmth is
temperature + weight + air, not new colours. Facade tints still need
Rahul sign-off.

### Collapse contract (building page core rule)

- **Hero answer is the only open block.** Everything else — story, flags,
  map, tools, evidence, vibe card, cross-sells — is a collapsed row the
  user opens. No severity-based auto-open (supersedes Dec 16 red-open).
- Exceptions = explicit intent only: deep link / atlas startWith / `?since=`
  opens exactly that row; hero buttons open their target; letters/scripts
  inside checkers never collapse.
- Rows live in named groups (Answer · Record · Living here · Act · Share);
  the group list IS the contents. Five wrap chips jump to groups; no
  horizontal chip scroller, no duplicated contents rail.
- Every collapsed row: 44px icon tile (22px registry icon, no building,
  no yellow) + title +
  ≤8-word caveat + severity dot+word + count as a big number at the row
  end + **Show/Hide word** + chevron. Inside, the infographic leads;
  the full caveat waits in collapsed "Caveats and sources" detail,
  never deleted. Never truncate caveats. (Casual chunks 1–2.)
- Show all / Hide all above the first group. Bodies stay in DOM (`hidden`)
  for find-in-page; print expands all. One level only, no nested accordions.
- Map's proper place: first row of Living here; closed = one row, opening
  mounts the lazy canvas; hero "See in 3D" lands there and opens it.

### Motion personality (GSAP)

Confident, short, explanatory — Wise-fast, not springy. Motion explains
state change only; never gates reading, never splash, vertical scroll always
wins. Transform/opacity only, except accordion height (one panel at a time).
GSAP is lazy/dynamic where new; no ScrollTrigger, no parallax, no counting
numbers, no stagger on evidence, no `back.out`/elastic, no confetti or
celebration, no logo animation, no breathing/pulse/float loops.

| Interaction | Spec | Reduced motion |
|---|---|---|
| Press (stoop-step edge collapse) | 75ms, button steps 2px onto its ledge (ledge 3px→1px) | 1px snap, no travel (feedback) |
| Accordion open/close | 320/240ms power3.out/power2.inOut, height + inner fade; MoreDetail same dialect via grid-rows 200ms | instant |
| Checker step | 200ms fade + 8px from inline-end (forward) / inline-start (back); progress segments fill 200ms; outcome calmer 280ms fade + 6px | instant |
| Answer reveal (once) | opacity + 6px rise, ≤400ms total | opacity only |
| Mascot appearance (empty/help only) | 200ms fade/slide, static otherwise | static |
| Sheet/segment slide | segment pill 240ms, sheet 300ms, cubic-bezier(.32,.72,0,1); tab switch scrolls instantly, pill is the motion | instant |
| Popover (suggestions, language, map pills) | 140ms fade + 4px toward the input | instant |
| Copy/share action swap | check pops 160ms in place, label swaps, width reserved, announced | instant swap |
| Loading | labelled thinking dots (plain words beside them, never a bare spinner) + shape-matched static skeleton, anti-flash 150ms; one motion at a time | static dots/skeleton, label stays |

Reduced-motion is checked at interaction time, not only load — including
smooth scroll, loading-message rotation, and map camera moves. The global
CSS kill-switch also pins `animation-iteration-count: 1`, so infinite
loaders become static blocks, never 0.01ms loops.

Anti-slop pass (Dec 29, 2026): motion tokens live in `index.css`
(`--motion-press/fast/pop/base/slide/slow/sheet`, `--ease-out`,
`--ease-slide`) — pattern vocabulary reimplemented from transitions.dev
(tokens, success check, text swap), beui/amicro (sliding pill, timing
budget), uiarc (action swap, calm accordion), dissolve (morph button
idle→working→done), libraries.dev/amicro (labelled thinking dots),
beautifului (labelled loading), mcpcn (quick-reply chips — already the
chip dialect). No library installed: shadcn/Motion/WebGL would fight
Windowlight/GSAP and tax a cheap phone. Explicitly not adopted: error
shake, confetti, counting numbers, stagger on evidence, shaders/ASCII/
gooey/magnetic/tilt/marquee, sounds, hover-only reveals.

## Logo: the Stoop mark

One building, one lit window, one arch, two steps. Four shapes total; the
same geometry in masthead, favicon, OG image, PWA icons, and print masthead.

- Canvas: 64×64 tile, radius 12, fill windowlight `#FFCE1F` (never
  transparent). Refined Dec 29, 2026 (final polish): the facade fills
  the tile so the yellow reads as a lit frame, not a giant field the
  building floats in.
- Facade: ink `#17263F`, x 14–50, y 8–46 (36×38, near-square brownstone
  proportions), top radius 5, bottom radius 0. One silhouette, no outline.
- Lit window: windowlight vertical rect 9×11, radius 2.5, at x 36–45,
  y 15–26 (upper end side) — a window, not a dot. Single and offset —
  never a symmetric pair, so no eyes/face pareidolia. This is the brand
  device; it repeats in illustration and empty states.
- Door: canvas-colored arch, width 12, x 26–38, y 31–46. Negative space,
  no knob, no detail.
- Stoop steps: two ink bars — y 46–50, x 11–53; y 52–56, x 8–56,
  radius 2, stepping out 3px a side (never a skirt wider than the
  facade by more than that). Symmetric, so RTL-safe.
- 16px test: tile reads yellow, facade ≈9px dark block, window ≈2×3px
  light, arch ≈3px notch, steps merge into a base bar. Silhouette
  survives grayscale and one-color. Three lockups only: full color,
  ink-on-paper, paper-on-ink.
- Clear space = one step-height (4/64 of tile) on all sides; minimum tile
  16px favicon / 28px in UI. Never recolor, outline, rotate, add
  sun/clouds/skyline, or put a face in the window.
- Wordmark: "NYC Rent Hub" in Archivo 800 at h2 size in the masthead,
  sentence case as written, tracking −0.02em, ink only, mark (36px) at
  inline-start. **No bordered pill around the lockup** — box-in-box read
  crude and weak (Dec 29, 2026). No yellow text on canvas (1.34:1 —
  fails); no two-tone wordmark.

## Color: two owned colors, severity owns its hues

Palette hexes are fixed; roles are binding. A color outside its role is a
bug. Tokens live in `src/index.css` (`@theme`). Contrast verified
(WCAG luminance, casual audit): ink on windowlight 10.18:1, ink on canvas
14.04:1, ink on paper 14.90:1, ink/70 on canvas 5.54:1, ink on
canvas-deep 12.30:1, link on canvas 5.90:1.

| Token | Hex | Role (binding) |
|---|---|---|
| windowlight | `#FFCE1F` | Primary action fill + active segment + logo tile/lit window. **Nothing else** — no panels, decoration, identity tiles, 3D building, hover washes, headline stickers, badges, skeletons |
| windowlight-edge | `#D9A800` | Primary button stoop-step edge only |
| ink | `#17263F` | Stoop ink: text, display, logo facade, borders/shadows at alpha, selected-state border |
| canvas | `#FAF6EC` | Page background (warm paper) |
| canvas-deep | `#EFE7D3` | Warm sand tile/track tone on canvas |
| paper | `#FFFDF7` | Warm white cards, evidence, search field |
| ink-soft | `#24344E` | Illustration fills only, never body text |
| link | `#0F639E` | Links, focus ring, exact building on map |
| sev-red / -ink / -tint | `#E5483F` / `#B4232A` / `#FCE9E8` | Red-flag severity only (label on tint 5.59:1) |
| sev-amber / -ink / -tint | `#E8890C` / `#8F4D00` / `#FCEDDB` | Yellow-flag severity only (5.66:1); orange hue + dot/tint shape + label word keep it distinct from solid windowlight |
| sev-green / -ink / -tint | `#3E8E2F` / `#2F6B1F` / `#E2F3D8` | Green-flag severity only (5.56:1); no other green anywhere in UI |

Rules that make it a brand, not a palette:

- **One yellow thing per screen region**: the primary action. If two
  windowlight fills compete, one is not primary — demote it to paper +
  ink border. An active segment counts as the region's yellow.
- **No rainbow tool identity.** Tool tiles are canvas-deep fill + ink icon +
  name (`.icon-tile`); identity is icon + words, never hue — in the atlas,
  checker intros, progress segments, results rows, and cross-sells alike.
  Progress segments are ink on canvas-deep; the current segment is ink.
- Selected choice ≠ primary: canvas fill + 2px ink inset ring + check
  (`.selected-choice`; inset shadow, so selecting never shifts text).
- Focus: 3px link-blue outline + 2px offset — visible on canvas, paper,
  and windowlight; never yellow focus.
- Severity dialect, one structure everywhere (results, every checker
  outcome, VibeCard, skeletons): paper surface, tint only behind the
  stack/level pill, ringed dot + label-ink word + count. Never color-only, never a filled red button, never solid
  windowlight for a yellow flag. One shared module (`FlagSummary.jsx`
  `FLAG_STYLES` / `SEVERITY_BG` / `MOOD_BG`); no copy-pasted hero maps.
- No dark mode: severity tints, print, and sunlight readability are
  validated light-only. Zero ink bands (Casual Windowlight).
- Grep gate: no `#[0-9a-f]{6}` in `src` outside the `index.css` token
  block, except documented map-clay / chart / SVG-geometry constants that
  mirror tokens. Legacy identity token names do not exist.

### Contrast floors (hard)

- Body/metadata text ≥ 4.5:1; large display (≥24px bold) ≥ 3:1.
- Muted text: `text-ink/70` minimum below 18px (5.41:1 on canvas).
  `ink/50–60` is banned for text (decorative only). Placeholder `ink/70`.
- Text on color: ink on windowlight/canvas/tints; paper only on ink or
  link (verified). No paper body text on severity accents.
- Severity is never color-only: ringed dot + text label ("Red flags · 3").

## Type: Archivo 800 + Inter + Noto fallbacks

Type does the shouting, not decoration. Short headlines and big numbers in
heavy display; neutral body/UI; numbers set like a receipt.

- **Display: Archivo 800** (Google Fonts, OFL), sentence case, tracking
  −0.01em Latin only, leading 1.08. Budgeted: H1, section H2, mood line,
  big numbers ≥28px, primary button, wordmark — nothing else.
  Archivo covers Latin/Latin-Ext/Vietnamese; Greek/Cyrillic fall through
  to Inter 800 at the same size/weight spec.
- **Body/UI: Inter 400/600/700** (Google Fonts, OFL). Tall x-height for
  cheap screens; `font-variant-numeric: tabular-nums` on all money/counts
  (`.num`, tables). No 500 weight is loaded — `font-medium` is banned;
  hierarchy is 400/600/700 + Archivo 800.
- **Script fallbacks:** `Archivo, Inter, "Noto Sans", "Noto Sans Arabic",
  "Noto Sans Hebrew", "Noto Sans Devanagari", "Noto Sans Bengali",
  "Noto Sans Tamil", "Noto Sans Telugu", "Noto Sans Thai", "Noto Sans SC",
  "Noto Sans TC", "Noto Sans JP", "Noto Sans KR", system-ui, sans-serif`,
  with `:lang()` overrides for tracking/leading. Noto loads per selected
  language only; never ship all scripts to every visitor. (Current
  delivery: Google Fonts `display=swap` for Archivo 800 + Inter
  400/600/700; self-hosted subsets are a follow-up, see critique.)
- Script rules: no negative tracking and no uppercase in Arabic, Hebrew,
  Devanagari, Bengali, Tamil, Telugu, Thai, CJK; body leading 1.7 and
  display leading ≥1.25 for Arabic/Indic/Thai; display size steps down
  before it wraps ugly (long German/Russian headlines at 360px).
- Scale (tokens in `index.css`): display 34/1.08, h1 28/1.12, h2 22/1.2,
  h3 18/1.3, body 17/1.55, body-sm 15/1.5, meta 13/1.45, micro 12 floor. Nothing below 12px anywhere. Labels `.label-soft`
  sentence case; uppercase only borough / flag-tile severity / Compare heads.
  Sentence-case bold buttons, never uppercase (second-language readers).
  All section headings are the h2 token; checker outcomes are h1.
- One name per tool everywhere (tab, card, h1, atlas):
  Broker fee check / Freeze my rent / Renewal check / Deposit check /
  311 coach / Am I protected? / Lease + invoice check / Eviction paper decoder /
  Rent-history reader / Benefits check /
  Buyout, roommate + sublet / Tour + move-in record /
  Harassment diary / HP packet builder / Succession screener /
  Source of income kit / Affordable lottery pre-check / Sunlight at breakfast /
  True monthly cost / 15-minute essentials / Building future /
  Scam + broker truth check / Negotiation leverage card /
  Language and community access

## Background, illustration, mascot

Quiet majority, loud minority, flat always. No blur, no glass, no gradient
washes, zero image weight for texture.

- Canvas `#FAF6EC` everywhere; warm paper cards on it; **zero ink
  bands** — landing hero is a canvas-deep warm field, ink as type,
  windowlight CTA. No dot/window-grid texture anywhere; footer is mark
  + name + one line + stoop-step bars at ink/8.
- Killed: skyline silhouette, sun disc, clouds. A stoop-step band (two
  stacked bars, ink 6%) may close the footer — geometry from the logo,
  not scenery.
- Illustration: flat geometric buildings/stoops/windows/doors/keys/letters
  from the logo's shapes — rounded rects, arches, step bars, lit windows
  per the visual-first addendum below (decorative ≤3; data windows are
  counts with the unit stated). Ink + canvas + paper + windowlight accent;
  link blue only when the scene is about a route/official channel. No
  people, no faces, no blob characters, no gradients. Severity hues appear
  only as data encoding (stacks, data windows), never as decoration.
  Icons: Lucide stroke 2 in ink on canvas-deep tiles (registry in
  `toolIcons.js`); no emoji in UI.
- **Light surfaces reset text to ink** (`.surface-*` does this in CSS).
  Paper text inherited onto a paper surface is a bug class, not a style
  choice (invisible mic + white-on-white suggestions, Dec 29, 2026).
- **Vibe the mascot: kept, quarantined.** Ink/canvas redraw in logo
  geometry (ink facade body, one lit window, arch door, step base); mood
  by posture/tilt, never hue. Empty states and help moments only; fade
  200ms in, otherwise static. If a screen needs trust, the answer sheet
  does it, not the mascot.
- **3D map clay (Streets 3D, Dec 29, 2026; experience fix same day):**
  OpenFreeMap positron basemap fetch-and-mutated to the Hub palette —
  canvas ground, white roads with warm stone casing, muted park/water
  cartography, soft ink labels with paper halo (no shield/sprite icons),
  neighbors compressed light stone `#f6f1e4 → #d6c5a4` by height (OSM
  context extrusions one step paler, citywide, never tappable, never
  labeled with facts), exact building link blue with paper-white +
  link outline, **selected link-tint `#8fc0dc` + 3px ink outline**
  (never an ink fill), floor band translucent ink (0.38), footprint
  outline ink/18. Light is part of the palette: extrusion light
  intensity 0.12, vertical gradient off, light sky/fog — the darkest
  wall stays warm stone, never near-black. Authoritative NYC
  footprints (BIN/BBL) are the tappable identity layer in a 400 m box
  that refetches on pan; no double-draw inside the box. Open, the map
  is full-bleed (`min(80dvh, 900px)`, edge-to-edge on phone) with
  sheet-aware camera padding at pitch 45 and zoom by building height;
  exactly four large plain-word controls (Close map, Full screen,
  3D·2D·List, +/−/My building), and a bottom sheet that peeks with
  name + ≤3 glanceable stats + one next tap, rest behind More.
  Windowlight's one appearance in the map region is the Full screen
  pill (demoted to paper when a neighbor's Open action is primary);
  it is never paint on the map itself. Clay model (no basemap) is
  the fallback when OpenFreeMap is down and the Data-Saver start.
  Attribution (OpenFreeMap © OpenMapTiles / OpenStreetMap + NYC Open
  Data) stays visible on the map; privacy copy states the viewed area
  goes to OpenFreeMap + NYC Open Data and nothing is stored by us.
  Skeleton is the identical full-bleed box in canvas colors; loading
  skeletons are neutral, never severity tints.


## Visual-first addendum (Dec 29, 2026): the building is the chart

Rahul's direction: more visual, like buildings; less text; stats glanceable
in seconds; friendly obvious next tap; and no overwhelm. The signature idea:
one flat building — stoop, arch, window grid — whose windows light up to
carry counts and whose shape carries building type, sitting next to every
big number so a stressed renter reads "building + number + one plain label"
in under three seconds. Everything else stays quiet Windowlight. This
addendum supersedes the earlier "one lit window per scene" and "severity
hues never in illustration" lines where they conflict; the rest of this
document (pattern language, one yellow action, collapse contract, contrast
floors, mascot quarantine) is unchanged and binding.

### Tier A strict palette (binding until Rahul says otherwise)

- Facades are **ink-soft, canvas-deep, or paper only, fill-only**
  (no ink outline; cornice/stoop ink/25, dark windows ink/10). The
  facade tints proposed in the illustration spec (brownstone/brick/
  limestone/slate) are **not adopted** — no new facade tint, and no new
  illustration hue of any kind, without Rahul's explicit sign-off.
- The whole visual system uses ink / ink-soft / canvas / canvas-deep / paper +
  windowlight + severity hues (severity only where it encodes severity
  data) + link blue only for route/official-channel scenes. No rainbow
  tool identity, ever. Every scene must pass in grayscale: shape, pattern,
  and words carry the meaning, color only speeds it up.
- SVG hexes mirror the `index.css` tokens as documented geometry constants
  in the component that draws them (BrandMark/Mascot/BuildingScene class);
  no other hexes in `src`.

### BuildingScene rules

- Parametric flat SVG (`src/components/BuildingScene.jsx`, 240×200):
  brownstone / walkup / tower / house, or `auto` from PLUTO floors/units/
  building class. Stoop, arch door, window grid, cornice/fire-escape/water
  tower/pitched cap by variant. Floors shown are capped (tower = 5 rows
  whether 7 or 40 floors) — a pictogram of type, exact counts are text.
  Unknown building = brownstone, the logo's building. Variant/tone never
  encode quality.
- **No face, no verdict posture.** The building never tilts, leans, cracks,
  droops, or darkens with severity; only windows light. (Mascot posture
  tilt is the only tilt in the system, quarantined to empty/help.)
- **Decorative lit windows ≤3** and ≤20% of the grid, top row at most 1
  lit (two top windows + centered arch = eyes + nose). Seeded by BIN/scene
  id, deterministic — never `Math.random` in render, so language switches
  and print show the same building. A decorative scene never competes with
  the region's primary action: lit windows stay small against the 48px
  yellow button; atlas tiles carry no building and no yellow at all.
- **Data windows = count with the unit stated.** One severity hue per
  figure, lit bottom-up, capped at the usable grid, exact count as a big
  number beside it and a visible caption stating count + unit ("8 open
  Class B violations — each lit window is 1", "+n more" worded by the
  caller in the visitor's language). No green all-clear pictograms; green
  lives in the severity stack/dialect only. Data encoding is data-viz, not
  decoration — that is the only severity-hue exception in illustration.
- RTL: the scene mirrors (stoop symmetric; lit offset and door bay flip
  with the page); caption/label text lives outside the SVG and never
  mirrors. Static inside — no animation, so reduced-motion is satisfied
  by construction. Decorative scenes are `aria-hidden`; a scene that is
  the sole carrier gets a label, and data scenes always have caption text.

### Glanceable stat formula

Every stat, everywhere: **big Archivo number (≥28px, tabular, exact,
locale-formatted) + simple bar/pictogram/scene + one short plain label
(≤6 words, sentence case, unit in the label) + optional one-line caveat**.
No stat may exist only inside a sentence. Comparisons are two bars or a
marker on a scale, never "X compared with Y" prose; zero baseline, never
dual-axis, never a truncated axis; values >20× apart get big numbers side
by side with a difference label instead of invisible bars. Pictograms:
denominator 10 by default ("3 of 10 homes"), exact %/count in the label,
only when the rounded filled count is 1–9 of 10, never an invented rate,
no people-with-faces icons. The exact number is always present in text —
visuals speed up reading, they never replace the receipt, and the receipt
list (label + exact value + source/date) stays one tap or one scroll away.

Kit (build once, reuse everywhere; no chart library, no canvas charts):
`BuildingScene`, `GlanceStat` + `Pictogram`, `StackBar` (pattern fills +
dot/word/count legend, never color-only), `SeverityStack` (in
`FlagSummary.jsx`, beside the severity dialect), `BarCompare`, `Timeline`
(vertical on phones, RTL-safe, equal spacing with dates carrying the
truth). Bars are ink on canvas-deep tracks; text never wears data color;
missing data is a gap or "not in public records", never zero. Every visual
ships with visible words/numbers and a text equivalent for screen readers
(real label text beside an `aria-hidden` visual, or `role="img"` +
aria-label where no legend is shown).

### Overwhelm budget (the anti-noise contract)

A chunk that breaks budget needs Rahul's sign-off, not enthusiasm:

- **One visual idea per section** (scene, pictogram, bar comparison,
  timeline, or big number — never two in one card) and **one loud thing
  per screen region** (one windowlight fill, one big number, one severity
  tint; severity tint counts as loud).
- **One clear thing per screen/section:** landing = search, building hero
  = flag answer, checker screen = one question, outcome = pattern + big
  number + first official route. Everything else collapsed, below, or gone.
- **Numbers above the fold ≤3** on hero/outcome (flag counts = one
  cluster); max 2 pills/badges per card; choices at a time ≤5 visible
  primary choices (atlas excepted: chunked by journey so the eye picks a
  neighbourhood first).
- **Illustration budget:** building art only on landing hero, results
  hero, checker intro/outcome, empty/help — never atlas tiles or
  accordion rows (icon tiles there). Building page = one building figure
  in the hero + at most one viz per opened row; checker = one viz on
  outcome, none mid-questions; crisis = no scene. Mascot quarantined.
- **Text caps:** atlas body ≤8 words; row caveat ≤8 words (full caveat
  repeats inside the body); checker intro ≤14 words; outcome blurb ≤20
  words; stat label ≤6 words; official-route note ≤10 words. Privacy and
  disclaimer honesty is shortened and relocated, never deleted — full text
  stays one tap or one line inside.
- **Deletion test:** remove the visual — if the screen says the same thing
  in the same time, it was decoration; cut it. Every visual must delete at
  least one sentence or table row that exists today. Calm spacing is the
  friendliness: 4pt scale, fewer bigger things, labels wrap and visuals
  shrink first at 360px in long translations.
- **Fixed bars are budgeted:** counts + one primary action + one icon at
  360px, wrap safety net, safe-area counted once, stack height published
  (`--tray-space` / `--sticky-space`), zero truncated text at 360/390/430
  in EN + long translations + RTL. Acceptance per chunk: no horizontal
  scroll, fixed bars inside the viewport, no `truncate`/`line-clamp`,
  nothing below 12px, contrast floors unchanged, reduced-motion checked
  at interaction time.

## Tone

Plain money language + pattern language, never verdicts:

- Numbers and dates first: "3 red-flag patterns in public records.
  Latest: Mar 2026." Not "This building looks risky!"
- Short declarative sentences, sentence case, verbs for actions
  ("Check this building", "See the record", "Print this page").
- State limits in the same breath as findings; disclaimer beside every
  summary. No celebration, no guilt, no streaks — calm exactness is the
  friendliness.
- Trust strip stays body-size under search: no login, nothing stored,
  public records not advice.

## What NOT to copy

- Not Wise's greens, Fast Flag geometry/lean, Wise Sans, name, copy, flag
  circles, tapestry art, or claims. The transfer is discipline only.
- Not Duolingo's owl/face, green primary, caps buttons, confetti, streaks,
  Nunito, or its exact palette hexes (Bee/Macaw/Cardinal/Fox are gone).
- Not GOV.UK's crown, blue band, square corners, or zero-motion austerity;
  not MTA bullets/Helvetica/black panels; not Airbnb coral/photo-led
  trust; not Cash App green/black street register; not Mercury
  dark/frosted premium; not Headspace orange/blob faces; not Citymapper
  mode-color spending.
- No face on the logo ever; no severity hue outside severity; no
  windowlight outside primary action/active/logo; no verdict words in any
  language. These override any reference's habits.

## Space, radius, surfaces

4pt spacing scale only: 4/8/12/16/24/32/48. Page padding 20px on mobile;
32 between groups, 12 within a group. Card padding 20 sides / 24 block.

Radius: badge 10, button/input/icon-tile 18, card/group 20, hero 28,
chip/pill full. Soft and consistent — no one-offs.

Elevation: ledge (`0 3px 0 #D9A800`) under the primary yellow button
only; cards get `--shadow-soft`; everything else flat. Press = 2px
translateY + ledge collapse to 1px (reduced-motion: 1px snap).

- `.surface-hero` — radius 28, 1px `ink/8`, paper, soft shadow.
  `.hero-warm` — canvas-deep landing hero, radius 28, soft shadow.
- `.surface-card` / `.surface-flat` / `.group-card` — radius 20, 1px
  `ink/8`, paper; card/group soft shadow, flat none. Evidence rows
  hairline-divided inside one group card.
- `.btn-primary` windowlight, ledge, Archivo 800; `.btn-secondary`
  paper 1px `ink/12`, Inter 700, flat; radius 18.
- `.chip` full radius, 1px `ink/12`, paper, Inter 600, no shadow.
  Selected chip = canvas + 2px ink inset ring + check, never yellow.
- `.segmented` capsule on canvas-deep/70, radius 24, no border; one
  windowlight pill slides under the active segment (240ms, fades out
  in place for non-capsule tools), Inter 700, no shadow; icon 20 + label.
- `.icon-tile` 48px, radius 18, canvas-deep, no border, 24px stroke-2
  icon (crisis 52/26, rows 44/22, featured 56/28).

## Touch and motion

Interactive minimum 44px tall; primary actions, checker choices, nav, and
official-route rows 48px. Icon-only buttons 44×44 minimum. Zero truncated
button text at 360px — labels wrap, never ellipsis. No scroll traps:
vertical scroll always wins over sheets, maps, and accordions.

Motion budget: the motion table in the brand section.

## Information hierarchy

Answer first, evidence second, everything findable.

**Tiers (Casual Windowlight):** one dominant thing per section;
neighbours demoted by size AND weight AND color, never size alone.
Classes in `index.css`: `.tier-section` (Archivo 800 h1) > `.tier-group`
(Inter 700 body) / `.tier-tile` (Inter 700 body) > `.tier-secondary`
(Inter 600 body-sm) > `.tier-tertiary` / `-sm` (Inter 400, ink/70);
`.label-soft` for labels. Spacing 4/8 scale: 12/16 inside a group, 24
blocks, 32 groups, 48 sections. Hero: headline → search → trust/demo/
language tertiary, building scene quiet beside it, **no chip rows**.
Atlas: group header Inter 700 with count aside, one featured tile
(building record, 56px icon tile) larger, standard tiles 48px icon
tile + title + tertiary body, crisis distinct by calm (canvas fill,
soft start rule, 52px tile) — never by alarm color.

- **Landing:** warm light hero (canvas-deep, zero ink bands) — building
  street scene visible on
  phones (never a desktop-only logo), headline, search above the fold at
  360×640 as the one windowlight action, trust/demo/language as tertiary quiet
  one-liners (links, not chips) — then the capability atlas as
  icon tiles (2-col at 360px, crisis 1-col calm rows, bodies ≤8 words,
  no yellow in tiles) grouped by journey (Check a home / Money + papers /
  Living there / Crisis & help / Renewal and moving out), counts as three
  glanceable numbers with the honest caveat under. Roadmap rows are muted, separate,
  non-tappable, and never counted in headline numbers. Coverage claims are
  honest ("building story in all languages; checkers in English first").
- **Results:** hero answer sheet open on top (this building drawn from
  its PLUTO facts, mood said once, severity stack, top flag, disclaimer,
  ≤2 fact stats, primary = Check a listing), failed-sources warning under
  it, five group chips, then grouped collapsed rows per the collapse
  contract above. Sticky bar (phone budget): "Flags" counts cluster
  (tap = disclaimer) + Compare + Ask only; Groups/address return at sm+
  where they fit. The row wraps and labels wrap — never truncated, never
  `shrink-0` labelled buttons in a fixed bar (the ~490px row that pushed
  Ask off every phone, fixed Dec 29, 2026).
- **Checkers:** one question at a time, progress shown, letters/scripts
  never collapsed by default, official routes as full-width 48px rows.
  Intro is neutral paper with registry icon tile; outcome is paper with
  tint only behind the level pill.

## Print

Print hides chrome (header, capsule, tray, sticky bar), the backdrop, and
all brand texture/bands; expands every accordion; uses flat borders with
no shadows; and carries a print masthead (Stoop mark + "NYC Rent Hub" +
date) plus address, sources, and disclaimer on the page.
