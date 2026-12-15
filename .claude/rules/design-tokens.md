---
paths:
  - 'docs/design-tokens.json'
  - 'src/styles/**/*.css'
  - 'src/styles/tokens.spec.ts'
---

# Design tokens

- `docs/design-tokens.json` is the single source of design values: 3-tier DTCG (primitive → semantic → component), with `com.lemony.contrast` pairs.
- Project its values by hand to CSS custom properties in `src/styles/tokens.css`; `src/styles/tokens.spec.ts` checks the two agree.
- In `src/styles/app.css`, use only `var(--…)`, never literal values.
- `harness.config.yml` excludes `src/styles/tokens.css` from the hardcode scan (`design_tokens.scan_exclude`), because that file holds the projection.
- A new or changed design value goes into the JSON first, then into `tokens.css`, then the spec. `lemony design-tokens validate` and `lemony design-tokens contrast` must pass.
- Opacity/transparency, glow and shadow values are tokens too: in the JSON (opacity as `$type: number`, glows and shadows as `$type: shadow`), projected to `tokens.css` the same way, never literals in `app.css`.
- Target look: `docs/images/tema-ilustrado.png` is the mockup of the illustrated theme in preparation (translucent panels over an illustration, glows, shadows). It shows where the design values are heading, not the current UI; its tokens are not in the JSON yet. Its «50/11/30» is a typo for 50/10/30.
