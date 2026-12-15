# UI handoff — #4 Tema ilustrado

**Status**: completed

> Owned by the Orchestrator (authored via `grill-ui`). Sibling of the plan. The implementer builds
> from this via the `build-ui` skill; the design QA lens checks the built UI against it at REVIEW.
> Decisions-altitude; text-first; tokens by reference.
> PRD: `docs/prds/tema-ilustrado-2026-12-15.md` (PD1–PD8).
> Base: the approved design of task #1, `.claude/state/tasks/_archive/1/plan/ui-handoff.md`. Every
> section below that says "unchanged" keeps that handoff's decisions as written; this file states
> only what the illustrated theme changes.
> Target look: `docs/images/tema-ilustrado.png` (its «50/11/30» is a typo; the app keeps 50/10/30).
> The requester delegated the design details to the agent ("no tengo mucho tiempo"): every call
> below beyond PD1–PD8 is the agent's, listed under `## Agent-decided design calls` so the gate
> before code shows them.

## 1. Personas / users served

Unchanged: `docs/personas.md` (desktop glancing at the timer; mobile works well, not optimised first).

## 2. Aesthetic direction

**Tone preset**: impact, contained — the illustration carries the colour; the app sits on it as a calm, dark, legible column.
**Dials**: variance = high (was medium: a full-bleed illustration) · motion = still (no animations, as before) · density = low (unchanged)
**Brand references**: the requester's mockup `docs/images/tema-ilustrado.png` and the illustration itself.

- **Background** (PD1, PD2): the requester's illustration, `public/` asset converted from `fondo-pomodoro.webp`, full-bleed behind everything, in every state. The flat dark surfaces of task #1 are gone except as the fallback colour shown while the image loads or when it fails (a dark violet taken from the illustration's centre).
- **Central darkening** (PD4): a radial darkening attached to the app column (it scrolls with the content; it is not part of the fixed background). It is at full strength over the label, time, counter, buttons and divider, and fades to clear only beyond them, as in the mockup. Full strength is black at an opacity of at least 0.75, so even the paused grey time passes 4.5:1.
- **Work**: yellow time (accent, unchanged) with a yellow halo (PD5); label in light grey.
- **Break** (PD3): the same illustration under a cold blue veil over the whole screen; time white with a cyan halo; label yellow. The veil and the central darkening stack.
- **Paused** (PD6): time grey, no halo; label shows the segment name grey and `· En pausa` yellow (unchanged). Background unchanged from the segment's.
- **Typography**: unchanged (system sans, 800, tabular numerals). No new fonts.

## 3. Screen inventory + nav / flow

Unchanged: one screen plus the confirm dialog.

## 4. Per-screen layout

Unchanged column and order. The column now reads as one dark island on the illustration: the
central darkening sits behind blocks 1–3; buttons and preset rows are dark panels (PD4).

## 5. Components

- **Buttons**: the outline buttons get a near-opaque dark fill (panel, PD4) so their text never sits on the drawing; borders unchanged. **Empezar** when stopped (primary, yellow fill) gets a soft yellow glow (PD5). Resume (yellow outline, while paused) gets **no** glow: pause is «se apaga la luz» (PD6), and task #1 kept resume quiet so it does not compete with `En pausa`. Disabled: no glow.
- **Pressed** (outline buttons and preset rows): the panel goes to full opacity in a lighter tone and the border to `text-strong`, with work and break tokens; these replace task #1's `surface-raised` pressed fills.
- **Focus ring**: two-tone, so it shows on any backdrop: the yellow ring plus a dark outer edge (token), outside the control as in task #1.
- **Preset rows**: near-opaque dark panel (PD4), same border, radius and circle. The **chosen** preset keeps its yellow border and yellow circle and adds a soft yellow glow (PD5).
- **Divider** between buttons and presets: unchanged, inside the darkening's full-strength area.
- **Cycle marks and counter**: unchanged.
- **Dialog**: near-opaque dark panel (PD4) with a soft shadow; the backdrop darkens the illustration as before. In a break, its panel takes the break panel tone.

## 6. States

| State | Background | Time | Halo | Label |
| --- | --- | --- | --- | --- |
| Work, stopped/running | illustration + central darkening | yellow | yellow | grey |
| Break, stopped/running | illustration + blue veil + central darkening | white | cyan | yellow |
| Paused (any segment) | as its segment | grey | none | grey name + yellow `· En pausa` |
| Image not loaded | fallback dark violet colour | as above | as above | as above |

## 7. Responsive / breakpoints

- PD7: the illustration covers the viewport, cropped around its centre (the vortex; measured at about 51 % / 50 % of the image), and stays fixed while the page scrolls; the app scrolls over it. iOS Safari ignores `background-attachment: fixed`, so the fixed layer is an element of its own with `position: fixed; inset: 0`, so it does not resize when the toolbar collapses. Its break veil is on the same fixed layer.
- On a 3× portrait phone the 1536 px-tall image is upscaled about 1.6×; accepted for this painterly art.
- Otherwise unchanged (full-width buttons on narrow screens, no overflow from 320 px).

## 8. Motion / interaction

Unchanged: no animations, no transitions. Halos and the veil switch instantly with the state.

## 9. Accessibility

- Target WCAG 2.1 AA, unchanged.
- Contrast is measured against the panel and darkening colours, never against the illustration: every text and control sits on a near-opaque panel or on the full-strength darkening. New contrast pairs cover them, each using the panel or darkening token with its opacity (the contrast tool composites a translucent colour over white).
- Panel opacity is about 0.92 (within PD4's «en torno al 85 %»): at 0.85 the control border fails 3:1 against the panel; at 0.92, or with a lighter border on panels, it passes. The implementer picks whichever makes every pair pass and records it.
- The illustration is decorative: no text alternative, not in the accessibility tree.
- **Forced colours**: browsers keep `url()` images in forced colours, so an explicit `@media (forced-colors: active)` rule hides the fixed illustration layer, the veil and the darkening (`display: none`), on top of task #1's rules; halos and shadows are dropped by the browser. The app then looks as in task #1.
- **Halos**: tight (blur about the digit stroke width), low alpha (≤ 0.35), never wider than the digits' box; they must not soften the digits. Checked in the browser at REVIEW, since the contrast tool cannot.
- Halos never replace a state signal: every state is already told apart by colour of the time, the label text and the disabled/pressed states.

## 10. Microcopy

Unchanged. README caption (PD8): «Tema ilustrado de la app. La ilustración de fondo está generada con IA.» — no longer «en preparación».

## 11. Token reference

`docs/design-tokens.json`. New tokens, all following `.claude/rules/design-tokens.md` (opacity as number, glows and shadows as shadow, the image URL as a token):

- background image: the file `public/fondo-pomodoro.webp`, copied by the implementer from the requester's `fondo-pomodoro.webp`; token `$type: string` holding `url(/fondo-pomodoro.webp)` (DTCG has no URL type), checked to pass `validate` and `tokens.spec.ts`. That the image is a token comes from the PRD's Technical Decisions.
- fallback background colour
- central darkening (colour and opacity at its centre and edge)
- break veil: normal alpha blending (no `mix-blend-mode`), based on `night-900` (task #1's break colour) at a stated opacity; it also covers the fallback colour, so a break reads as a break while the image loads
- panel fill (about 0.92 opacity) for buttons, preset rows and dialog: work based on `ink-800`, break based on `night-800`; pressed fills (work and break)
- focus ring outer edge (dark)
- halo: time work (yellow), time break (cyan); control glow (yellow, softer)
- dialog shadow
- new `com.lemony.contrast` pairs: text and border on panel (work and break), time on the full-strength darkening (work, break, paused), label and counter on the darkening, focus ring against its dark edge

The flat surface tokens of task #1 that nothing uses any more are removed.

## Agent-decided design calls

The requester settled PD1–PD8 and delegated the rest. The agent decided:

1. Variance dial raised to high (full-bleed illustration); tone preset impact, contained.
2. Fallback background colour: a dark violet from the illustration's centre, while the image loads or if it fails.
3. Central darkening as a radial gradient behind label, time and counter; it stacks with the break veil.
4. Outline buttons get a near-opaque dark fill (in the mockup they already read as filled).
5. Glow on Empezar only as primary (stopped); none on resume (paused) or when disabled.
6. Dialog: near-opaque panel plus a soft shadow; break tone in breaks.
7. Contrast is measured against panel and darkening colours, not the illustration.
8. Fixed background as its own element because of iOS Safari.
9. Forced colours: illustration and all effects hidden; task #1's rules apply.
10. README caption wording (PD8).
11. The image is shipped converted from the requester's webp, kept as webp (~200 KB).

## Tightened after the critique

The UI Designer's critique (needs changes, 12 findings) was resolved by the agent, under the
requester's delegation of design details:

1. Panel opacity about 0.92 (or a lighter border on panels) so the border passes 3:1; pairs measured with the tool's composite over white.
2. Two-tone focus ring (yellow plus a dark outer edge), with its own contrast pair, because the ring lands on the illustration.
3. The central darkening scrolls with the column, is full strength over label, time, counter, buttons and divider, and is at least 0.75 black there.
4. The divider sits inside that full-strength area (the mockup reads that way).
5. Explicit forced-colours rule hiding the illustration layer, veil and darkening, since browsers keep `url()` images.
6. Pressed state: full-opacity lighter panel and `text-strong` border, work and break tokens, replacing `surface-raised`.
7. Break veil: normal alpha over `night-900`, on the fixed layer, also over the fallback colour; break panel based on `night-800`.
8. Halo limits: tight, alpha ≤ 0.35, within the digits' box; checked in the browser at REVIEW.
9. Background image: `public/fondo-pomodoro.webp`, token `$type: string` with `url(...)`; credit to the PRD, not the rule.
10. Fixed layer `position: fixed; inset: 0`; the 1.6× upscale on 3× phones is accepted.
11. No glow on Empezar as resume (paused): changes agent call 5, consistent with PD6 and task #1.
12. `.claude/rules/design-tokens.md` will be stale once this lands («in preparation», «not in the JSON yet»): the plan updates it through the Architect at closeout.

## Open questions

None.
