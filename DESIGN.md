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
deep ink type at heavy weight on quiet canvas, one yellow action, window-grid
motif, numbers big and exact.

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
- Every collapsed row: scene tile (building + prop, no yellow) + title +
  ≤8-word caveat + severity dot+word + count as a big number at the row
  end + **Show/Hide word** + chevron. Full caveat repeats as first line
  inside the body. Never truncate caveats. (Visual chunk 4.)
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
| Press (stoop-step edge collapse) | 0–80ms snap | same (feedback) |
| Accordion open/close | 320/240ms power3.out/power2.inOut, height + inner fade | instant, opacity ≤120ms |
| Answer reveal (once) | opacity + 6px rise, ≤400ms total | opacity only |
| Mascot appearance (empty/help only) | 200ms fade/slide, static otherwise | static |
| Sheet/segment slide | 240–380ms cubic-bezier(.32,.72,0,1) | instant |

Reduced-motion is checked at interaction time, not only load — including
smooth scroll, loading-message rotation, and map camera moves.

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
(WCAG luminance): ink on windowlight 10.18:1, ink on canvas 13.68:1, ink on
paper 15.16:1, ink/70 on canvas 5.41:1, link on paper 6.37:1, link on
canvas 5.74:1.

| Token | Hex | Role (binding) |
|---|---|---|
| windowlight | `#FFCE1F` | Primary action fill + active segment + logo tile/lit window. **Nothing else** — no panels, decoration, identity tiles, 3D building, hover washes, headline stickers, badges, skeletons |
| windowlight-edge | `#D9A800` | Primary button stoop-step edge only |
| ink | `#17263F` | Stoop ink: text, display, logo facade, borders/shadows at alpha, selected-state border |
| canvas | `#F2F4EE` | Page background (quiet sage-stone neutral, not a green signal) |
| canvas-deep | `#E3E7DC` | Neutral tile/step tone on canvas |
| paper | `#FFFFFF` | Cards, evidence, search field, print |
| link | `#0F639E` | Links, focus ring, exact building on map |
| sev-red / -ink / -tint | `#E5483F` / `#B4232A` / `#FCE9E8` | Red-flag severity only (label on tint 5.59:1) |
| sev-amber / -ink / -tint | `#E8890C` / `#8F4D00` / `#FCEDDB` | Yellow-flag severity only (5.66:1); orange hue + dot/tint shape + label word keep it distinct from solid windowlight |
| sev-green / -ink / -tint | `#3E8E2F` / `#2F6B1F` / `#E2F3D8` | Green-flag severity only (5.56:1); no other green anywhere in UI |

Rules that make it a brand, not a palette:

- **One yellow thing per screen region**: the primary action. If two
  windowlight fills compete, one is not primary — demote it to paper +
  ink border. An active segment counts as the region's yellow.
- **No rainbow tool identity.** Tool tiles are canvas fill + ink icon +
  name (`.icon-tile`); identity is icon + words, never hue — in the atlas,
  checker intros, progress segments, results rows, and cross-sells alike.
  Progress segments are ink on canvas-deep; the current segment is ink.
- Selected choice ≠ primary: canvas fill + 2px ink border + check
  (`.selected-choice`).
- Focus: 3px link-blue outline + 2px offset — visible on canvas, paper,
  and windowlight; never yellow focus.
- Severity dialect, one structure everywhere (results, every checker
  outcome, VibeCard, skeletons): tint fill + ringed accent dot + label-ink
  word + count. Never color-only, never a filled red button, never solid
  windowlight for a yellow flag. One shared module (`FlagSummary.jsx`
  `FLAG_STYLES` / `SEVERITY_BG` / `MOOD_BG`); no copy-pasted hero maps.
- No dark mode: severity tints, print, and sunlight readability are
  validated light-only. Ink bands are brand surfaces, not dark mode.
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
  −0.02em Latin only, leading 1.02–1.1. Headlines and big numbers only.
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
- Scale (tokens in `index.css`): display 34/1.05, h1 28/1.12, h2 22/1.2,
  h3 18/1.3, body 17/1.55, body-sm 15/1.5, meta 13/1.45, micro 12 floor
  (uppercase eyebrows only, ink/70+). Nothing below 12px anywhere.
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

- Canvas `#F2F4EE` everywhere; paper cards on it; **one ink band per page
  maximum** (landing hero or footer), paper text, windowlight CTA.
  Evidence/checker pages: no ink band above the answer.
- Brand texture = **window grid** (`.window-grid`, footer/canvas only):
  24px tile, 6px rounded squares, ink at 5% on canvas. The ink band is
  plain calm ink since visual chunk 3 — the hero building scene carries
  the windows; window dots behind hero text were noise. Never behind
  evidence text or severity tints.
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
  Icons: Lucide stroke 2.5 in ink on canvas tiles; no emoji in UI.
- **Light surfaces reset text to ink.** The ink band sets paper text; any
  paper/canvas card, menu, dropdown, input, or icon button inside it must
  carry ink text/icons explicitly (`.surface-*` does this in CSS). Paper
  text inherited onto a paper surface is a bug class, not a style choice
  (invisible mic + white-on-white suggestions, Dec 29, 2026).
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

- Facades are **ink, canvas-deep, or paper-with-ink-border only**. The
  facade tints proposed in the illustration spec (brownstone/brick/
  limestone/slate) are **not adopted** — no new facade tint, and no new
  illustration hue of any kind, without Rahul's explicit sign-off.
- The whole visual system uses ink / canvas / canvas-deep / paper +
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
  yellow button, and atlas tiles carry no yellow at all (one lit window
  per scene, never per tile).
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
- **Illustration budget:** landing = hero scene + atlas tiles (navigation,
  not decoration); building page = one building figure in the hero + at
  most one viz per opened row; checker = one scene on intro, one viz on
  outcome, none mid-questions; crisis surfaces = no scene beyond the tile
  tapped. Mascot stays quarantined.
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

4pt spacing scale only: 4/8/12/16/24/32/48. Page padding 16px on mobile;
24 between groups, 12 within a group. Card padding 20 mobile / 24 sm.

Radius from one base (`--radius: 1rem`): badge 8, inner/button/input 16,
card 20, hero 24, chip/pill full. Chunky and consistent — no one-offs.

Elevation is the stoop-step edge: a solid vertical bottom edge on
pressables only, never diagonal, never blur. Vertical-only is RTL-neutral;
press collapses the edge with `translateY` (no `translate-x` anywhere).
Evidence surfaces are flat — loudness comes from size, tint, and position.

- `.surface-hero` — radius 24, 2px `ink/12` border, flat. Landing hero,
  results hero, checker outcome/intro only. Max one per screen.
- `.surface-card` / `.surface-flat` / `.group-card` — radius 16, 1px
  `ink/12` border, paper bg, flat. Grouped evidence rows are
  hairline-divided inside one group card.
- `.btn-primary` windowlight with `0 4px 0 #D9A800` edge; `.btn-secondary`
  paper with `0 4px 0 ink/15`; radius 16, press = translateY(3px).
- `.chip` full radius, 2px `ink/12` border, paper, `0 2px 0 ink/10` edge.
  A current/selected chip is canvas + 2px ink border + check, never yellow.
- `.segmented` capsule on `ink/5`; active segment windowlight with edge.
- `.icon-tile` radius 16, 1px `ink/12` border, canvas fill, ink icon
  (Lucide strokeWidth 2.5, sizes 18/20/22 by context).

## Touch and motion

Interactive minimum 44px tall; primary actions, checker choices, nav, and
official-route rows 48px. Icon-only buttons 44×44 minimum. Zero truncated
button text at 360px — labels wrap, never ellipsis. No scroll traps:
vertical scroll always wins over sheets, maps, and accordions.

Motion budget: the motion table in the brand section.

## Information hierarchy

Answer first, evidence second, everything findable.

**Tiers (Dec 29, 2026 final polish — everything-same-weight was the
critique):** one dominant thing per section; neighbours demoted by size
AND weight AND color, never size alone. Classes in `index.css`:
`.tier-section` (Archivo 800 h1) > `.tier-group` (Archivo 800 h2) >
`.tier-tile` (Archivo 800 body) > `.tier-secondary` (Inter 600 body-sm)
> `.tier-tertiary` / `-sm` (Inter 400, ink/70) and `.tier-tertiary-band`
(Inter 400, canvas/85 on ink). Spacing rhythm is the 4/8 scale only:
4/8 tight, 12/16 inside a group, 24 between blocks, 32 between groups,
48 between sections. Hero order is fixed: scene dominant (one building,
neighbours quieter/smaller) → headline → search → trust/demo/language
as tertiary quiet lines, **no chip rows in the hero**. Atlas: group
header dominant with the count as a tertiary aside, one featured tile
(the building record) larger, standard tiles scene+title dominant with
tertiary body and the scene unboxed, crisis distinct by calm (canvas
fill, start rule, bigger title, smaller scene) — never by alarm color.

- **Landing:** calm ink-band hero — building street scene visible on
  phones (never a desktop-only logo), headline, search above the fold at
  360×640 as the one windowlight action, trust/demo/language as tertiary quiet
  one-liners (links, not chips) — then the capability atlas as
  scene tiles (2-col at 360px, crisis 1-col calm rows, bodies ≤8 words,
  no yellow in tiles) grouped by journey (Check a home / Money + papers /
  Living there / Crisis & help / Renewal and moving out), counts as three
  glanceable numbers with the honest caveat under. Roadmap rows are muted, separate,
  non-tappable, and never counted in headline numbers. Coverage claims are
  honest ("building story in all languages; checkers in English first").
- **Results:** hero answer sheet open on top (this building drawn from
  its PLUTO facts, mood said once, severity stack, top flag, disclaimer,
  ≤2 fact stats, one primary action), failed-sources warning directly under
  it, five group chips, then grouped collapsed rows per the collapse
  contract above. Sticky bar (phone budget): severity counts cluster
  (tap = disclaimer) + Compare + Ask only; Groups/address return at sm+
  where they fit. The row wraps and labels wrap — never truncated, never
  `shrink-0` labelled buttons in a fixed bar (the ~490px row that pushed
  Ask off every phone, fixed Dec 29, 2026).
- **Checkers:** one question at a time, progress shown, letters/scripts
  never collapsed by default, official routes as full-width 48px rows.
  Intro is neutral paper/canvas; outcome carries the severity tint.

## Print

Print hides chrome (header, capsule, tray, sticky bar), the backdrop, and
all brand texture/bands; expands every accordion; uses flat borders with
no shadows; and carries a print masthead (Stoop mark + "NYC Rent Hub" +
date) plus address, sources, and disclaimer on the page.
