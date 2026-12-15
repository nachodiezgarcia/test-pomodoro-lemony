# Tasks — Tema ilustrado

> PRD: `docs/prds/tema-ilustrado-2026-12-15.md`

## What this delivers

La app deja el fondo oscuro liso y pasa a verse sobre la ilustración magenta y violeta de la
maqueta del README, que llena la pantalla y se queda quieta al desplazarse (también en el móvil).
Es la única apariencia: no hay selector de tema. El tiempo, la etiqueta y el contador llevan una
sombra oscura fina pegada a las letras, y los botones, los preajustes y el diálogo pasan a ser
paneles oscuros casi opacos, así que todo se sigue leyendo sea cual sea la parte del dibujo que
quede detrás; no hay ninguna mancha oscura en el centro. Lo que cambia según el estado:

- **Trabajo**: tiempo amarillo con un halo amarillo suave.
- **Descanso**: la ilustración se cubre con un velo azul frío; tiempo blanco con halo cian y la etiqueta en amarillo.
- **En pausa**: el tiempo se apaga a gris y sin halo; «EN PAUSA» en amarillo como ahora.
- **Empezar y el preajuste elegido** llevan un brillo amarillo suave.
- **Meteoros en el descanso**: al acabar un Trabajo y empezar un descanso caen de 5 a 7 cristales recortados de la propia ilustración, en diagonal desde arriba, rebotan entre ellos y en los bordes y se quedan en el suelo de la pantalla; durante el descanso se pueden coger, arrastrar, girar y lanzar con el ratón o el dedo, y al empezar el Trabajo siguiente cada uno se deshace en una nube de polvo que se desvanece.
- **Alto contraste**: la ilustración, el velo, los brillos y los meteoros desaparecen y la app se ve como hasta ahora.

El temporizador funciona exactamente igual. Solo hay dos animaciones: los meteoros del descanso y, al pasar el ratón por un preajuste no elegido, su fondo que se tiñe poco a poco de un amarillo translúcido y vuelve igual de suave al salir. Con «reducir movimiento» activado, el preajuste cambia al instante y los meteoros aparecen ya posados en el suelo y se van sin nube de polvo. En el README, la imagen de la
maqueta se queda sin pie de foto.

## Before code

- **La imagen de fondo solo existe en tu carpeta de Descargas.** `fondo-pomodoro.webp` no está en el repositorio: la primera tarea la copia tal cual (sin recomprimir) de `~/Downloads/fondo-pomodoro.webp` a `public/fondo-pomodoro.webp`; si para entonces ya no está ahí, el trabajo se para y te la pide.
- **Paneles al 92 % de opacidad, con el borde de siempre.** El diseño deja elegir entre paneles al 92 % o paneles al 85 % con un borde más claro; se toma el 92 %, que deja el contraste más holgado sobre cualquier zona del dibujo; para que el borde pase 3:1 también en Descanso (sobre el panel azulado previsto daba 2,76:1), el panel de descanso se basa en `night-900` en lugar de `night-800` y queda algo más oscuro y menos azul (decidido por ti en D001), aunque se intuye un poco menos la ilustración detrás que con el «en torno al 85 %» del PRD. Discarded: paneles al 85 % con un borde más claro solo en los paneles.
- **Recortar los cristales de la ilustración puede no ser posible con lo que hay en esta máquina.** Para los meteoros hay que sacar de `fondo-pomodoro.webp` imágenes de cristales con fondo transparente; aquí solo hay `ffmpeg` y `sips` (ni ImageMagick ni Pillow) y no se pueden añadir dependencias. La primera tarea de los meteoros recorta uno antes que nada: si no sale un recorte limpio, el trabajo se para y te pregunta, en lugar de sustituirlos por formas dibujadas.
- **La regla `.claude/rules/design-tokens.md` quedará desfasada al terminar.** Dice que la maqueta es un tema «en preparación» cuyos tokens «no están todavía en el JSON». Esta tarea no la toca: una convención solo cambia a través del Architect y con tu sí, así que se propone actualizarla en el cierre de la tarea.

## Agent-decided

### User-visible

- **Anillo de foco de dos tonos (crítica de diseño).** Anillo amarillo con un borde exterior oscuro (token), con su propio par de contraste, porque el anillo cae sobre la ilustración. Discarded: solo el anillo amarillo de la tarea #1, que puede perderse sobre los dorados del dibujo.
- **Sombra del texto sobre la ilustración (en lugar del oscurecido central, PD11).** Sombra oscura fina sin `spread`, en token, pegada a las letras de etiqueta, tiempo y contador; el halo de color del tiempo se apila por fuera y en pausa solo queda la sombra oscura. Sus pares de contraste son solo un mínimo: la comprobación real es en el navegador sobre las zonas más claras del dibujo (cristales dorados, magenta claro), en la revisión. Discarded: una sombra ancha y difusa, que volvería a parecer una mancha.
- **Separador sobre la ilustración (PD11).** La línea entre botones y preajustes queda sobre el dibujo; es decorativa y no tiene mínimo de contraste. Discarded: darle un fondo o una sombra propios.
- **Colores forzados (crítica de diseño).** Una regla explícita de alto contraste oculta la capa de la ilustración y el velo; las sombras y halos los quita el navegador. Discarded: confiar en que el sistema los quite, cuando los navegadores mantienen las imágenes `url()`.
- **Estado pulsado (crítica de diseño).** Botones de contorno y filas de preajuste pulsados: panel opaco en un tono más claro y borde `text-strong`, con tokens de Trabajo y de Descanso. Discarded: el relleno `surface-raised` de la tarea #1.
- **Velo de descanso (crítica de diseño).** Mezcla normal sobre `night-900` (el color de descanso de la tarea #1), en la capa fija y también sobre el color de reserva, para que un descanso se note aunque la imagen no haya cargado; panel de descanso sobre `night-900` al 92 % (D001). Discarded: un velo con `mix-blend-mode`.
- **Límites del halo (crítica de diseño).** Ajustado (desenfoque del orden del grosor del trazo), opacidad ≤ 0,35 y sin salir de la caja de los dígitos, revisado en el navegador en la revisión. Discarded: un halo amplio como el de la maqueta, que emborrona los dígitos.
- **Imagen como archivo público y token (crítica de diseño).** `public/fondo-pomodoro.webp`, con un token `$type: string` que guarda `url(/fondo-pomodoro.webp)`. Discarded: importarla desde `src/` para que Vite le ponga un hash en el nombre.
- **Capa fija (crítica de diseño).** `position: fixed; inset: 0`, para que no cambie de tamaño al plegarse la barra del navegador; en móviles 3× la imagen se amplía unas 1,6 veces y se acepta. Discarded: una capa de altura `100vh` y una versión más grande de la imagen para móviles 3×.
- **Sin brillo en Reanudar (crítica de diseño).** El brillo de Empezar solo aparece cuando está parado; en pausa, el botón de reanudar no brilla («se apaga la luz»). Discarded: brillo también en reanudar.
- **Cómo se gira un meteoro.** Al cogerlo por un punto que no es su centro y arrastrarlo, gira solo (como un objeto real colgando del dedo), y al soltarlo conserva su giro. Discarded: girarlo con dos dedos o con la rueda del ratón.
- **Forma con la que chocan los meteoros.** Cada meteoro choca como un círculo de su tamaño, así que dos cristales pueden rebotar con un pequeño hueco entre sus puntas. Discarded: choques con el contorno exacto de cada cristal, mucho más código propio.
- **Si el descanso entero pasa sin que la página se actualice (p. ej. el ordenador dormido).** Cuenta el tramo en el que la app se encuentra al volver: si es un descanso que empezó tras un Trabajo, caen los meteoros; si ya es Trabajo, no aparece ninguno y los que hubiera hacen «puff». Discarded: reproducir la caída y el «puff» de cada tramo que se saltó.
- **Dónde pueden cogerse los meteoros.** En cualquier zona de la pantalla que no ocupe un control de la app (botones, preajustes, diálogo): esos quedan por encima y reciben sus clics; el hueco vacío de la columna deja pasar el puntero hasta el meteoro. Discarded: meteoros solo alcanzables fuera de la columna.

### Internal

- **Dónde vive la capa fija.** Un `<div>` vacío con `aria-hidden="true"`, primer hijo de `<body>` en `index.html`; el color de reserva, la imagen y el velo de descanso son capas de fondo de ese mismo elemento. Discarded: un pseudo-elemento `body::before`.
- **Colores translúcidos en los tokens.** Paneles, velo y colores de halo y de la sombra del texto son tokens de color con alfa (como `black-alpha-70`, ya en el JSON), para que `lemony design-tokens contrast` los mida; cada opacidad queda además como token `opacity.*` de `$type: number`, y `tokens.spec.ts` comprueba que el alfa de cada color coincide con su token de opacidad. Discarded: solo tokens de opacidad combinados con `color-mix()` en `app.css`, que la herramienta de contraste no puede medir.
- **Sombras en `tokens.spec.ts`.** Los tokens `$type: shadow` se proyectan como `offsetX offsetY blur [spread] color`, y el spec formatea el objeto igual; los halos de texto no llevan `spread` (`text-shadow` no lo admite). Discarded: guardar las sombras como cadenas de texto.
- **Pruebas de colores forzados.** `app.spec.ts` comprueba la regla que oculta capa y velo, igual que las guardas existentes; la revisión en el navegador con alto contraste emulado sigue siendo la prueba real. Discarded: solo la revisión manual.
- **Núcleo puro y capa del DOM para los meteoros.** La física, el ciclo de vida y el polvo viven en `src/core/meteors.ts`, puros, con reloj inyectado y paso de tiempo fijo, testeados sin navegador; `src/ui/` solo los pinta y traduce el puntero, con un bucle de `requestAnimationFrame` que se para cuando no hay nada que mover o la pestaña está oculta, y que al volver limita el salto de tiempo. Discarded: física y DOM mezclados en un mismo módulo.
- **Cómo se pintan.** Cada meteoro es un `<img>` dentro de una capa fija `aria-hidden` entre el velo y la columna, movido con `transform`, y el polvo son unos pocos elementos pequeños de la misma capa. Discarded: un `<canvas>`, que obliga a calcular a mano sobre qué meteoro cae el puntero.
- **Qué es token y qué no.** Tamaños, sombra, colores del polvo y duración del «puff» son tokens; la gravedad, el rebote y el rozamiento son constantes de la física en `src/core/meteors.ts`, porque son comportamiento y no valor de diseño. Discarded: exponer la física como tokens CSS.
- **Cómo se detecta el cambio de tramo.** Comparando el tramo visto en cada actualización con el anterior, no solo lo que devuelve `tick()`, porque `reset()` y `confirmPreset()` también pueden avanzar de tramo por dentro sin que `main.ts` lo vea. Discarded: fiarse solo de la lista de tramos que devuelve `tick()`.
- **Retirada de los tokens planos.** Cada tarea retira los tokens de la tarea #1 que deja sin uso (superficies, `surface-raised*`) y reescribe sus pares de contraste; la última tarea barre lo que quede. Discarded: retirarlos todos al final, con pares de contraste apuntando a tokens muertos entre medias.

## Group 1 — Ilustración de fondo fija _(tracer ejecutable: la app sobre la ilustración; daño: si la capa no se oculta en colores forzados, quien usa alto contraste lee el texto sobre el dibujo y nadie lo nota, porque la herramienta de contraste solo mide pares de tokens)_ [risk: other]

- [x] **T1 — La ilustración llena la pantalla detrás de todo y se queda fija al desplazarse; implements PD1, PD2, PD7.**
  Copia `~/Downloads/fondo-pomodoro.webp` byte a byte a `public/fondo-pomodoro.webp` (si no existe, raise-discovery). Tokens nuevos: la imagen (`$type: string`, `url(/fondo-pomodoro.webp)`) y el color de reserva violeta oscuro tomado del centro de la ilustración. Capa fija propia (`position: fixed; inset: 0`, `aria-hidden`, fuera del árbol de accesibilidad) con recorte centrado en el remolino (~51 % / 50 %), `cover`; la app se desplaza por encima. Sustituye el fondo liso de Trabajo de la tarea #1 (sin selector de tema, PD2). `validate`, `tokens.spec.ts` y `vite build` en verde.
- [x] T2 — En colores forzados la capa de la ilustración se oculta (`display: none`) y la app se ve como en la tarea #1; guarda en `app.spec.ts`; respeta la decisión técnica del PRD sobre alto contraste.

## Group 2 — Legibilidad: paneles, sombra del texto y foco _(el contraste AA del tema depende de estas tres piezas y se revisan juntas; daño: un panel, una sombra de texto o un anillo demasiado débil deja texto o foco ilegibles sobre zonas concretas del dibujo, sin que nadie lo vea si los pares no usan el token con su opacidad)_ [risk: other]

- [x] **T3 — Botones de contorno, filas de preajuste y diálogo pasan a paneles oscuros al 92 %, con tonos de Trabajo y Descanso y estado pulsado nuevo; implements PD4.**
  Panel de trabajo sobre `ink-800`, de descanso sobre `night-900` (D001, PD10), ambos al 92 % y con el borde de siempre; pulsado opaco más claro con borde `text-strong` (Trabajo; en Descanso, `night-800` opaco) en lugar de `surface-raised`; el diálogo toma el panel de descanso en un descanso. Pares `com.lemony.contrast` de texto y borde sobre panel (Trabajo y Descanso). Retira los tokens `surface-raised*` que quedan sin uso. `lemony design-tokens contrast` en verde.
- [x] **T4 — Sombra oscura fina pegada a las letras de etiqueta, tiempo y contador, legible sobre cualquier parte de la ilustración, sin oscurecido central; implements PD11.**
  Token `$type: shadow` sin `spread`; ningún token ni regla de oscurecido radial. Fuerte lo bastante para el tiempo gris en pausa y el tiempo amarillo sobre los cristales dorados; el halo de color del tiempo (PD5) se apila por fuera y en pausa solo queda la sombra oscura. Los pares de contraste de estos textos se miden contra el valor más oscuro que garantiza la sombra, solo como mínimo; la prueba real es en el navegador sobre las zonas más claras del dibujo. El separador queda sobre la ilustración, decorativo.
- [x] T5 — Anillo de foco de dos tonos (amarillo más un borde exterior oscuro, token) en botones y preajustes, con su par de contraste; respeta el objetivo WCAG AA del PRD.

## Group 3 — Descanso, halos y brillos _(los estados que se distinguen de un vistazo; cierra con los tres estados revisables en el navegador)_

- [x] **T6 — En Descanso la ilustración se cubre con un velo azul frío; implements PD3, respects PD6.**
  Mezcla normal sobre `night-900` con opacidad en token, en la capa fija y también sobre el color de reserva; se mantiene en pausa (el fondo no cambia al pausar). Retira las superficies planas de Trabajo y Descanso de la tarea #1. Oculto en colores forzados, con su guarda en `app.spec.ts`. Cambio instantáneo, sin transición.
- [x] **T7 — Halo en el tiempo: amarillo en Trabajo, cian en Descanso, ninguno en pausa; implements PD5, PD3, PD6.**
  Tokens `$type: shadow` (los primeros del JSON): amplía `tokens.spec.ts` para proyectar objetos de sombra. Halo ajustado, opacidad ≤ 0,35, dentro de la caja de los dígitos. En pausa el tiempo queda gris sin halo.
- [x] T8 — Brillo amarillo suave en Empezar (primario, parado) y en el preajuste elegido, ninguno en reanudar ni en desactivado, y sombra suave en el diálogo; implements PD5, respects PD6.

## Group 4 — Cierre _(barrido final y README; sin riesgo)_

- [x] T9 — Barrido de tokens: ningún token de la tarea #1 queda sin uso, ningún par de contraste apunta a uno retirado; `validate`, `contrast`, tests, lint, typecheck y build en verde; respects PD2.
- [x] T10 — Quita el pie de foto (`<sub>`) bajo la imagen del README y no pone ninguno; la imagen y su texto alternativo no cambian; implements PD9, respects PD8.

## Group 5 — Transición en los preajustes _(añadida durante la implementación por petición del requester; una animación CSS acotada, revisable por separado)_

- [x] **T11 — Al pasar el ratón por un preajuste no elegido, su fondo pasa suave a un amarillo translúcido y vuelve suave al salir; implements PD12.**
  Unos 300 ms con aceleración y frenada, a la ida y a la vuelta; el borde del círculo y el subrayado del título se calientan hacia el amarillo; el preajuste elegido no cambia al pasar el ratón, y al pulsar pasa al estilo de elegido ya construido (puede usar la misma curva). Duración, curva y relleno son tokens (`duration`, `cubicBezier`, color con alfa) proyectados y comprobados por `tokens.spec.ts`; pares de contraste del texto sobre el relleno del hover. Con `prefers-reduced-motion: reduce`, sin transición; en colores forzados, sin relleno translúcido y el hover de la tarea #1. Ninguna otra transición CSS en la app (los meteoros los mueve su propio bucle, PD13).

## Group 6 — Meteoros en el descanso _(añadido durante la implementación: física y puntero escritos a mano, sin dependencias; 5 tareas porque es una sola función pedida como un todo y cortarla dejaría un punto de control con meteoros que nunca se van; daño: una capa decorativa que roba el puntero a un control en zonas que nadie prueba, entra en el árbol de accesibilidad o en el orden del teclado, o deja un bucle de animación corriendo sin nada que mover y gasta batería, sin que nadie lo vea)_ [risk: other]

- [x] **T12 — Tracer: un cristal recortado de la ilustración cae al empezar un descanso tras un Trabajo, en diagonal desde arriba, por gravedad a velocidad real, y se queda en el suelo de la pantalla; implements PD13.**
  Primero el recorte: una imagen con transparencia en `public/` sacada de `public/fondo-pomodoro.webp` con las herramientas presentes (`ffmpeg`, `sips`), sin dependencias nuevas; si no sale un recorte limpio, raise-discovery (T5) y nunca formas dibujadas ni otro sustituto. Núcleo puro en `src/core/meteors.ts` (reloj inyectado, paso fijo, tests con reloj falso: caída, reposo en el suelo) y capa fija `aria-hidden` entre el velo y la columna. Solo al pasar de Trabajo a descanso (corto o largo); no al cargar, al elegir preajuste ni al reiniciar. El fondo no cambia.
- [x] **T13 — De 5 a 7 meteoros de varios tamaños, entrando por lados alternos, con giro, rebote en los bordes y entre ellos, y sombra suave; implements PD13.**
  Recortes del resto de cristales (misma regla de discovery que T12). Choque como círculos; tests del núcleo para rebote en bordes, choque entre dos y reposo. Tamaños y sombra como tokens (regla de design tokens).
- [x] **T14 — Coger, arrastrar, girar y lanzar meteoros con ratón y dedo durante el descanso, sin tapar nunca un control; implements PD13.**
  Eventos de puntero (ratón y táctil) con captura; giro al arrastrar por un punto descentrado; al soltar conserva la velocidad y el giro; cursor de agarre. Los controles de la app quedan por encima y reciben sus clics; el hueco vacío de la columna deja pasar el puntero. La lógica de arrastre y lanzamiento, en el núcleo y testeada.
- [x] **T15 — Al empezar el Trabajo siguiente cada meteoro hace «puff»: nube de polvo en sus colores que se desvanece en un segundo; pausar o reiniciar el descanso no los quita; implements PD13.**
  El cambio de tramo se detecta comparando el tramo de cada actualización (también el que avanza dentro de `reset()` o `confirmPreset()`); tras un salto largo cuenta el tramo final. Con la pestaña oculta la simulación espera y sigue al volver; el bucle se para cuando no queda nada. Colores y duración del polvo como tokens. Tests del ciclo de vida en el núcleo.
- [x] T16 — Con «reducir movimiento» los meteoros aparecen ya posados, se pueden mover y se van sin «puff»; en alto contraste no aparecen; ocultos al lector de pantalla y fuera del foco de teclado; implements PD13.
