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

- **No face on the logo, ever.** The brand mark is a house with lit windows.
  The mascot (Vibe) stays, shrunk and repositioned as needed, never killed.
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

## Color: one meaning each

Palette hexes are fixed; roles are binding. A color outside its role is a bug.
Tokens live in `src/index.css` (`@theme`).

| Token | Hex | Role |
|---|---|---|
| ink | `#1d1a3a` | text, borders, shadows |
| cream | `#fff6e9` | page background |
| paper | `#fffdf8` | card background |
| sunny | `#ffd23f` | primary action / active state ONLY |
| tomato | `#ff4d5e` | red-flag severity ONLY (dot, border, `tomato/15` tint) |
| tangerine | `#ff8a3d` | yellow-flag severity accent; Deposit identity tint |
| leaf | `#1fa971` | green-flag severity accent (dot/border) |
| mint | `#6ee7b7` | Freeze identity + green tint |
| sky | `#4d7cfe` | links, focus ring, info — never a text-bearing surface |
| sky-deep | `#3556d4` | text-bearing blue (cream text on it: 5.71:1) |
| grape / lilac | `#9b6bff` / `#e9defe` | Renewal identity (lilac bg, ink text) |
| bubblegum | `#ff5ca8` | Story / Ask identity accent |

Tool identity (icon tile + entry tint, ink text always): Story bubblegum,
Broker fee sunny, Freeze mint, Renewal lilac, Deposit `tangerine/30`,
311 coach bubblegum (tile) / `bubblegum/40` (intro); Protected screener
`sky/30` (tile) / `sky/25` (intro) — sky as an info tint with ink text/icon
only, never a text-bearing fill. Lease + invoice check is the one dark
identity: `sky-deep` tile and intro with cream text/icon (the verified
cream on sky-deep pairing), because every light tint is taken and a
document audit reads civic. Eviction paper decoder is `grape/40` (tile and
intro, ink text): grape solid stays the Renewal accent, and tomato is never
its identity, only the crisis card severity tint when a lockout, shutoff or
marshal paper is in play. Rent-history reader is the ink identity (ink tile
and intro, cream text/icon): every light tint is taken, severity colors are
never identity, and a ledger of years reads as ink on paper. Benefits check
is `bubblegum/25` (tile and intro, ink text): the help family at its lightest
step, distinct from the coach's solid tile and `bubblegum/40` intro, because
severity colors (leaf/mint for "likely") are result patterns there, never
identity. Buyout, roommate + sublet is `grape/20` (tile and intro, ink
text): the lightest grape step, distinct from the decoder's `grape/40`,
because tomato and tangerine stay severity there and sunny stays the
primary action. Tour + move-in record is `sky/15` (tile and intro, ink
text): the lightest sky step, distinct from the screener's `sky/30` tile and
`sky/25` intro, because its flags are the visitor's own marks — severity
colors appear only on a flag once marked, never as identity. The coach, the screener, the lease check, the eviction decoder,
the history reader, the benefits check, buyout/roommate/sublet, and tour/move-in have no capsule tab: six segments
at 360px leave ~56px each and crush the labels, so they are reached from the
atlas (the decoder and benefits from Crisis & help, the reader from Living
there, buyout/roommate/sublet from Renewal and moving out, tour/move-in
from Before signing), the results cross-link (coach/screener), checker cross-links
(protected/renewal/history, benefits→freeze), and `?tool=311` /
`?tool=protected` / `?tool=lease` / `?tool=eviction` / `?tool=history` /
`?tool=benefits` / `?tool=buyout` / `?tool=tour`. Harassment diary + HP packet
builder share one overlay at `tangerine/15` (tile and intro, ink text): the
lightest tangerine step, distinct from Deposit's `tangerine/30`, because
tomato stays the urgent severity tint there, never identity; reached from
Crisis & help and `?tool=diary` / `?tool=hp`. Succession screener + source of
income kit share one overlay at `mint/50` (tile and intro, ink text): half
Freeze's mint, because green there is a result pattern, never identity;
succession sits in Renewal and moving out, the kit in Before signing, deep
links `?tool=succession` / `?tool=soi`. Affordable lottery pre-check is
`bubblegum/15` (tile and intro, ink text): the lightest bubblegum step,
distinct from benefits at `/25` and the coach at `/40`, because green there is
a result pattern, never identity; reached from Before signing and
`?tool=lottery`. Construction permits, distress flags, and what changed are
record sections, not tools: no identity tint, no atlas row of their own, and
they never move the tool count. Sunlight at breakfast, sleep pattern, and
heat/flood/air are likewise record sections (paper accent, no identity tint;
sunlight gets an atlas arm row because the picker needs a building, sleep and
climate are found from the contents index and `#sleep` / `#climate` links) —
except sunlight counts as a tool in the atlas total because it is a named,
directly tappable capability with its own picker, while sleep/climate are
evidence cards. True monthly cost is `grape/10` (tile and intro, ink text):
the lightest grape step, distinct from buyout at `/20` and the decoder at
`/40`, because sunny stays the primary action and severity colors are never
identity there; reached from Before signing, the results cross-link, and
`?tool=truecost`. Life-layer bands (sleep, heat, flood, air, sunlight
confidence) are pattern bands with reasons, never severity dots, and never
convert complaints to decibels or area bands to a unit reading.
Building future is likewise a record section (paper accent, no identity
tint, contents index and `#future`): sale/mortgage/benefit/carbon signals
each name their input, there is no total score and no default prediction,
lis pendens is named as not checked (County Clerk/NYSCEF, not ACRIS), and
the LL97 dollar figure is a labeled estimate (multifamily factors only).
Scam + broker truth check is `sky/10` (tile and intro, ink text): the
lightest sky step, distinct from tour at `/15` and the screener at `/30`,
because tomato/tangerine there are flag severity, never identity; reached
from Before signing, the results cross-link, and `?tool=scam`; the paste
never leaves the device and flags are patterns, never a scam verdict.
Negotiation leverage card is a record section with an atlas arm row
(paper tile, like sunlight/essentials) and counts as a tool because it is
a named, directly tappable capability with its own inputs; comparison
rents are the visitor's own (no bundled SAFMR/ZORI figure), and its
letter is never collapsed.
15-minute essentials and language/community access are likewise record
sections (paper accent, no identity tint; essentials gets an atlas arm row
because the picker needs a building and counts as a tool like sunlight,
language is found from the contents index and `#language`). Essentials
counts are options on a public list within about 800 m with straight-line
walk estimates labeled — never a walkability score, never desirability
steering; absence copy says the list can miss places, and a category with
no honest public list (retail laundromats) shows why instead of a false
zero. Language access lists services people nearby have needed (ACS
limited-English table by community district, vintage shown) and lets the
visitor choose their own needs; it never infers ethnicity or religion and
never ranks neighborhoods. What changed carries its date in the URL
(`?since=YYYY-MM-DD`) as the one stated exception beside the building link:
a bare date is about the record, not the visitor, and it is what makes a
revisit link bookmarkable without storage.
Severity colors are never tool identity; sunny never means "yellow flag"
(flag tiles use a tangerine dot + label text, not a sunny fill).

### Contrast floors (hard)

- Body/metadata text ≥ 4.5:1; large display (≥24px bold) ≥ 3:1.
- Muted text: `text-ink/70` minimum below 18px (≈6:1 on cream).
  `ink/50–60` is banned for text (decorative only). Placeholder `ink/70`.
  Dates, sources, and caveats are metadata — they get the floor, not less.
- Text on color: ink on sunny/mint/lilac/tangerine-tint/bubblegum; cream only
  on ink or sky-deep (verified). No cream body text on tomato, sky,
  bubblegum, grape, or leaf.
- Severity is never color-only: dot + text label ("Red flags · 3") always.

## Type

Bricolage Grotesque for display, DM Sans for body. Tokens in `index.css`:
display 40/1.05, h1 32/1.1, h2 22/1.2, h3 18/1.3, body 17/1.55,
body-sm 15/1.5 (card bodies), meta 13/1.45 (floor for dates/sources/labels),
micro 12 (uppercase eyebrows only, ink/70+). Nothing below 12px anywhere.
All section headings are the h2 token; checker outcomes are h1 in all checkers. One name per tool everywhere (tab, card, h1, atlas):
Broker fee check / Freeze my rent / Renewal check / Deposit check /
311 coach / Am I protected? / Lease + invoice check / Eviction paper decoder /
Rent-history reader / Benefits check /
Buyout, roommate + sublet / Tour + move-in record /
Harassment diary / HP packet builder / Succession screener /
Source of income kit / Affordable lottery pre-check / Sunlight at breakfast /
True monthly cost / 15-minute essentials / Building future /
Scam + broker truth check / Negotiation leverage card /
Language and community access

## Space, radius, surfaces

4pt spacing scale only: 4/8/12/16/24/32/48. Page padding 16px on mobile;
24 between groups, 12 within a group (proximity is grouping). Card padding
20 mobile / 24 sm; inner rows 12–16. Max nested inset 48px per side.

Radius: hero 24, card 20, inner/row/input 14, chip/pill full, badge 8.

Surfaces replace the old one-size `.pop` (kept as a legacy alias during
migration, deleted when its last use converts):

- `.surface-hero` — radius 24, 3px ink border, 6px hard shadow. Landing hero,
  results hero, checker outcome only. Max one per screen.
- `.surface-card` — radius 20, 2.5px border, 3px shadow. Primary cards,
  atlas/entry cards, flag summary.
- `.surface-flat` — radius 14, 1.5px `ink/25` border, no shadow, paper bg.
  Evidence rows, accordion bodies, deeper-record sub-cards, compare rows.
  This is the evidence-layer flattening; brand loudness stays on
  hero/landing/outcome.
- `.btn-primary` sunny / `.btn-secondary` paper, same geometry, press
  translate. `.chip` full radius, 2px border, no shadow.

## Touch and motion

Interactive minimum 44px tall; primary actions, checker choices, nav, and
official-route rows 48px. Icon-only buttons 44×44 minimum.

Motion budget: animate state change only (accordion expand 200ms, pin, tab,
sticky-bar slide) plus the mascot's mood settle. No headline word-tumble, no
below-fold reveal stagger. `prefers-reduced-motion` is respected everywhere,
including smooth scroll becoming auto.

## Information hierarchy

Apple/Google discipline: answer first, evidence second, everything findable.

- **Landing:** search above the fold at 360×640 (mascot small, inline, never
  stacked above search), trust strip directly under search ("No login ·
  Nothing stored on our servers · Public records, not advice" — body size,
  not fine print), example + real demo building, language strip, then the
  capability atlas grouped by journey (Before signing / Living there /
  Renewal / Moving out / Crisis & help). Roadmap rows are muted, separate,
  non-tappable, and never counted in headline numbers. Coverage claims are
  honest ("building story in all languages; checkers in English first").
- **Results:** hero with flag counts first, failed-sources warning as a
  severity card (never a footnote), contents index (name + count + severity
  dot), story display-capped to one paragraph, flags, actions, then evidence
  accordions. Accordion headers carry icon, title, count, severity dot+label,
  and the section's one-line caveat. Red sections default open; quiet sections
  collapse to their header. Content stays in the DOM (find-in-page works,
  print expands all). A slim sticky bar (address + counts + Compare + Ask +
  disclaimer affordance) replaces the floating Ask button.
- **Checkers:** one question at a time, progress shown, letters/scripts never
  collapsed by default, official routes as full-width 48px rows.

## Print

Print hides chrome (header, capsule, tray, sticky bar), expands every
accordion, uses flat borders with no shadows, and keeps address, date,
sources, and disclaimer on the page.
