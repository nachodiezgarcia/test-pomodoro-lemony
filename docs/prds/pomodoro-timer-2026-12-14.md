---
Status: completed
Topic: Temporizador Pomodoro de una sola página (Vite + TypeScript, sin framework)
Date: 2026-12-14
---

# PRD: Temporizador Pomodoro

**Date**: 2026-12-14
**Mode**: validation
**Status**: completed

## Problem Statement

Un temporizador Pomodoro de una sola página. Petición original:

> - Proyecto nuevo con Vite y TypeScript, sin framework. Tests con Vitest y lint con ESLint. Ninguna otra dependencia.
> - Ciclo: 25 minutos de trabajo y 5 de descanso. Cada 4 pomodoros, un descanso largo de 15. Al acabar un tramo, el siguiente empieza solo.
> - Botones: Empezar, Pausar y Reiniciar. Reiniciar vuelve al principio del tramo actual.
> - Al acabar cada tramo suena un pitido corto con la Web Audio API.
> - Pantalla: el tramo actual, el tiempo en grande (mm:ss), los botones y los pomodoros completados.
> - Diseño: minimalista, fondo oscuro con acento amarillo, sin animaciones, accesible y usable en móvil.
> - No se guarda nada: al recargar, empieza de cero.

Repo explorado al empezar: vacío salvo `package.json` con `@lemoncode/lemony` (herramienta
del harness, no una dependencia de la app).

## User Stories

1. Como usuario, quiero pulsar Empezar y que corra un tramo de trabajo de 25:00, para concentrarme sin vigilar el reloj.
2. Como usuario, quiero que al acabar un tramo suene un pitido corto y empiece solo el siguiente (5 min de descanso, o 15 tras cada 4 pomodoros), para no tener que intervenir.
3. Como usuario, quiero pausar y reanudar con Empezar, para atender una interrupción sin perder el tiempo restante.
4. Como usuario, quiero reiniciar el tramo actual y que quede parado, para volver a empezarlo cuando yo decida.
5. Como usuario, quiero ver cuántos pomodoros llevo y cuánto falta para el descanso largo.
6. Como usuario, quiero ver el tiempo restante en el título de la pestaña mientras corre, para consultarlo desde otra pestaña.
7. Como usuario de lector de pantalla o de móvil, quiero poder usar todo con teclado/táctil y entender el estado.

## Product / UX Decisions

- **PD1 — Reiniciar**: vuelve al inicio del tramo actual (25:00, 5:00 o 15:00) y queda siempre en pausa — porque es predecible: Reiniciar nunca pone el reloj en marcha por sí solo.
- **PD2 — Botones**: Empezar, Pausar y Reiniciar siempre visibles; Empezar desactivado mientras corre (y sirve para reanudar tras pausar), Pausar desactivado cuando está parado — porque la pantalla no cambia de forma y un lector de pantalla anuncia lo que no está disponible.
- **PD3 — Contador de pomodoros**: un pomodoro cuenta al terminar un tramo de trabajo; se muestra el total de la sesión y cuatro marcas con la posición en el ciclo hasta el descanso largo — porque un vistazo da el total y cuánto falta para el descanso largo.
- **PD4 — Título de la pestaña**: mientras corre, el título del documento muestra tiempo y tramo (p. ej. `24:13 · Trabajo`); parado (inicial o en pausa), el título normal de la app — porque permite consultarlo desde otra pestaña. Añadido por el requester durante el grill (no estaba en la petición).

## Technical Decisions

- **PD5 — Tiempo en segundo plano**: el tiempo restante se calcula a partir de la hora real (marca de fin del tramo), no restando ticks, así no deriva cuando el navegador frena los temporizadores; el siguiente tramo empieza a la hora exacta en que acabó el anterior. Además, el pitido de fin de tramo se programa por adelantado en el reloj de la Web Audio API (`AudioContext`, creado/reanudado al pulsar Empezar) para que suene a su hora aunque la pestaña esté oculta, y se cancela al pausar o reiniciar — porque el requester quiere el pitido puntual también en segundo plano.

## Testing Decisions

- **Lógica del ciclo** (tramos, transición automática, descanso largo cada 4, contador, Reiniciar, Pausar/Empezar, tiempo por hora real): tests unitarios con Vitest sobre un núcleo puro, con reloj inyectado.
- **Formato mm:ss y título de pestaña**: tests unitarios.
- **Interfaz** (estado de botones, texto mostrado): tests con el DOM de Vitest si no exige dependencias extra; si no, núcleo testeado y la UI verificada a mano.
- **Pitido en segundo plano**: no se automatiza; comprobación manual en navegador real (ver Assumptions).

## Out of Scope

- Guardar nada entre recargas (al recargar empieza de cero).
- Duraciones configurables, botón de saltar tramo, notificaciones del sistema, animaciones.
- Cualquier dependencia además de Vite, TypeScript, Vitest y ESLint.

## Discarded Alternatives

- **Reiniciar mantiene/arranca la marcha**: descartado por imprevisible (PD1).
- **Un botón Empezar/Pausar alterno** o **botones siempre activos**: descartados (PD2).
- **Solo total** o **solo posición en el ciclo**: descartados (PD3).
- **Título fijo**: descartado (PD4).
- **Solo hora real con pitido que puede ir ~1 min tarde** y **contador de segundos simple**: descartados (PD5).

## Assumptions

- Un oscilador programado con `start(ctx.currentTime + N)` suena a su hora en una pestaña oculta, se puede cancelar al pausar/reiniciar, y el `AudioContext` creado al pulsar Empezar no queda suspendido en segundo plano — PD5 — unchecked: el requester cerró sin el spike (habría usado Playwright + Chromium en una carpeta temporal; un navegador headless no reproduce del todo el frenado de pestañas) — to check: a mano en un navegador real durante la revisión (arrancar, ocultar la pestaña hasta el fin del tramo, y pausar/reiniciar antes del fin para confirmar que no suena).

## Risks

- Si PD5 no se cumple en algún navegador, el pitido podría sonar tarde o no sonar con la pestaña oculta; el tiempo mostrado sigue siendo correcto al volver.
- Las políticas de autoplay exigen que el audio se active con un gesto del usuario: el `AudioContext` debe crearse o reanudarse al pulsar Empezar.

## Next Steps

- [ ] Hand off to the Planner (`write-plan`) to turn this PRD into the task's plan.
- [ ] Diseño de UI (paso de diseño del flujo) antes del plan: la tarea crea toda la interfaz.
