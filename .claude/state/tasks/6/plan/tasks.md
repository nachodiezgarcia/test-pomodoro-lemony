# Tasks — Preajuste «Tramos medios»

> PRD: `docs/prds/tramos-medios-2026-12-19.md`

## What this delivers

La lista de duraciones de la app gana un cuarto preajuste, «Tramos medios»: 20 minutos de trabajo, 4 de descanso y 12 de descanso largo. Aparece el último, tras «Tramos cortos», con el mismo aspecto y comportamiento que los demás (círculo `20/4/12`, descripción «Trabajo 20 min · Descanso 4 min · Descanso largo 12 min», y el diálogo de confirmación si hay un tramo a medias). «Clásico» sigue siendo el preajuste por defecto.

## Before code

None — nothing here would make the requester redo the work.

## Agent-decided

### User-visible

- **Ruta al diseño de la tarea #4 corregida en el handoff (§2).** El diseño de #4 se lee de `main`, donde quedó archivado tras su cierre. Discarded: la ruta antigua, que en esta rama no existe.
- **Ancho del círculo `20/4/12` (§5).** El mismo que `25/5/15`; no cambia ningún tamaño. Discarded: ajustar el ancho del círculo para la nueva fila.
- **Desplazamiento extra en ventanas bajas y móvil (§7).** Unos 90 px más de lista; sin cambio de maquetación. Discarded: compactar la lista para que quepa sin desplazar.
- **Orden de la lista 25, 50, 15, 20 (cierre de la crítica).** Se mantiene tal como lo fijó el requester en PD2; la crítica lo confirma, no lo decide. Discarded: none — PD2 lo fija.
- **Anuncio para lectores de pantalla al elegirlo.** «Tiempos: Tramos medios, 20, 4 y 12 minutos», con el mismo patrón que los demás preajustes. Discarded: un anuncio propio para este preajuste.

### Internal

- **Identificador interno del preajuste.** `'medium'`, añadido a `PresetId` en `src/core/presets.ts`. Discarded: `'mid'` o `'medios'` (los demás ids van en inglés y en una palabra).
- **Dónde viven los tests del preajuste.** En los bloques existentes: `Pomodoro — presets` de `src/core/pomodoro.spec.ts` y `src/ui/preset-view.spec.ts`; no hay `presets.spec.ts` y no se crea. Discarded: un `src/core/presets.spec.ts` nuevo.

## Group 1 — Nuevo preajuste _(un solo cambio de datos más sus tests; la lista es data-driven, así que la fila nueva queda ejecutable al cerrar el grupo)_

- [ ] T1 — `PRESETS` incluye `{ id: 'medium', title: 'Tramos medios', work: 20, break: 4, longBreak: 12 }` el último, y `PresetId` admite `'medium'`; el test de presets de `pomodoro.spec.ts` espera los cuatro en orden (classic, long, short, medium) y que `classic` siga por defecto; implements PD1, PD2.
- [ ] T2 — La vista de preajustes da la cuarta fila con título «Tramos medios», círculo `20/4/12` y descripción «Trabajo 20 min · Descanso 4 min · Descanso largo 12 min», marcada sólo cuando es la elegida; el anuncio es «Tiempos: Tramos medios, 20, 4 y 12 minutos»; en `pomodoro.spec.ts`, elegir `'medium'` con un tramo a medias pide confirmación como los demás; implements PD3.
