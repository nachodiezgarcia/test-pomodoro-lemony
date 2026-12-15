# Task #1 — Temporizador Pomodoro de una sola página

PRD: docs/prds/pomodoro-timer-2026-12-14.md
Kind: feature
Spikes: 1/0/0
Mode: all-at-once
Auto-commit: off
Agent-decided: shown (gate; checkpoint: hueco de 0,1 s entre pitidos, los tres terminan si el primero ya sonó)
Agent-decided calls: 26 shown, 0 changed

## Progress

- Grill closed (/define); PRD completed. Issue #1 opened, branch harness/1-pomodoro-timer.
- UI design done (grill-ui + two UI Designer critiques); plan written (11 tasks, 5 groups).
- Gate before code passed: all-at-once, auto-commit off.

## Implementation (Implementer, all-at-once, auto-commit OFF — staged save-points)

Status: design-review fix 2 (forced-colours segment label) done, committed and pushed. Next: Orchestrator → re-REVIEW (UI Designer).

### Decision log
- T1: deps installed exactly vite, typescript, vitest, eslint, @eslint/js, typescript-eslint (+ @lemoncode/lemony kept). Scripts dev/build/typecheck/test/lint; `build` = tsc --noEmit && vite build. Vitest env node, `passWithNoTests` so the empty project is green. `dist/` added to .gitignore. tsconfig strict + noUncheckedIndexedAccess.
- T2: `Pomodoro` class (src/core/pomodoro.ts) with injected `now()`; keeps `endsAt`, remaining = endsAt − now. `formatTime` ceil seconds, clamps at 00:00. Tracer page in src/main.ts (setInterval 250 ms).
- T3: pause stores `pausedRemaining`; start resumes from it with a new endsAt; reset clears both → stopped (no pause trace).
- T4: `tick()` loops while endsAt <= now; each next segment starts at the previous endsAt; returns started segments in order (audio + announcements react to it). cyclePosition increments on work end, resets to 0 when a work starts after a longBreak. Multi-skip test passed on first run (covered by the loop) — kept as a PD5 guard.
- T5: src/core/presets.ts (PRESETS with ids classic/long/short + titles). `selectPreset` → applied | needs-confirmation | unchanged; `confirmPreset` sets preset + reset() (segment in course at that moment). Cancel = not confirming (no core call).
- T6: src/ui/present.ts `present(snapshot) → View` (segmentLabel, paused, time, start/pause/reset enabled, startVariant, counterText, counterLabel, marks[], documentTitle, surface). Theme split into two axes: `surface` work|break + `paused` flag, because a paused break keeps the bluish surface (§2/§6) while time/label go muted. Segment names in src/ui/labels.ts.
- T7: static markup in index.html (data-ref / data-control hooks), src/ui/screen.ts thin binding, src/styles/app.css. tokens.css = semantic (resolved literals) + component (var() to semantic) as CSS custom properties, generated once and guarded by src/styles/tokens.spec.ts (loads `tokens.css?raw`; needed `test.css: true` in vite.config.ts because Vitest blanks CSS otherwise; no @types/node so no fs).
  - DEVIATION: `lemony design-tokens validate` flags tokens.css itself (the declaration file must hold raw values) → added `design_tokens.scan_exclude: [src/styles/tokens.css]` to harness.config.yml (the documented knob). validate + contrast green.
  - No border-width token exists: control strokes and marks reuse `--space-ring-width` (2px) — noted as a side-finding for the token file. Hairlines 1px.
  - Layout judgment: whole column (block 1–4 + presets) centered as one flex column with min-height 100svh; on low windows it scrolls. Mobile buttons: 3 equal grid columns (minmax(0,1fr)), padding sm; ≥30rem natural width, padding lg.
  - Focus hand-off: pure `focusAfterPress` (src/ui/focus.ts, tested); Screen applies it only if the pressed button had focus.
  - Headless Chrome screenshots checked at 1280×800, 320×640 (iframe) and 568×320: no overflow after fixing the button row.
- T8: src/ui/announce.ts — segmentStartMessage, actionMessage (Reiniciado with segment + full duration), minuteWarning(prevRemaining, snapshot): speaks when ceil-minutes drop into 1..15, running only, never when elapsed < 1 min; a multi-minute jump speaks once. Hand probe: removing the first-minute guard kills 1 test (restored). Screen.announce clears then fills the live region after 100 ms so repeats are re-read. main.ts: if tick started segments → announce the last «Empieza …», else minute warning.
  - Process note: one red→green for minuteWarning ran in a single call (red observed first); compensated by the hand probe above.
- T9: src/ui/preset-view.ts (presetItems, presetAnnouncement; tested). DOM: `role=group aria-label="Duración de los tramos"` container in index.html; Screen.buildPresets creates `<button aria-pressed>` rows with aria-labelledby → title (so the name is the title only, not the description) and aria-describedby → description; circle aria-hidden. Direct change when stopped → «Tiempos: …» announcement. Forced colours: chosen row + circle get a double stroke. Screenshot-checked at 1280 and 320.
- T10: native `<dialog>` in index.html (aria-labelledby/-describedby, Cancelar has autofocus + explicit focus after showModal). Screen.confirm(trigger) → Promise<boolean>; Escape = native cancel → close → false; on close focus returns to the pressed preset (both outcomes). Confirm → core.confirmPreset (segment in course at that moment) → update → «Tiempos: …» announced (judgment: same announcement as a direct change; design lists no separate confirm message). Dialog bg switches to raised-break on break surfaces; transparent 1px border so forced colours draw an edge.
- T11: src/audio/beep.ts `Beeper(createContext, now)`: arm() creates-or-resumes (also resumes a context born suspended; resume rejection → console.warn); schedule(endsAt) cancels the pending one and starts a sine 880 Hz 0.2 s with 10 ms ramps at ctx.currentTime + (endsAt − now)/1000; cancel() stops only a beep whose start is still ahead (one already sounding is left to finish, so the next-segment reschedule doesn't cut it). main.ts: Empezar → start, arm + schedule inside the click (try/catch: timer works without audio); tick transition → schedule; Pausar/Reiniciar/confirmed preset → cancel.
- Verify: build ✅ · typecheck ✅ · lint ✅ · tests ✅ 163 (8 files) · coverage N/A (no provider; adding one breaks the PRD's closed dependency list) · npm audit ✅ 0 · design-tokens validate ✅ / contrast ✅ 23 pairs.
  - Real run: `vite preview` + headless Chrome over CDP (trusted Enter/Escape key events; test-side Date.now skew + recording AudioContext wrapper injected via addScriptToEvaluateOnNewDocument — no app change). 22 checks pass: load state, Empezar (focus → Pausar, title, «En marcha», beep at +1500 s / 0.2 s), Pausar (focus → Empezar, resume variant, beep stopped), dialog (focus Cancelar, Escape → unchanged + focus back, Finalizar → applied/stopped/focus kept/«Tiempos: …»), direct preset change, auto transition (Descanso, break surface, beep re-scheduled +298 s), catch-up to Descanso largo (marks full), marks empty after it, «Quedan 14 minutos», Reiniciar. No console errors (fixed a /favicon.ico 404 with `<link rel="icon" href="data:,">`). Screenshots of break/paused/dialog states match §2/§5/§6.

## Pending manual checks (human, real browser)
- Beep in a hidden tab (PRD Assumption, PD5); keyboard + screen reader on the dialog; forced colours; real phone. Steps in the implementer's return summary.

## Review evidence — pre-gate full pass (Reviewer, REJECT, iteration 1)

Anchor 8ac0157bc37df7b3ea9f9956cf95ce88d6c048c4, staged diff (worktree == index; nothing touched by the review).

- Gates re-run: build ✅ · typecheck ✅ · lint ✅ · test ✅ 163/163 (8 files) · npm audit ✅ 0 · `lemony design-tokens validate` ✅ (tokens.css skipped by scan_exclude) · `contrast` ✅ 23 pairs. `gates` undeclared in harness.config.yml → real-run floor only.
- Real run: `vite preview` + headless Chrome `--dump-dom`: page renders Trabajo 25:00, title Pomodoro, counter label, 3 preset toggles (classic aria-pressed=true). Built JS served 200.
- Mutant probes (all killed): pomodoro.ts:92 `>=`→`>` (2 fail); announce.ts:37 `>`→`>=` (1 fail); beep.ts:47 drop `- this.now()` (3 fail); present.ts:45 `<`→`<=` (1 fail).
- Supply chain: deps exactly vite/typescript/vitest/eslint/@eslint/js/typescript-eslint (+lemony). Lockfile "deletions" are reorder + `dev: true` only. Only install script: fsevents (optional, darwin). eslint 10.17.0 published 2026-12-11 (3 days old) — low hardening note.

### Failing point 1 — the just-ended segment's beep is silenced when the audio clock lags the wall clock
`src/audio/beep.ts:46` `schedule()` calls `this.cancel()` unconditionally; `cancel()` (line 72) stops the pending beep when `pending.at > ctx.currentTime`. On an automatic transition `main.ts:32` reschedules from the 250 ms tick, which fires 0–250 ms after `endsAt` on the wall clock (`Date.now`). The pending beep was placed at `ctx.currentTime + (endsAt − now)/1000` on the audio clock. If the audio clock is behind the wall clock by more than the tick's lateness at that moment (device start-up latency of a freshly created AudioContext — currentTime sits at 0 until rendering starts — or ordinary audio/system clock drift over a 25–50 min segment), `pending.at > currentTime` is still true and the beep that should be sounding right now is stopped before it starts: no beep at the end of that segment (PD5 / T11).
Reproduction (scratch test, not in the repo): schedule at endsAt=25 min with currentTime 0; set wall clock to endsAt+120 ms and currentTime to 1499.92 (200 ms lag); call `schedule(endsAt + 5 min)` → first oscillator stop(1499.92) < start(1500) → silent. Test passes (i.e. bug confirmed).
Fix direction: the transition reschedule must not cancel the beep of the segment that just ended. E.g. remember the wall-clock `endsAt` with `pending` and, in `schedule()`, only cancel when `pending.endsAt > this.now()` (a future segment end), otherwise just drop the reference; keep `cancel()` for Pausar/Reiniciar/confirm. Add a spec with a lagging fake audio clock.

### Failing point 2 — actions between a segment's end and the next tick act on the ended segment
`main.ts:69-73` runs `ACTIONS[id]()` before `update()` (which is what calls `pomodoro.tick()`). In the up-to-250 ms window after `endsAt` (longer if the interval is late): Reiniciar resets the ended Trabajo instead of the Descanso that has begun, so the completed pomodoro is never counted (PD3); Pausar stores a negative `pausedRemaining` (`pomodoro.ts:51`), shows 00:00 «En pausa», and on Empezar the segment ends at once and `schedule()` (clamped to 0) beeps a second time. The same applies to the preset handler (`main.ts:78`/`83`). Fix: process pending transitions before any action — call `update()` (or a tick + its announce/beep side effects) at the start of each control and preset handler, or have the core's actions settle `tick()` first — with a core spec: start, advance past the end without tick, reset → count is 1 and segment is break.

### Advisory (not blocking)
- Specs use `toBe`/`toEqual` rather than `toStrictEqual` (senior-review checklist).
- `presetById` throw path untested (unreachable through types).
- main.ts / screen.ts have no automated tests by plan (no jsdom); DOM behaviour rests on the manual checks still pending for the human.
- Two announcements in one click (segment start from update() + action message) both race through the 100 ms timeout; the second overwrites the first.
- eslint 10.17.0 is 3 days old; the repo sets no npm `min-release-age`.

### Deviations judged
- harness.config.yml `design_tokens.scan_exclude: [src/styles/tokens.css]`: acceptable (documented knob; drift guarded by tokens.spec.ts). Human may want to know a config file was edited.
- vite.config.ts `test.css: true`: acceptable.
- «Tiempos: …» on confirmed change: acceptable (§9/§10 list one preset message).
- Beep `cancel()` only stops a future beep: the intent is right, the mechanism is failing point 1.
- `<link rel="icon" href="data:,">`: fine.
- One red→green in one call, re-proved by hand probe: accepted; my own probe on announce.ts was killed too.

### External effects
- none — new app in an empty repo; nothing published or consumed changes. harness.config.yml change is an additive tool setting.

## Fix-loop iteration 1 (Implementer)

- **Point 1 (beep silenced on a lagging audio clock)** — `Beeper.pending` now carries the wall-clock `endsAt`; `cancel()` (also used by `schedule()`) stops a pending beep only when its end mark is still ahead in real time *and* it has not started on the audio clock. A segment that already ended keeps its beep however far the audio clock lags. `cancel()` from Pausar / Reiniciar / confirmed preset is unchanged for a future beep. Spec: `beep.spec.ts` "keeps the ended segment's beep when the audio clock lags the wall clock" (currentTime 0 at schedule, 120 ms late tick, 200 ms audio lag) — red before, green after.
- **Point 2 (action on an already-ended segment)** — two layers:
  - core: `Pomodoro.reset()` and `pause()` run `tick()` first, so the core is safe on its own (`confirmPreset` goes through `reset`). Specs: Reiniciar past the end → count 1, segment break, stopped, 05:00; Pausar past the end → break paused with 5 min − 100 ms left, never negative.
  - `main.ts`: each control handler and the preset handler call `update()` first (and again after the confirm dialog resolves), so the transition's announcement and beep scheduling happen before the action. Decision: both layers — the core guard alone would swallow the «Empieza …» announcement.
- **Advisory (two announcements in one click)** — `Screen.announce` queues messages issued within the 100 ms window and fills the live region once with them joined by ". ". No spec (DOM wiring in `screen.ts`, untested by design like the rest of that file).
- Gates: `npm run build` (tsc + vite) ✅, `npm run lint` ✅, `npx vitest run` 166 passed ✅, `npm audit` 0 vulns ✅, `lemony design-tokens validate` ✅ (133 tokens), `contrast` ✅ (23 pairs). Real run: `vite preview` serves HTML + JS 200; the timing paths themselves need the manual browser check above.

## Review evidence — pre-gate full pass (Reviewer, REJECT, iteration 2)

Anchor 8ac0157bc37df7b3ea9f9956cf95ce88d6c048c4, staged diff (worktree == index before and after the review; probes restored, `git status` clean of unstaged changes).

- Gates re-run: build ✅ · typecheck ✅ · lint ✅ · test ✅ 166/166 (8 files) · npm audit ✅ 0 · `lemony design-tokens validate` ✅ 133 tokens (tokens.css skipped by scan_exclude) · `contrast` ✅ 23 pairs. `gates` undeclared → real-run floor only.
- Real run: `vite preview --port 4179` + headless Chrome `--dump-dom`: title Pomodoro, Trabajo 25:00, 0 pomodoros, 3 preset toggles (classic aria-pressed=true). Timing paths still need the human's manual browser checks.
- Mutant probes on the fix's lines (all killed): beep.ts:75 drop `pending.endsAt > this.now() &&` → "keeps the ended segment's beep…" fails; pomodoro.ts:50 drop `this.tick()` in pause → "Pausar keeps the time left…" fails; pomodoro.ts:60 drop `this.tick()` in reset → "Reiniciar acts on the break…" fails.
- Iteration-1 points: point 2 (actions before the next tick) fixed in core + main.ts, verified by reading and by the probes. Point 1 fixed for the small-lag case it named, but over-corrected (below).

### Failing point 1 — a beep of a long-ended segment is never cancelled (stale beep after sleep / audio suspension)
`src/audio/beep.ts:75` — `cancel()` now stops a pending beep only when `pending.endsAt > this.now()`. Any beep whose wall-clock end has passed is kept, however far its audio-clock start still lies ahead. The audio clock does not advance while the machine sleeps (or while iOS Safari has the context suspended after locking the screen), but the wall clock does. On wake, the tick catches up through the ended segments (T4, agent-decided «sin pitidos atrasados») and `scheduleBeep()` → `schedule()` → `cancel()` keeps the old oscillator, so it sounds at its stale audio time after the return: a late beep the plan explicitly excludes, plus the new one. Before the fix this case was cancelled (`pending.at > currentTime`); the fix introduced the regression.
Reproduction (scratch spec outside the repo, `/private/tmp/claude-501/s/470034131640/scratchpad/r2/stale.spec.ts`, run with `npx vitest run --root <that dir> --globals`): arm; schedule(t+25 min) → audio start 1600 (currentTime 100); advance wall 10 min, currentTime=700; advance wall 2 h with currentTime frozen; schedule(t+3 min) → first oscillator `stoppedAt` stays 1600.2 (not cancelled) — test passes, bug confirmed.
Fix direction: bound the keep window. Keep a beep whose end has passed only within a small grace (a named constant, e.g. `now − endsAt ≤ ~1 s`, covering tick lateness + start-up lag), or only while `pending.at − ctx.currentTime` is small; otherwise stop it if not yet started. Add a spec with a frozen audio clock and a multi-hour wall jump (stale beep stopped at `currentTime`) beside the existing lag spec (which must stay green).

### Advisory (not blocking)
- `screen.ts:40/56` `onPick` is typed `=> void` but main.ts passes an async function; the returned promise floats. A throw inside it would only surface as "Uncaught (in promise)". Low.
- Specs still use `toBe`/`toEqual`, not `toStrictEqual`.
- Announcement queue in `screen.ts` has no automated test (DOM, by plan); needs the manual screen-reader check.
- Mutation: hand-probe path ran; declaring a `test:mutation` script in package.json would enable the cheaper scripted path.

### External effects
- none — new app in an empty repo; nothing published or consumed changes.

## Fix-loop iteration 2 (Implementer)

- **Point 1 (stale beep of a long-ended segment kept)** — `beep.ts` adds named constant `LATE_GRACE_MS = 1000`. `cancel()` (also run by `schedule()`) keeps a not-yet-sounded beep only when its segment ended within the grace window (`0 ≤ now − endsAt ≤ 1000 ms`, which covers tick lateness and audio start-up lag or drift). A beep with a future end, or one whose end is older than the grace, is stopped at `ctx.currentTime` if it hasn't started. A beep already sounding is always left to finish. Iteration 1's lag fix stays: "keeps the ended segment's beep when the audio clock lags the wall clock" is still green.
  - New spec "stops a long-ended segment's beep that has not sounded yet (sleep, suspended audio)": audio clock frozen at 700, wall clock +2 h, reschedule → first oscillator stopped at 700. It was red before the fix (stoppedAt 1600.2) and is green after. The reviewer's scratch repro now fails, so the bug is gone.
  - Hand probe: dropping `sinceEnd <= LATE_GRACE_MS` kills the new spec; the file was restored by the trap. Dropping `sinceEnd >= 0` is caught by the existing "cancel … silences the pending beep" spec.
  - Why 1 s: hidden-tab throttling can delay the tick far longer than 1 s, but by then the beep has already sounded on the audio clock (`at ≤ currentTime`), so it is never stopped. The grace only matters when both the tick and the audio clock are late together.
- **Advisory (floating promise of the async preset handler)** — `screen.ts` types `onPick` as `=> void | Promise<void>`. The click listener wraps the call in `Promise.resolve(...).catch(console.error)`. No spec: DOM wiring, untested by plan.
- Gates: build ✅ · typecheck ✅ · lint ✅ · vitest 167/167 ✅ · npm audit 0 ✅ · `lemony design-tokens validate` ✅ 133 tokens · `contrast` ✅ 23 pairs. Real run: `vite preview` serves the page (title Pomodoro) and the JS returns 200.

## Review evidence — pre-gate full pass (Reviewer, APPROVE, iteration 3)

Anchor 8ac0157bc37df7b3ea9f9956cf95ce88d6c048c4, staged diff; worktree == index before and after (probes restored by trap, no `.bak` left).

- Gates re-run: build ✅ · typecheck ✅ · lint ✅ · vitest 167/167 ✅ (8 files) · npm audit ✅ 0 · `lemony design-tokens validate` ✅ 133 tokens (tokens.css skipped by scan_exclude) · `contrast` ✅ 23 pairs. `gates` undeclared → real-run floor.
- Real run: `vite preview --port 4183` + headless Chrome `--dump-dom`: title Pomodoro, surface work, Trabajo 25:00, 0 pomodoros, 3 preset toggles (classic aria-pressed=true).
- Iteration-2 point verified: beep.ts `LATE_GRACE_MS` bounds the keep window; stale-beep spec and iteration-1 lag spec both green.
- Hand probes (15): killed — beep.ts:84 drop `<= LATE_GRACE_MS`, beep.ts:84 drop `>= 0`, beep.ts:85 drop `!justEnded`, pomodoro.ts:95 `>=`→`>`, pomodoro.ts:97 keep cyclePosition, format.ts:3 ceil→floor, presets.ts:15 10→11, announce.ts:34 `<`→`<=`, present.ts:46 title condition, preset-view.ts:25 swap order, focus.ts:18 pair, labels.ts:7 casing. Survived — beep.ts:21 LATE_GRACE_MS 1000→120 (lag spec's 120 ms lateness sits on the boundary; a spec at e.g. 900 ms would pin it), main.ts:72 drop pre-action update(), screen.ts:93 drop focus return (DOM wiring untested by plan).
- Advisory: `toBe`/`toEqual` over `toStrictEqual`; DOM behaviour rests on the human's manual checks; `test:mutation` script would enable the scripted mutation path.
- External effects: none.
- Ledger: review-ledger/full-pass.json, validated green (criteria 19/19, passes 4/4, gates basis undeclared).

- awaiting human checkpoint (all-at-once, auto-commit off) — pre-gate APPROVE iteration 3, ledger validated green.
- checkpoint answer: changes (human: beep repeats — D001/PD9, T12) — fix-loop iteration 3 — in progress

## Fix-loop iteration 3 (Implementer) — T12, three beeps (D001 / PD9)

- `beep.ts`: `schedule()` now builds `BEEP_COUNT = 3` tones through a private `tone(ctx, start)` helper. Each tone is 880 Hz, 0.2 s, with 10 ms fades. Starts are `at + i·(DURATION_S + GAP_S)` with `GAP_S = 0.1`: 0 / 0.3 / 0.6 s, ending at 0.8 s. The first starts exactly at the end mark. The pending entry becomes `{ oscs[], at (first start), endsAt }`. Public API (`arm` / `schedule` / `cancel`) is unchanged, so `main.ts` is untouched.
- `cancel()` treats the three as one unit, decided by the first one's start. If the segment ended within `LATE_GRACE_MS`, all three are kept. If the first has already started, all three finish. Otherwise all three are stopped at `ctx.currentTime`: future end, or stale end after sleep or suspended audio.
- Specs (`beep.spec.ts`): the scheduling spec asserts 3 sines at end, +0.3 and +0.6, each 0.2 s long, the total under 1 s, and the first exactly at the end. Both the cancel spec and the replace spec check that all three stop. The lag/grace spec checks that all three are kept, and the sleep spec that all three stop at the frozen audio time. The already-sounding spec checks that all three finish. New spec "lets all three finish once the first has started, even past the late grace": the tick is 1.5 s late and the audio clock sits between beeps 1 and 2.
  - Why the new spec: a hand probe dropping `&& pending.at > ctx.currentTime` survived. The existing already-sounding spec sits inside the grace window, so the grace rule alone kept the beeps. With the new spec the mutant is killed, and the file was restored by the trap.
- Gates: build ✅ · typecheck ✅ · lint ✅ · vitest 168/168 ✅ · npm audit 0 ✅ · `lemony design-tokens validate` ✅ 133 tokens · `contrast` ✅ 23 pairs. Real run: `vite preview` plus headless Chrome dump shows title Pomodoro, Trabajo 25:00 and the classic preset pressed. The bundle carries the three-oscillator cancel loop.
- Manual check still owed (real browser, audio): press Empezar on 15/3/10 (or wait out a segment) and hear three short beeps, about 0.8 s in all, at the end of the segment, also with the tab hidden. Press Pausar or Reiniciar before the end and hear none.

## Review evidence — pre-gate full pass (Reviewer, APPROVE, iteration 4 — after D001/T12)

Anchor 8ac0157bc37df7b3ea9f9956cf95ce88d6c048c4, staged diff; worktree == index outside .claude/state before and after (probes restored by trap, no `.bak` left).

- Gates re-run: build ✅ · typecheck ✅ · lint ✅ · vitest 168/168 ✅ (8 files) · npm audit ✅ 0 · `lemony design-tokens validate` ✅ 133 tokens · `contrast` ✅ 23 pairs. `gates` undeclared → real-run floor.
- Real run: `vite preview :4191` + headless Chrome `--dump-dom`: title Pomodoro, surface work, Trabajo 25:00, 0 pomodoros, 3 preset toggles (classic pressed); built JS carries the 880 Hz tone and the stop-all cancel loop.
- T12/PD9 read against the plan: 3 × 880 Hz / 0.2 s, starts at +0 / +0.3 / +0.6 s (0.8 s total, first at the end mark); one pending unit, cancelled together; LATE_GRACE_MS and stale-after-sleep rules kept; once the first has started all three finish (agent-decided call). main.ts unchanged by T12.
- Hand probes (19): killed — beep.ts BEEP_COUNT 3→2, GAP_S 0.1→0.2, cancel stops only the first, cancel decides on the last beep's start, drop `<= LATE_GRACE_MS`, drop `- this.now()`, resume on `closed`; pomodoro.ts next endsAt from now(), paused applies directly; announce.ts `>`→`>=` on 15; present.ts pauseEnabled; presets.ts long break 10→11; preset-view.ts description; labels.ts. Survived — beep.ts LATE_GRACE_MS 1000→120 (boundary, as before); format.ts clamp 0→-1 (negative ms unreachable via the core; spec doesn't pin it); focus.ts PAIR.reset (equivalent: reset always enabled); main.ts drop beeper.cancel() and screen.ts queue threshold (DOM wiring untested by plan).
- Advisory: `toBe`/`toEqual` over `toStrictEqual`; RAMP_S/PEAK_GAIN envelope not asserted by the fake gain; DOM behaviour rests on manual checks; a `test:mutation` script would enable the scripted mutation path.
- External effects: none.
- Ledger: review-ledger/full-pass.json, validated green (criteria 21/21, passes 4/4, gates basis undeclared).
- Manual checks still owed by the human: three beeps (~0.8 s) at segment end incl. hidden tab; none after Pausar/Reiniciar before the end; dialog with keyboard + screen reader; forced colours; real phone.
- awaiting human checkpoint (all-at-once, auto-commit off) — pre-gate APPROVE after D001/T12, ledger validated green.
- checkpoint answer: ok (human) — all-at-once gate resolved.

## Design-review fix — forced-colours cycle marks (Implementer)

- Finding (UI Designer, REVIEW): with `forced-colors: active`, `.mark[data-filled]`'s `background: currentColor` is forced to Canvas, so filled and empty marks are the same ring (§5, §9 broken; the `app.css` comment claimed otherwise).
- RED: rendered probe (vite preview + headless Chrome, CDP `Emulation.setEmulatedMedia` forced-colors active) — filled bg rgb(255,255,255) = body Canvas, border CanvasText, same as empty. New spec `src/styles/app.spec.ts` (reads `app.css?raw`, asserts the forced-colors block opts `.mark` out with `forced-color-adjust: none` + `border-color: CanvasText` and fills `.mark[data-filled]` with CanvasText) failed 2/2.
- GREEN: added the rules inside `@media (forced-colors: active)` in `src/styles/app.css`; corrected the misleading comment on `.mark`. Rendered probe: light forced palette → filled black / empty transparent with black ring; dark forced palette (prefers-color-scheme dark) → filled white / empty ring; non-forced unchanged (accent fill). Screenshots checked visually. Probe note: the app re-renders the real marks every tick, so the probe adds filled clones the screen does not own.
- Why a CSS-text spec: node env has no layout; the spec is a regression guard, the rendered probe is the proof.
- Gates: build ✅ · typecheck ✅ · lint ✅ · vitest 170/170 (9 files) ✅ · npm audit 0 ✅ · `lemony design-tokens validate` ✅ 133 tokens, no hardcoded values · `contrast` ✅ 23 pairs.

## Review evidence — PR full pass (Reviewer, APPROVE, after the design-review fix)

Head 302b30c, merge-base 8ac0157bc37df7b3ea9f9956cf95ce88d6c048c4; worktree clean before and after (probes restored by trap, no `.bak`).

- Gates re-run: build ✅ · typecheck ✅ · lint ✅ · vitest 170/170 ✅ (9 files) · npm audit ✅ 0 · `lemony design-tokens validate` ✅ 133 tokens · `contrast` ✅ 23 pairs. `gates` undeclared → real-run floor.
- Real run: `vite preview :4207` + headless Chrome over CDP: title Pomodoro, Trabajo 25:00, counter label, 3 preset toggles (classic pressed); Empezar → title `25:00 · Trabajo`, start disabled, pause enabled. Forced-colors emulation (light and dark forced palettes): filled mark bg = border = CanvasText, empty mark transparent with CanvasText ring; non-forced unchanged (accent fill).
- Delta since the pre-gate APPROVE: `git diff 57cde67 302b30c` touches only `src/styles/app.css` (forced-colors `.mark` rules + corrected comment), new `src/styles/app.spec.ts`, progress.md. Other files' verdicts carried forward and re-asserted (all read whole again).
- Hand probes: app.css drop `forced-color-adjust: none`, filled bg CanvasText→currentColor, border CanvasText→ButtonText — all killed by app.spec.ts; beep.ts drop `sinceEnd >= 0` — killed. Carried-forward survivors unchanged (LATE_GRACE_MS boundary, format clamp, focus PAIR.reset equivalent, main.ts/screen.ts DOM wiring).
- Advisory: app.spec.ts guards CSS text, not rendering (fine as a regression guard; the rendered check above is the proof); `toBe`/`toEqual` over `toStrictEqual`; eslint ^10.17.0 young release, no `min-release-age`; a `test:mutation` script would enable the scripted mutation path.
- PRD/plan: T1–T12 and PD1–PD9 met; deviations (scan_exclude, `test.css: true`, «Tiempos» on confirm, data: favicon) accepted.
- External effects: none.
- Ledger: review-ledger/full-pass.json, validated green (criteria 21/21, passes 4/4, gates basis undeclared).

## Design-review fix 2 — forced-colours segment label (Implementer)

- Finding (UI Designer, REVIEW): in forced colours (light and dark) only the top third of the segment label («TRABAJO», «TRABAJO · EN PAUSA») showed. Cause: Chrome's text backplate for `.time` is sized from its huge font (`line-height: 1`), reaches above the clock and is painted over the label's bottom (§9 broken).
- Choice: lift `.segment` (`position: relative; z-index: 1`) inside `@media (forced-colors: active)`, not `.time { forced-color-adjust: none }`. Why: the clock keeps the system's forced adjustment (colour comes from the user's palette, nothing hand-picked), and the fix is scoped to the label that was hurt. 302b30c's `.mark` rules untouched.
- RED: rendered probe (built app + vite preview + headless Chrome, CDP `setEmulatedMedia` forced-colors + prefers-color-scheme) reproduced the clipped «TRABAJO · EN PAUSA» in forced light. New spec in `src/styles/app.spec.ts` (forced-colors block lifts `.segment`) failed 1/3.
- GREEN: rule added to `src/styles/app.css`; spec 3/3. Rendered: forced light + dark, running («TRABAJO») and paused («TRABAJO · EN PAUSA») show the whole label; computed `.segment` position relative / z-index 1 only under forced colours. Normal light/dark, running and paused: screenshots byte-identical to before the fix (static/auto).
- Gates: build ✅ · typecheck ✅ · lint ✅ · vitest 171/171 ✅ · npm audit 0 ✅ · `lemony design-tokens validate` ✅ 133 tokens, no hardcoded values · `contrast` ✅ 23 pairs.
