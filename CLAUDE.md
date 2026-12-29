# NYC Rent Hub (building-vibes)

React 19 + Vite + Tailwind 4 + GSAP + MapLibre. Civic, phone-first
(360px) renter tools, 41 languages incl. RTL, no login.

**`DESIGN.md` is the locked system (Windowlight) and outranks every
skill below.** Read it before any UI/brand work: no face on the logo,
one lit window / one yellow action, pattern language never verdicts,
logical properties only (`ms-/me-/ps-/pe-/start-/end-`), mascot
quarantined to empty/help states. Deploy follows `DEPLOY.md`
(gh-pages branch; pushing `main` alone does not deploy) — verify the
live bundle before claiming anything is live.

## Skills installed for this repo (`.claude/skills/`)

Use them; do not just have them installed. Provenance, licences and
adaptation notes: `.claude/skills/README.md`. Never edit vendored
skills in place; re-copy from upstream to update.

Brand / illustration pass, in the order they usually fire:

- Shaping or reshaping a surface, "does this read templated":
  `frontend-design` (Anthropic) for the plan-then-critique pass —
  its anti-default list is a check, not a redesign licence;
  DESIGN.md's pinned direction wins. Then `impeccable`
  (`critique` / `audit` / `polish` / `adapt` / `animate` verbs;
  detector: `./.claude/skills/impeccable/scripts/impeccable detect src/`
  — vendored copy only, never unpinned `npx impeccable`) and
  `hallmark` audit-only on this existing design
  (`/hallmark audit <path>` reports; `sloplint.mjs` static check).
  Waive findings on the record when DESIGN.md deliberately
  disagrees — do not silently "fix" the brand to satisfy a linter.
- Logo / favicon / app icon / brand mark (the stoop mark, window
  motif): `logo-design` — black-first geometric SVG, 16px /
  one-colour / reversed tests, concept checkpoint before building a
  kit. Its reference-logo library is deliberately not vendored
  (trademarks); `search_library.py` will not work here, the audit /
  preview / export scripts will.
- UI icons and spot illustration: `icon-design` for grid, stroke
  and optical rules — but Lucide first (`lucide-react`); draw custom
  SVG only when Lucide has no match, matched to its 24px / 2px
  stroke. Decorative icons `aria-hidden`, icon-only buttons labelled
  with a 44px target. Ignore its `image-generation` section (not
  installed).
- Accessibility, every brand change: `accessibility-audit`
  (WCAG 2.2 AA) — contrast of windowlight yellow / stoop ink pairs,
  focus visible, 24px AA target floor (44px aim), colour never the
  only signal (severity = dot + word + count), reduced motion,
  320px reflow with long translations.
- Motion: `gsap-core` (tweens, easing, `gsap.matchMedia()` for
  reduced-motion) + `gsap-react` (scope + cleanup; the
  `gsap.context()` pattern — `@gsap/react` is not a dependency, do
  not add it without a reason). One orchestrated moment, not
  scattered entrances; motion answers an action or it goes.
