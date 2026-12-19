# Progress — task #6

PRD: docs/prds/tramos-medios-2026-12-19.md
Kind: feature
Spikes: 0/0/0
Mode: step-by-step
Auto-commit: off
Agent-decided: shown (gate)
Agent-decided calls: 7 shown, 0 changed

## Status

Group 1 implemented (T1, T2 ticked), all staged, nothing committed (auto-commit off). Awaiting the group-1 checkpoint.

## Active subtask

None — group 1 done; next action: the Orchestrator's human checkpoint for group 1.

## Blockers

None.

## Decision log

- T1: `'medium'` added to `PresetId` and `PRESETS` (last row, 20/4/12). Red: the presets test in `src/core/pomodoro.spec.ts` expected four rows. Green: the data change.
- The data change also broke `src/ui/preset-view.spec.ts` (it pins the full list and `PRESETS.length === 3`), so its update (T2's view assertions) landed in the same green step as T1. The view is data-driven (`presetItems` maps `PRESETS`), so T2's view and announcement assertions and the `'medium'` mid-segment confirmation test passed when first written. They describe behavior that already works; they did not drive new code.
- To prove they catch mistakes, I mutated the medium preset to 21/5 with a hand probe: 4 tests failed (presets list, view rows, announcement, confirm-medium). The file was restored afterwards.
- Verify: tsc, eslint, vitest 318/318, vite build, npm audit 0 vulnerabilities. Real run: headless Chrome via CDP against the user's dev server on :5173. Four rows; the medium row shows «Tramos medios», 20/4/12 and the description. Its circle is the same width as 25/5/15 (76px). Choosing it while stopped: 20:00, the announcement, and it is the only row marked chosen. Choosing it mid-segment opens the dialog; Cancel keeps Clásico running; Confirm gives 20:00 stopped with medium chosen. No console errors.

## Step log

- step 1/1 — anchor 66e5a56b27ac36eeb08c837ec258354843cf319d — APPROVE (criteria 2/2, gates 0/0 (basis: undeclared), passes 1/1) — checkpoint OK

## Review evidence — step 1

Reviewer (fresh), per-step, anchor 66e5a56b27ac36eeb08c837ec258354843cf319d. Verdict: APPROVE.

- Gates re-run: typecheck, lint, vitest 318/318, build, npm audit (0 vulnerabilities): all green.
- Real run: headless Chrome dump of the dev server on :5173 shows four preset rows; the last is «Tramos medios», 20/4/12, «Trabajo 20 min · Descanso 4 min · Descanso largo 12 min»; Clásico is the only pressed row by default.
- Hand probe (advisory; group declares no risk): src/core/presets.ts:16 longBreak 12 -> 13 killed by 3 tests (presets list, view rows, announcement). File restored; index untouched.
- senior-review over src/core/presets.ts: no findings. Change is data-only; consumers (preset-view, screen, pomodoro) are data-driven on PRESETS / PresetId; no persistence of presetId.
- External effects: none (additive).
