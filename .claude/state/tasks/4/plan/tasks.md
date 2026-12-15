# Tasks — Tema ilustrado

> PRD: `docs/prds/tema-ilustrado-2026-12-15.md`

## What this delivers

La app deja el fondo oscuro liso y pasa a verse sobre la ilustración magenta y violeta de la
maqueta del README, que llena la pantalla y se queda quieta al desplazarse (también en el móvil).
Es la única apariencia: no hay selector de tema. El tiempo, la etiqueta y los botones quedan sobre
una zona oscurecida en el centro, y los botones, los preajustes y el diálogo pasan a ser paneles
oscuros casi opacos, así que todo se sigue leyendo sea cual sea la parte del dibujo que quede
detrás. Lo que cambia según el estado:

- **Trabajo**: tiempo amarillo con un halo amarillo suave.
- **Descanso**: la ilustración se cubre con un velo azul frío; tiempo blanco con halo cian y la etiqueta en amarillo.
- **En pausa**: el tiempo se apaga a gris y sin halo; «EN PAUSA» en amarillo como ahora.
- **Empezar y el preajuste elegido** llevan un brillo amarillo suave.
- **Alto contraste**: la ilustración, el velo y los brillos desaparecen y la app se ve como hasta ahora.

El temporizador funciona exactamente igual, y sin animaciones. El pie de foto del README deja de
decir que el tema está «en preparación».

## Before code

- **La imagen de fondo solo existe en tu carpeta de Descargas.** `fondo-pomodoro.webp` no está en el repositorio: la primera tarea la copia tal cual (sin recomprimir) de `~/Downloads/fondo-pomodoro.webp` a `public/fondo-pomodoro.webp`; si para entonces ya no está ahí, el trabajo se para y te la pide.
- **Paneles al 92 % de opacidad, con el borde de siempre.** El diseño deja elegir entre paneles al 92 % o paneles al 85 % con un borde más claro; se toma el 92 %, que ya se midió que pasa 3:1 en el borde y deja el contraste más holgado sobre cualquier zona del dibujo, aunque se intuye un poco menos la ilustración detrás que con el «en torno al 85 %» del PRD. Discarded: paneles al 85 % con un borde más claro solo en los paneles.
- **La regla `.claude/rules/design-tokens.md` quedará desfasada al terminar.** Dice que la maqueta es un tema «en preparación» cuyos tokens «no están todavía en el JSON». Esta tarea no la toca: una convención solo cambia a través del Architect y con tu sí, así que se propone actualizarla en el cierre de la tarea.

## Agent-decided

### User-visible

- **Anillo de foco de dos tonos (crítica de diseño).** Anillo amarillo con un borde exterior oscuro (token), con su propio par de contraste, porque el anillo cae sobre la ilustración. Discarded: solo el anillo amarillo de la tarea #1, que puede perderse sobre los dorados del dibujo.
- **Oscurecido central (crítica de diseño).** Se desplaza con la columna, está a plena intensidad (al menos 75 % de negro) sobre etiqueta, tiempo, contador, botones y separador, y solo se difumina más allá. Discarded: un oscurecido fijo con el fondo y solo detrás del tiempo.
- **Separador dentro de la zona oscurecida (crítica de diseño).** La línea entre botones y preajustes queda dentro del oscurecido a plena intensidad, como se lee en la maqueta. Discarded: dejarla sobre la ilustración.
- **Colores forzados (crítica de diseño).** Una regla explícita de alto contraste oculta la capa de la ilustración, el velo y el oscurecido. Discarded: confiar en que el sistema los quite, cuando los navegadores mantienen las imágenes `url()`.
- **Estado pulsado (crítica de diseño).** Botones de contorno y filas de preajuste pulsados: panel opaco en un tono más claro y borde `text-strong`, con tokens de Trabajo y de Descanso. Discarded: el relleno `surface-raised` de la tarea #1.
- **Velo de descanso (crítica de diseño).** Mezcla normal sobre `night-900` (el color de descanso de la tarea #1), en la capa fija y también sobre el color de reserva, para que un descanso se note aunque la imagen no haya cargado; panel de descanso sobre `night-800`. Discarded: un velo con `mix-blend-mode`.
- **Límites del halo (crítica de diseño).** Ajustado (desenfoque del orden del grosor del trazo), opacidad ≤ 0,35 y sin salir de la caja de los dígitos, revisado en el navegador en la revisión. Discarded: un halo amplio como el de la maqueta, que emborrona los dígitos.
- **Imagen como archivo público y token (crítica de diseño).** `public/fondo-pomodoro.webp`, con un token `$type: string` que guarda `url(/fondo-pomodoro.webp)`. Discarded: importarla desde `src/` para que Vite le ponga un hash en el nombre.
- **Capa fija (crítica de diseño).** `position: fixed; inset: 0`, para que no cambie de tamaño al plegarse la barra del navegador; en móviles 3× la imagen se amplía unas 1,6 veces y se acepta. Discarded: una capa de altura `100vh` y una versión más grande de la imagen para móviles 3×.
- **Sin brillo en Reanudar (crítica de diseño).** El brillo de Empezar solo aparece cuando está parado; en pausa, el botón de reanudar no brilla («se apaga la luz»). Discarded: brillo también en reanudar.

### Internal

- **Dónde vive la capa fija.** Un `<div>` vacío con `aria-hidden="true"`, primer hijo de `<body>` en `index.html`; el color de reserva, la imagen y el velo de descanso son capas de fondo de ese mismo elemento. Discarded: un pseudo-elemento `body::before`.
- **Dónde vive el oscurecido.** Lo dibuja el CSS de la propia columna (un pseudo-elemento o fondo con degradado radial, paradas como tokens), sin HTML nuevo. Discarded: un elemento más en `index.html`.
- **Colores translúcidos en los tokens.** Paneles, velo, oscurecido y colores de halo son tokens de color con alfa (como `black-alpha-70`, ya en el JSON), para que `lemony design-tokens contrast` los mida; cada opacidad queda además como token `opacity.*` de `$type: number`, y `tokens.spec.ts` comprueba que el alfa de cada color coincide con su token de opacidad. Discarded: solo tokens de opacidad combinados con `color-mix()` en `app.css`, que la herramienta de contraste no puede medir.
- **Sombras en `tokens.spec.ts`.** Los tokens `$type: shadow` se proyectan como `offsetX offsetY blur [spread] color`, y el spec formatea el objeto igual; los halos de texto no llevan `spread` (`text-shadow` no lo admite). Discarded: guardar las sombras como cadenas de texto.
- **Pruebas de colores forzados.** `app.spec.ts` comprueba la regla que oculta capa, velo y oscurecido, igual que las guardas existentes; la revisión en el navegador con alto contraste emulado sigue siendo la prueba real. Discarded: solo la revisión manual.
- **Retirada de los tokens planos.** Cada tarea retira los tokens de la tarea #1 que deja sin uso (superficies, `surface-raised*`) y reescribe sus pares de contraste; la última tarea barre lo que quede. Discarded: retirarlos todos al final, con pares de contraste apuntando a tokens muertos entre medias.

## Group 1 — Ilustración de fondo fija _(tracer ejecutable: la app sobre la ilustración; daño: si la capa no se oculta en colores forzados, quien usa alto contraste lee el texto sobre el dibujo y nadie lo nota, porque la herramienta de contraste solo mide pares de tokens)_ [risk: other]

- [ ] **T1 — La ilustración llena la pantalla detrás de todo y se queda fija al desplazarse; implements PD1, PD2, PD7.**
  Copia `~/Downloads/fondo-pomodoro.webp` byte a byte a `public/fondo-pomodoro.webp` (si no existe, raise-discovery). Tokens nuevos: la imagen (`$type: string`, `url(/fondo-pomodoro.webp)`) y el color de reserva violeta oscuro tomado del centro de la ilustración. Capa fija propia (`position: fixed; inset: 0`, `aria-hidden`, fuera del árbol de accesibilidad) con recorte centrado en el remolino (~51 % / 50 %), `cover`; la app se desplaza por encima. Sustituye el fondo liso de Trabajo de la tarea #1 (sin selector de tema, PD2). `validate`, `tokens.spec.ts` y `vite build` en verde.
- [ ] T2 — En colores forzados la capa de la ilustración se oculta (`display: none`) y la app se ve como en la tarea #1; guarda en `app.spec.ts`; respeta la decisión técnica del PRD sobre alto contraste.

## Group 2 — Legibilidad: paneles, oscurecido y foco _(el contraste AA del tema depende de estas tres piezas y se revisan juntas; daño: un panel, oscurecido o anillo demasiado transparente deja texto o foco ilegibles sobre zonas concretas del dibujo, sin que nadie lo vea si los pares no usan el token con su opacidad)_ [risk: other]

- [ ] **T3 — Botones de contorno, filas de preajuste y diálogo pasan a paneles oscuros al 92 %, con tonos de Trabajo y Descanso y estado pulsado nuevo; implements PD4.**
  Panel de trabajo sobre `ink-800`, de descanso sobre `night-800`; pulsado opaco más claro con borde `text-strong` (Trabajo y Descanso) en lugar de `surface-raised`; el diálogo toma el panel de descanso en un descanso. Pares `com.lemony.contrast` de texto y borde sobre panel (Trabajo y Descanso). Retira los tokens `surface-raised*` que quedan sin uso. `lemony design-tokens contrast` en verde.
- [ ] **T4 — Oscurecido radial pegado a la columna, a plena intensidad (≥ 75 % negro) sobre etiqueta, tiempo, contador, botones y separador; implements PD4.**
  Se desplaza con el contenido; tokens del color y la opacidad en el centro y el borde. Pares de contraste: tiempo sobre el oscurecido (Trabajo, Descanso y pausa) y etiqueta y contador sobre él. Oculto en colores forzados, con su guarda en `app.spec.ts`.
- [ ] T5 — Anillo de foco de dos tonos (amarillo más un borde exterior oscuro, token) en botones y preajustes, con su par de contraste; respeta el objetivo WCAG AA del PRD.

## Group 3 — Descanso, halos y brillos _(los estados que se distinguen de un vistazo; cierra con los tres estados revisables en el navegador)_

- [ ] **T6 — En Descanso la ilustración se cubre con un velo azul frío; implements PD3, respects PD6.**
  Mezcla normal sobre `night-900` con opacidad en token, en la capa fija y también sobre el color de reserva; se mantiene en pausa (el fondo no cambia al pausar). Retira las superficies planas de Trabajo y Descanso de la tarea #1. Oculto en colores forzados, con su guarda en `app.spec.ts`. Cambio instantáneo, sin transición.
- [ ] **T7 — Halo en el tiempo: amarillo en Trabajo, cian en Descanso, ninguno en pausa; implements PD5, PD3, PD6.**
  Tokens `$type: shadow` (los primeros del JSON): amplía `tokens.spec.ts` para proyectar objetos de sombra. Halo ajustado, opacidad ≤ 0,35, dentro de la caja de los dígitos. En pausa el tiempo queda gris sin halo.
- [ ] T8 — Brillo amarillo suave en Empezar (primario, parado) y en el preajuste elegido, ninguno en reanudar ni en desactivado, y sombra suave en el diálogo; implements PD5, respects PD6.

## Group 4 — Cierre _(barrido final y README; sin riesgo)_

- [ ] T9 — Barrido de tokens: ningún token de la tarea #1 queda sin uso, ningún par de contraste apunta a uno retirado; `validate`, `contrast`, tests, lint, typecheck y build en verde; respects PD2.
- [ ] T10 — Pie de foto del README: «Tema ilustrado de la app. La ilustración de fondo está generada con IA.»; la imagen y su texto alternativo no cambian; implements PD8.
