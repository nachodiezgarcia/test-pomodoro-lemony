# UI handoff — #6 Preajuste «Tramos medios»

**Status**: completed

> Owned by the Orchestrator (authored via `grill-ui`). PRD: `docs/prds/tramos-medios-2026-12-19.md` (PD1–PD3).
> The requester delegates design details once the big calls are made; nothing new is designed here.

## 1. Personas / users served
Unchanged: `docs/personas.md`.

## 2. Aesthetic direction
Unchanged: the illustrated theme of task #4 (its handoff is at `.claude/state/tasks/_archive/4/plan/ui-handoff.md` on `main` since #4's closeout; this branch was cut before it, where it does not exist yet — read it from `origin/main`; its later sections win).

## 3. Screen inventory + nav / flow
Unchanged: one screen and the confirm dialog.

## 4. Per-screen layout
The preset list gains a fourth row, last, after «Tramos cortos» (PD2). Same column width and spacing between rows.

## 5. Components
A preset row exactly like the others (PD3): circle `20/4/12`, underlined title «Tramos medios», description «Trabajo 20 min · Descanso 4 min · Descanso largo 12 min»; same panel, hover transition (PD12 of task #4), chosen style with glow, pressed state, and the confirm dialog when a segment is halfway. `20/4/12` is the same width as `25/5/15`: no sizing change.

## 6. States
As the other rows: normal, hover, pressed, chosen, focus, in work and in break.

## 7. Responsive / breakpoints
Unchanged rules; the list is one row longer, so short windows and phones scroll about 90 px more; no layout change (accepted, PRD risk). Meteors size to the viewport, not the column, so they are unaffected.

## 8. Motion / interaction
Unchanged (the preset hover transition applies; reduced motion instant).

## 9. Accessibility
Unchanged: the row joins the group «Duración de los tramos» as another toggle button; same accessible name pattern as the others.

## 10. Microcopy
- Title: «Tramos medios»
- Circle: «20/4/12»
- Description: «Trabajo 20 min · Descanso 4 min · Descanso largo 12 min»

## 11. Token reference
`docs/design-tokens.json`; no new tokens expected.

## Tightened after the critique
- §2: path to task #4's handoff corrected (it lives on `main` after #4's closeout).
- §5: circle width stated (same as `25/5/15`).
- §7: extra scroll quantified (~90 px).
- The list order (25, 50, 15, 20) is the requester's PD2, not a gap.

## Open questions
None.
