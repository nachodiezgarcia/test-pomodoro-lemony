---
Status: completed
Topic: Tema ilustrado para el temporizador Pomodoro
Date: 2026-12-15
---

# PRD: Tema ilustrado

**Date**: 2026-12-15
**Mode**: co-creation
**Status**: completed

## Problem Statement

El requester quiere que la app tenga el aspecto de la maqueta `docs/images/tema-ilustrado.png`
(fondo ilustrado magenta y violeta con cristales dorados y cian, paneles oscuros, halo en
el tiempo), en lugar del fondo oscuro liso actual. Referencias que aportó: la maqueta del
README y una captura de un detalle de la ilustración.

Repo explorado al empezar: la app del PRD `docs/prds/pomodoro-timer-2026-12-14.md`, ya
fusionada; diseño en `docs/design-tokens.json` proyectado a mano a `src/styles/tokens.css`
(regla `.claude/rules/design-tokens.md`: todo valor de diseño, transparencias, brillos y
sombras incluidos, es un token); `src/styles/app.css` solo usa `var(--…)`.

## User Stories

1. Como usuario, quiero ver la app sobre la ilustración, para que sea más agradable tenerla abierta.
2. Como usuario, quiero distinguir de un vistazo si estoy en Trabajo, en Descanso o en pausa, también sobre la ilustración.
3. Como usuario, quiero leer el tiempo, los botones y los preajustes sin esfuerzo, sea cual sea la parte del dibujo que quede detrás.
4. Como usuario de móvil, quiero que la ilustración llene la pantalla en vertical y no se mueva al desplazarme hasta los preajustes.
5. Como usuario de alto contraste o de lector de pantalla, quiero que la app siga funcionando igual que ahora.

## Product / UX Decisions

- **PD1 — Imagen de fondo**: `fondo-pomodoro.webp` del requester (la ilustración sin la app,
  2666×1536, ~200 KB), copiada al repo — porque es la ilustración de la maqueta sin la app
  encima y pesa poco.
  - Looked: en `docs/images/tema-ilustrado.png` (2576×1484) la app dibujada ocupa el centro
    (aprox. x 820–1710, casi toda la altura), así que recortarla no deja un fondo usable. El
    requester eligió primero «recortar la del README» y, tras ver esto, el webp.
    `sips -g pixelWidth -g pixelHeight ~/Downloads/fondo-pomodoro.webp` → 2666 × 1536;
    `ls -la` → 201 722 bytes.
- **PD2 — Alcance**: el tema ilustrado sustituye al tema oscuro liso; la app tiene una sola
  apariencia — porque así hay menos código y menos casos que probar, y nada se guarda.
- **PD3 — Descanso**: la misma ilustración con un velo azul frío encima (suavizado por el requester durante la implementación: un toque frío sutil, no un azul fuerte); el tiempo en blanco
  con halo cian; la etiqueta del tramo en amarillo — porque sigue la idea del fondo azulado
  actual y se nota de un vistazo.
- **PD4 — Paneles y legibilidad**: preajustes, botones y diálogo en paneles oscuros casi
  opacos (en torno al 85 %), y un oscurecido suave en el centro detrás del tiempo, como la
  maqueta — porque así el contraste WCAG AA queda asegurado sobre cualquier parte de la
  ilustración, y el dibujo se sigue intuyendo detrás.
- **PD5 — Brillos**: halo en el tiempo (amarillo en Trabajo, cian en Descanso), y un brillo
  suave en Empezar y en el preajuste elegido — porque marca lo que está activo.
- **PD6 — Pausa**: el tiempo en gris y sin halo, «EN PAUSA» en amarillo como ahora; el fondo
  no cambia — porque «se apaga la luz» se lee como parado.
- **PD7 — Móvil**: la ilustración llena la pantalla con un recorte centrado en el remolino y
  se queda fija al desplazar; la app se mueve por encima — porque en vertical solo cabe una
  parte de la ilustración apaisada.
- **PD8 — README**: se mantiene la maqueta; solo cambia su pie de foto, que deja de decir que
  el tema está «en preparación» y conserva la nota de que la ilustración es de IA. La errata
  50/11/30 de la maqueta sigue visible; la app tiene 50/10/30.

## Technical Decisions

Ninguna tomada en el grill. Las imponen la regla `.claude/rules/design-tokens.md` y el PRD
anterior: todo valor nuevo (velos, opacidades, halos, sombras, la imagen) va como token en
`docs/design-tokens.json` y su proyección; contraste AA comprobado con
`lemony design-tokens contrast` sobre los paneles; sin animaciones; en alto contraste, el
sistema quita fondo y halos y la app se ve como ahora.

## Testing Decisions

- **Tokens**: `tokens.spec.ts` comprueba también los nuevos (habrá que ampliarlo para los tokens `shadow`, que son objetos).
- **Contraste**: los pares nuevos (texto sobre panel, tiempo sobre el oscurecido central, velo de descanso) en `com.lemony.contrast`.
- **Visual**: revisión en navegador real de Trabajo, Descanso y pausa, móvil en vertical y alto contraste.

## Out of Scope

- Selector de tema o tema según el sistema (PD2).
- Animaciones de la ilustración o de los brillos.
- Cambios de comportamiento del temporizador.
- Una captura nueva para el README (PD8).

## Discarded Alternatives

- **Recortar la imagen del README**: descartado porque la app dibujada ocupa el centro (PD1).
- **Dos temas con selector / según el sistema**: descartado por PD2.
- **Descanso solo con cambio de color del tiempo, o con la ilustración oscurecida**: descartados por PD3.
- **Paneles de cristal desenfocado, o totalmente opacos**: descartados por PD4.
- **Brillo solo en el tiempo, o tiempo + sombras en paneles**: descartados por PD5.
- **Pausa con fondo apagado, o con el halo encendido**: descartados por PD6.
- **Móvil con fondo que se desplaza, o ilustración entera con bandas**: descartados por PD7.
- **Captura real en el README**: descartado por PD8.

## Assumptions

None.

## Risks

- Con el fondo fijo, iOS Safari no admite `background-attachment: fixed`: habrá que fijarlo con un elemento propio.
- Los colores de la ilustración varían mucho: el contraste depende de que los paneles y el oscurecido sean lo bastante opacos.

## Open Points

None.

## Next Steps

- [ ] Diseño detallado de la UI (`ui-handoff.md`, tokens nuevos) y crítica del UI Designer.
- [ ] Hand off to the Planner (`write-plan`) to turn this PRD into the task's plan.

## Decisions from the gate

- **PD9 — Pie de foto del README**: se quita el pie de foto de la imagen del README y no se
  pone ninguno; la imagen queda sola bajo el título — decided by the requester at the gate of
  task #4 ("no lo pongas, no hace falta"); discarded: el pie «Tema ilustrado de la app. La
  ilustración de fondo está generada con IA.». Supersedes the caption part of PD8.

## Decisions from implementation

- **PD10 — Panel de descanso**: el panel de descanso se basa en `night-900` al 92 % (casi
  negro con un toque azul, como los paneles de la maqueta) y el pulsado de descanso es
  `night-800` opaco; el borde de siempre — decided by the requester at discovery D001 of
  task #4; discarded: panel sobre `night-800` al 96 %, y un borde más claro solo en el
  descanso.
- **PD11 — Sin oscurecido central**: se quita la mancha oscura del centro (supersedes the
  central darkening of PD4); en su lugar, el tiempo, la etiqueta y el contador llevan una
  sombra oscura fina pegada a las letras, que los hace legibles sobre cualquier parte de la
  ilustración, y el separador queda sobre el dibujo. Los paneles de PD4 no cambian —
  decided by the requester during the implementation of task #4 («es un pegote en el
  centro»); discarded: suavizar mucho el oscurecido, y quitarlo sin sombra en el texto.
- **PD12 — Transición en los preajustes**: al pasar el ratón por un preajuste no elegido, su
  fondo cambia de forma suave (transición algo lenta, con aceleración y frenada) al amarillo
  del seleccionado pero translúcido; al pulsarlo pasa al estilo de seleccionado actual; al
  salir el ratón vuelve suave a su estado normal. Es la única animación de la app y
  sustituye, solo para esto, el «sin animaciones» — decided by the requester during the
  implementation of task #4; discarded: el cambio instantáneo de la tarea #1. Con
  «reducir movimiento» activado en el sistema, el cambio es instantáneo (agent-decided, the
  requester delegated the details). Tuned by the requester after seeing it: the fill is our
  amarillo luminoso (casi opaco) y el texto pasa a oscuro con la misma transición, más calmada
  y lenta (unos 0,6 s).
- **PD13 — Meteoros en el descanso**: cuando acaba un tramo de Trabajo y empieza un descanso
  (corto o largo), caen meteoros: cristales recortados de la propia ilustración de fondo.
  Entran por arriba en diagonal, unos de izquierda a derecha y otros de derecha a izquierda,
  con física a velocidad real (gravedad, giro, rebote en los bordes y entre ellos) y se
  quedan en el suelo de la pantalla. Durante el descanso el usuario puede cogerlos,
  arrastrarlos, girarlos y lanzarlos (ratón y dedo). Cuando el descanso termina y empieza el
  Trabajo, cada meteoro hace «puff»: se deshace en una nube de polvo que se desvanece poco
  después — decided by the requester during the implementation of task #4 («meterlo en esta
  tarea»); discarded: hacerlo como tarea aparte. Details agent-decided (the requester
  delegated them):
  - Entre 5 y 7 meteoros, de varios tamaños, recortados como imágenes con transparencia en
    `public/` a partir de `fondo-pomodoro.webp`; el fondo no cambia.
  - Sin dependencias nuevas: la física es código propio (requisito de la tarea #1).
  - Solo cuando un descanso empieza al acabar un Trabajo; no al cargar, ni al elegir otro
    preajuste, ni al reiniciar. Pausar o reiniciar el descanso no los quita; el puff llega
    solo cuando empieza el Trabajo siguiente (por tiempo o por un cambio de preajuste que
    termine el descanso).
  - Son decoración: ocultos al lector de pantalla, sin foco de teclado; nunca tapan un
    control de la app (los paneles quedan por encima y los clics sobre ellos van a la app).
  - Con «reducir movimiento»: aparecen ya posados en el suelo, sin caída, se pueden mover, y
    desaparecen sin puff. En alto contraste no aparecen.
  - Con la pestaña oculta la simulación espera y sigue al volver.
  - Esta animación también es una excepción a «sin animaciones», como PD12.
