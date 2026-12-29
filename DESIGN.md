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

## Theme: Stoop Sheet (Dec 29, 2026 revamp)

One coherent system chosen by craft fit, not popularity (research:
`ui-revamp-research.md`, audit: `ui-revamp-audit.md` in the goal hidden
files). Spine: **GOV.UK/NHS/USWDS civic clarity** (answer summary with jump
links, accordion contract with Show/Hide words, summary-list facts, flat
evidence). Hands: **Duolingo** (ledge only on pressables, colour-as-vocabulary,
flat few-shape artwork). Eyes: **Transit/Citymapper** (glanceable rows,
end numbers, muted map + sheet). Conscience: **JustFix** (plain language,
print/language/mobile-only access). Furniture: **Apple grouped lists / M3
sheets** (inset hairline groups, concentric radius). Rejected: Linear/Raycast
density, glass/blur, swipe actions, dark SaaS, gamification anxiety.
Skyline Civic's palette/type/contrast floors survive; its ledge-on-everything
hierarchy does not — every card shouted, so the answer didn't.

**Idea: one loud flat Answer Sheet on a quiet stoop of grouped evidence
rows. Pressable things have a ledge; evidence is flat; numbers are
departures; motion only explains where things went.**

Semantic aliases (shadcn names, our values, in `@theme`): background=cream,
foreground=ink, card=paper, primary=sunny/ink, muted-foreground=ink/70 floor,
destructive=tomato-ink on tomato/12 (never a filled red button),
border/input=ink hairline, ring=sky-deep. No dark mode: severity tints,
print, sunlight readability are validated light-only.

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
- Every collapsed row: icon tile + title + one-line caveat + severity
  dot+word+count (or count) + **Show/Hide word** + chevron. Full caveat
  repeats as first line inside the body. Never truncate caveats.
- Show all / Hide all above the first group. Bodies stay in DOM (`hidden`)
  for find-in-page; print expands all. One level only, no nested accordions.
- Map's proper place: first row of Living here; closed = one row, opening
  mounts the lazy canvas; hero "See in 3D" lands there and opens it.

### Motion language (GSAP)

Motion explains state change only; never gates reading, never splash,
vertical scroll always wins. Transform/opacity only, except accordion
height (one panel at a time). GSAP core is lazy/dynamic where new; no
ScrollTrigger, no parallax, no counting numbers, no stagger on evidence.

| Interaction | Spec | Reduced motion |
|---|---|---|
| Press (ledge collapse) | 0–80ms snap | same (feedback) |
| Accordion open/close | 320/240ms power3.out/power2.inOut, height + inner fade | instant, opacity ≤120ms |
| Answer reveal (once) | opacity + 6px rise, ≤400ms total | opacity only |
| Mascot settle | 300ms soft overshoot, none on crisis | static |
| Sheet/segment slide | 240–380ms cubic-bezier(.32,.72,0,1) | instant |

Reduced-motion is checked at interaction time, not only load.

## Color: one meaning each

Palette hexes are fixed; roles are binding. A color outside its role is a bug.
Tokens live in `src/index.css` (`@theme`). Contrast verified Dec 16, 2026
(WCAG luminance): ink on cream 11.9:1, ink on paper 12.8:1, ink on sunny
8.2:1, paper on sky-deep 4.56:1, ink/70 on cream 4.86:1.

| Token | Hex | Role |
|---|---|---|
| ink | `#26324b` | text; borders/shadows at low alpha only |
| cream | `#eff6ec` | page background (soft skyline green-cream) |
| paper | `#ffffff` | card background |
| sunny | `#ffc800` | primary action / active state ONLY |
| tomato | `#ff4b4b` | red-flag severity ONLY (ringed dot, border, `tomato/12` tint) |
| tomato-ink | `#c6283c` | red-flag label text |
| tangerine | `#ff9600` | yellow-flag severity accent ONLY |
| tangerine-ink | `#9a5200` | yellow-flag label text |
| leaf | `#46a302` | green-flag severity accent (ringed dot/border) |
| leaf-ink | `#357a00` | green-flag label text |
| mint | `#b8f28b` | Freeze identity + green tint |
| sky | `#1cb0f6` | info accent, selected tint base — never text-bearing |
| sky-deep | `#1479c9` | links, focus ring, text-bearing blue (paper on it 4.56:1) |
| grape / lilac | `#ce82ff` / `#f0e2ff` | Renewal identity (lilac bg, ink text) |
| bubblegum | `#ff86d0` | Story / Ask identity accent |

Severity rendering is one dialect everywhere (results, every checker outcome,
VibeCard, skeletons): red = `tomato/12` fill + tomato ringed dot + tomato-ink
label; yellow = `tangerine/15` fill + tangerine ringed dot + tangerine-ink
label (never solid sunny — sunny is the primary action); green = `mint/45`
fill + leaf ringed dot + leaf-ink label. Dot + word + count always; never
color-only. Selected choice ≠ primary action: `sky/12` fill + 2px sky-deep
border + check; sunny is reserved for commit/active.

Tool identity (icon tile + entry tint, ink text always) keeps its existing
assignments — Story bubblegum, Broker fee sunny, Freeze mint, Renewal lilac,
Deposit `tangerine/25`, 311 coach bubblegum, Protected `sky/25`, Lease
sky-deep (paper text), Eviction `grape/35`, History ink (paper text),
Benefits `bubblegum/25`, Buyout `grape/20`, Tour `sky/15`, Diary/HP
`tangerine/15`, Succession/SOI `mint/50`, Lottery `bubblegum/15`, True cost
`grape/12`, Scam `sky/12` — with the audit fixes: Freeze intro is mint (not
Lease blue), lilac is Renewal only (never generic hover/footer), and identity
tints are decoration beside an icon + name, never the only differentiator.
All other DESIGN.md rules about which tools exist, where they are reached
from, deep links, record sections vs tools, pattern language, and honest
limits are unchanged by the theme redesign.

### Contrast floors (hard)

- Body/metadata text ≥ 4.5:1; large display (≥24px bold) ≥ 3:1.
- Muted text: `text-ink/70` minimum below 18px (4.86:1 on cream).
  `ink/50–60` is banned for text (decorative only). Placeholder `ink/70`.
- Text on color: ink on sunny/mint/lilac/tangerine-tint/bubblegum; paper only
  on ink or sky-deep (verified). No paper body text on tomato, sky,
  bubblegum, grape, or leaf.
- Severity is never color-only: ringed dot + text label ("Red flags · 3").

## Brand mark and building artwork

- **Brand mark (no face, ever):** three chunky rounded skyline buildings on
  two stoop steps in one silhouette — tall center tower with a sunny lit
  window grid, shorter side buildings, arched door, round sun disc behind. Flat fills from the palette, no outlines thinner than the shapes,
  readable at 16px favicon size on a cream rounded-square tile (never
  transparent). Same geometry in masthead, favicon, and OG image.
- **Vibe the mascot** stays, redrawn Duolingo-grade: flat vector, chunky
  rounded-rectangle body, bold simple silhouette, one flat shade step on the
  side wall + soft top highlight (shader-like flat shading, no gradients in
  UI chrome), pill floor shadow, lit windows, arched door, stroke face.
  Mood palettes derive from theme hues (happy bubblegum tint, mixed sunny
  tint, worried sky tint, searching mint tint) — no off-token pastels.
- **Backdrop:** flat skyline silhouette along the bottom edge (ink at 6%),
  one sunny sun disc and two rounded clouds at low alpha. No blobs, no dot
  grid, no saturated decoration behind evidence.
- **3D map clay:** ground = cream family, neighbors = warm stone ramp,
  exact building = sunny, selected = bubblegum tint, floor band = bubblegum,
  outline = ink/30. Skeleton colors match loaded colors.

## Type

Nunito (rounded, chunky — Duolingo-adjacent warmth) for display and body, weights 400/600/700/800/900, with "Noto Sans", system-ui fallbacks for the 41 languages. Sentence-case bold buttons, never uppercase (second-language readers, caseless scripts). Tokens in `index.css`:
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
24 between groups, 12 within a group. Card padding 20 mobile / 24 sm.

Radius from one base (`--radius: 1rem`): badge 8, inner/button/input 16,
card 20, hero 24, chip/pill full. Chunky and consistent — no 12/14/17.6px
one-offs.

Elevation is the Duolingo ledge: a solid vertical bottom edge, never a
diagonal offset, never blur. Vertical-only is RTL-neutral; press collapses
the ledge with `translateY` (no `translate-x` anywhere).

- `.surface-hero` — radius 24, 2px `ink/12` border, ledge `0 4px 0 ink/10`.
  Landing hero, results hero, checker outcome/intro only. Max one per screen.
- `.surface-card` — radius 20, 2px `ink/12` border, ledge `0 3px 0 ink/8`,
  paper bg. Primary cards, atlas/entry cards, flag summary.
- `.surface-flat` — radius 16, 2px `ink/8` border, no shadow, paper bg.
  Evidence rows, accordion bodies, sub-cards. Quiet by design.
- `.btn-primary` sunny with darker-sunny ledge `0 4px 0 #d9a400`;
  `.btn-secondary` paper with `0 4px 0 ink/15`; same geometry, radius 16,
  press = translateY(3px) + ledge to 1px.
- `.chip` full radius, 2px `ink/12` border, paper, ledge `0 2px 0 ink/10`.
- `.segmented` capsule on `ink/5`; active segment sunny with ledge.
- Icon tiles: radius 16, 2px `ink/10` border, identity tint, ink icon
  (Lucide strokeWidth 2.5, sizes 18/20/22 by context).

## Touch and motion

Interactive minimum 44px tall; primary actions, checker choices, nav, and
official-route rows 48px. Icon-only buttons 44×44 minimum.

Motion budget: the GSAP motion table in the theme section. No headline
word-tumble, no below-fold reveal stagger. `prefers-reduced-motion` is
respected everywhere, including smooth scroll becoming auto.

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
- **Results:** hero answer sheet open on top (flag counts, top flag,
  disclaimer, actions), failed-sources warning directly under it, five group
  chips, then grouped collapsed rows per the collapse contract above.
  Sticky bar: Groups jump + severity counts + Ask + Compare (address only
  where it fits, never truncated to an ellipsis on phones).
- **Checkers:** one question at a time, progress shown, letters/scripts never
  collapsed by default, official routes as full-width 48px rows.

## Print

Print hides chrome (header, capsule, tray, sticky bar), expands every
accordion, uses flat borders with no shadows, and keeps address, date,
sources, and disclaimer on the page.
