# Installed Claude Code skills

Installed 2026-12-29 for the NYC Rent Hub brand/illustration pass.
Copies are vendored (not symlinks, not submodules) so a Claude Code
session that clones this repo gets the exact versions below — same
pattern as `~/workspace/portfolio-source/.claude/skills/README.md`.
Update by re-copying from upstream; do not edit these files in place.
`DESIGN.md` (Windowlight) outranks every skill here: where a skill's
default conflicts with it, DESIGN.md wins.

| Skill | Upstream | Vendored commit | Licence |
| --- | --- | --- | --- |
| `frontend-design` | github.com/anthropics/skills (`skills/frontend-design`) | `719bc4d` (2026-12-22) | Apache-2.0 (`LICENSE.txt` in folder) |
| `hallmark` | github.com/Nutlope/hallmark, copied from portfolio-source | `04977e1` (2026-11-11) | MIT |
| `impeccable` | github.com/pbakaus/impeccable, copied from portfolio-source | `98b3a9d` (2026-12-29) | Apache-2.0 |
| `logo-design` | github.com/kaankiziltug/logo-design-skill (`skills/logo-design`) | `9e92d67` (2026-12-07) | MIT (see trim note) |
| `icon-design` | github.com/ArnavPuri/designskills (`skills/icon-design`) | `a2196ab` (2026-12-12) | MIT |
| `accessibility-audit` | github.com/cuellarfr/design-skills (`skills/accessibility-audit`) | `7e25e66` (2026-09-30) | MIT |
| `gsap-core`, `gsap-react` | github.com/greensock/gsap-skills (`skills/gsap-*`) | `aed9cfd` (2026-04-21) | MIT |

Notes / adaptations (the only deviations from upstream):

- `logo-design` is **trimmed**: `assets/library/` (1,432 third-party
  trademarked logos, ~14 MB, explicitly *not* MIT — see its
  `TRADEMARKS.md`, kept in the folder) was not vendored into this
  public repo. SKILL.md, references, templates and the Python
  scripts are complete; `search_library.py` / `build_catalog.py`
  need the excluded library, so do not run those two — the
  svg_audit / preview_sheet / concept_sheet / export_variants /
  render_png scripts work without it. References to studying the
  library mean upstream, not this copy.
- `LICENSE` files were copied from each upstream repo root into
  `icon-design`, `accessibility-audit`, `gsap-core`, `gsap-react`
  and `logo-design` (upstream keeps one licence at repo root).
- `icon-design` mentions a sibling `image-generation` skill that is
  **not installed** — ignore that section; this repo is Lucide-first
  (`lucide-react` in package.json), custom SVG only when Lucide has
  no match. Its `.agents/design-context.md` prerequisite maps to
  this repo's `DESIGN.md`.
- `hallmark` on this existing design: audit verb only
  (`/hallmark audit <path>` reports; static check
  `node .claude/skills/hallmark/scripts/sloplint.mjs <path>`).
  Its image generation is opt-in via a `TOGETHER_API_KEY` env var —
  do not set or use one without Rahul's say-so. Browser checks need
  `puppeteer-core` + Chrome.
- `impeccable`: use the vendored copy only, never unpinned
  `npx impeccable`. Its launcher downloads a versioned engine binary
  from github.com/pbakaus/impeccable releases on first run (same
  behaviour as the portfolio copy) — expect that download, or set
  `IMPECCABLE_BIN` to a preinstalled engine.
- `gsap-react` recommends `@gsap/react`, which is **not** in
  package.json. The `gsap.context()` + `ctx.revert()` pattern in the
  same skill needs no new dependency; do not add one casually.
- Vetting (2026-12-29): every SKILL.md above was read in full;
  scripts were grepped for credential access / network calls. No
  skill instructs credential exfiltration or disabling safety.
  Network touches are the disclosed ones: Hallmark's opt-in Together
  image API, Impeccable's engine download, font/photo URLs inside
  Hallmark test fixtures.
