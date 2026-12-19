# Discoveries — task 4

## D001 — T1 CONTRADICTION · raised 2026-12-15

- **Subtask context:** Implementer, T3 (dark panels at 92 % for outline buttons, preset rows and dialog, work and break tones, new pressed state). T1 and T2 are done and staged.
- **Plan says:** `tasks.md` §Before code: «Paneles al 92 % de opacidad, con el borde de siempre … se toma el 92 %, que ya se midió que pasa 3:1 en el borde»; T3: «Panel de trabajo sobre `ink-800`, de descanso sobre `night-800`; pulsado opaco más claro con borde `text-strong`»; ui-handoff §9/§11 the same (break panel based on `night-800`).
- **Reality:** `lemony design-tokens contrast` (the tool composites a translucent colour over white) with the panels as planned — `ink-800` #1c1c20 and `night-800` #16283a at 0.92 (`#…eb`), pressed `ink-700` #2a2a30 / `night-700` #213a52 opaque — gives:
  - `border` (#7a7a7a) on the **work** panel: passes (≈ 3.2:1). Text pairs (text-strong, text-muted, accent) pass on all four panels.
  - `border` on the **break** panel: **2.76:1 < 3:1**. On the pressed break panel: 2.73:1 (the preset circle border sits on it while a row is pressed). The earlier measurement held for the work panel only; the bluer, lighter `night-800` fails.
- **Proposed** (each measured or computed with the tool's formula):
  - **A (recommended) — break panel based on `night-900` at 0.92** (≈ 3.3:1), pressed break opaque `night-800` (≈ 3.5:1, still lighter than the panel). Keeps 92 % and the usual border everywhere; the break panel is a little darker/less blue than planned.
  - **B — break panel at ~0.96 opacity on `night-800`** (≈ 3.1:1). Keeps the base colour; the illustration shows slightly less through break panels than through work panels.
  - **C — lighter border in break only** (e.g. a gray ≈ #8a8a8a, ≈ 3.4:1). Keeps panels as planned; adds a break-only border token — close to the alternative the gate discarded («borde más claro solo en los paneles»).
- **Question:** Which fix should the break panel take so the border passes 3:1 — A (base `night-900`), B (higher opacity), or C (lighter break border)?
- **paused_from:** in-progress

**Resolution** (Orchestrator)

- **Decision:** option A — the break panel is based on `night-900` at 0.92 (not `night-800`); the pressed break panel is opaque `night-800`; 92 % and the usual border everywhere.
- **Artifact updated:** `plan/ui-handoff.md` (Orchestrator), `plan/tasks.md` (Planner), `docs/prds/tema-ilustrado-2026-12-15.md` PD10 (Orchestrator).
- **Resumed at:** 2026-12-15 — Implementer re-invoked from `paused_from: in-progress`
