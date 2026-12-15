# Tasks — Temporizador Pomodoro de una sola página

> PRD: `docs/prds/pomodoro-timer-2026-12-14.md`

## What this delivers

Una página web nueva (Vite y TypeScript, sin framework) con un temporizador Pomodoro. Al abrirla
muestra «Trabajo 25:00» parado. Con Empezar, Pausar y Reiniciar se maneja el tramo actual; al
acabar un tramo suenan tres pitidos cortos seguidos y empieza solo el siguiente (descanso de 5 minutos, o de 15
tras cada 4 pomodoros). La pantalla enseña el tramo, el tiempo en grande, cuántos pomodoros llevas
y cuánto falta para el descanso largo, y mientras corre el título de la pestaña muestra el tiempo
(`24:13 · Trabajo`). Debajo de los botones se puede elegir entre tres duraciones (25/5/15, 50/10/30
y 15/3/10); si hay un tramo a medias, la app pregunta antes de cortarlo. El diseño es oscuro con
acento amarillo, sin animaciones, usable con teclado, lector de pantalla y móvil. Al recargar, todo
empieza de cero.

## Before code

- **ESLint con TypeScript necesita dos paquetes más.** Se instalan `typescript-eslint` y `@eslint/js` junto a ESLint, porque ESLint solo no sabe leer archivos `.ts`; ninguna otra dependencia aparte de Vite, TypeScript, Vitest y ESLint. Discarded: ESLint sin soporte de TypeScript, que no revisaría ningún archivo del proyecto (todo es `.ts`).
- **El título de la pestaña puede ir a saltos en una pestaña oculta mucho rato.** El reloj de la página es un temporizador normal: Chrome, tras unos 5 minutos con la pestaña oculta, solo le deja actualizarse una vez por minuto, así que el título puede quedarse atrás hasta un minuto; el tiempo real no se pierde y la pantalla es exacta al volver, y el pitido va por su cuenta (PD5). Discarded: mover el reloj a un Web Worker para que el título se actualice cada segundo también en segundo plano (más piezas que mantener).
- **Las pruebas automáticas del DOM necesitarían una dependencia extra (jsdom).** Como dice el PRD, la interfaz se comprueba a mano en el navegador; para que eso sea lo mínimo, todo lo que decide qué se ve (textos, botones activos, título, anuncios, colores del tramo) se escribe como lógica pura con tests de Vitest, y el código que toca el DOM queda fino.

## Agent-decided

### User-visible

- **Foco al desactivarse un botón (crítica de diseño).** Al desactivarse el botón pulsado, el foco pasa a su pareja (Empezar → Pausar, Pausar → Empezar); Reiniciar lo conserva. Discarded: dejar que el foco se pierda al desactivarse el botón.
- **Tokens de tipografía (crítica de diseño).** Tiempo con tamaño fluido según anchura y altura entre un mínimo y un máximo, interletrados y tamaños de etiqueta, cuerpo y botón fijados; `tabular-nums` obligatorio. Discarded: dejar la tipografía a criterio de quien implemente.
- **Hover y pulsado (crítica de diseño).** Definidos con tokens como en §5 del diseño. Discarded: dejarlos sin definir.
- **Anillo de foco separado del botón (crítica de diseño).** Anillo de 2 px a 2 px del botón, sobre el fondo. Discarded: anillo pegado, invisible sobre el relleno amarillo.
- **Marcas del ciclo (crítica de diseño).** Texto accesible «Llevas N de 4 para el descanso largo · M pomodoros», marcas `aria-hidden`, llenas durante el descanso largo y vacías al empezar el siguiente Trabajo. Discarded: texto accesible ambiguo y momento de vaciado sin fijar.
- **Anuncios (crítica de diseño).** Sin aviso de minutos en el primer minuto del tramo; etiquetas en caja normal en el DOM y mayúsculas por CSS; separador `·` oculto; «Reiniciado» con tramo y duración. Discarded: anunciar también en el primer minuto y leer el separador.
- **Colores forzados (crítica de diseño).** En Alto contraste, botones y filas conservan el borde, el primario y el preajuste elegido se distinguen sin relleno y las marcas usan `currentColor`. Discarded: confiar en los rellenos, que desaparecen en ese modo.
- **Limpieza de tokens (crítica de diseño).** `on-accent` reutiliza el tono más oscuro, la escala de tamaños se ordena y el desactivado conserva el borde visible. Discarded: desactivado sin borde.
- **Dónde se ve variance = medium (crítica de diseño).** En el sistema de color que cambia con el tramo (§2). Discarded: distinguir los tramos solo por la etiqueta.
- **Diálogo (crítica de diseño).** Foco inicial en Cancelar, Escape cancela, el foco vuelve al preajuste pulsado y el reloj no se detiene mientras se pregunta. Discarded: foco inicial en «Finalizar tramo» y reloj detenido durante la pregunta.
- **Títulos de los preajustes (crítica de diseño).** «Clásico», «Concentración larga» y «Tramos cortos». Discarded: preajustes sin título, solo con la combinación.
- **Segunda pasada de la crítica.** Preajustes como botones `aria-pressed` en un grupo con nombre solo accesible, nombre del botón = título y círculo `aria-hidden`; diálogo y relleno de pulsado en la superficie azulada durante un descanso; tokens para telón, diálogo y texto del círculo; pares de contraste de borde y foco sobre superficies elevadas; si el tramo acaba con el diálogo abierto, el siguiente empieza y «Finalizar tramo» reinicia ese. Discarded: preajustes como radios, en los que cada flecha abriría el diálogo.
- **Si pasan varios tramos sin que la página pueda actualizarse (p. ej. el ordenador dormido).** Al volver, la app avanza por todos los tramos que habrían terminado, cuenta sus pomodoros y sigue en el tramo que toca por la hora real, sin pitidos atrasados. Discarded: avanzar un solo tramo y seguir desde ahí, lo que dejaría el reloj por detrás de la hora real.
- **Redondeo del tiempo mostrado.** Se muestran los segundos restantes redondeados hacia arriba: al pulsar Empezar se sigue viendo `25:00` durante el primer segundo y `00:00` coincide con el fin del tramo. Discarded: redondear hacia abajo, que salta a `24:59` nada más empezar.
- **Pulsar el preajuste que ya está elegido.** No hace nada: ni diálogo ni reinicio. Discarded: preguntar igualmente y reiniciar el tramo con la misma duración.
- **Pausa entre los tres pitidos (PD9).** Unos 0,1 s de silencio entre pitido y pitido, así los tres duran unos 0,8 s en total; cada pitido lleva subida y bajada de volumen muy cortas para que no chasquee, y el primero suena justo al acabar el tramo. Discarded: una pausa tan larga como el pitido (0,2 s), que deja el total justo en 1 s.
- **Pausar o Reiniciar con los pitidos ya sonando.** Si el primero de los tres ya ha empezado, los tres terminan enteros (son del tramo que acaba de terminar); si aún no ha empezado, se cancelan los tres. Discarded: cortar en seco los pitidos que aún no han sonado.

### Internal

- **Estructura del código.** `src/core/` (ciclo, preajustes y formato, puros y con reloj inyectado), `src/ui/` (presentación pura y anuncios, más el enlace fino con el DOM), `src/audio/` (pitido) y `src/main.ts` como punto de entrada. Discarded: todo en un único `main.ts`.
- **Reloj y tick.** El núcleo recibe `now()` en milisegundos de la hora real (`Date.now` en producción) y guarda la marca de fin del tramo; la página recalcula con un `setInterval` de 250 ms. Discarded: `requestAnimationFrame`, que se para en una pestaña oculta y dejaría el título quieto.
- **Programación del pitido.** Cada vez que un tramo empieza a correr (Empezar o transición automática) se programan los tres osciladores de PD9 a partir de `ctx.currentTime + (finDelTramo − ahora)`, guardados como una sola programación pendiente que se cancela entera al pausar, reiniciar o confirmar un cambio de preajuste, con la misma regla de margen (`LATE_GRACE_MS`) que el pitido único. El `AudioContext` se inyecta tras una interfaz para testearlo con un doble. Discarded: programar de golpe los pitidos de todo el ciclo, que obliga a cancelar muchos en cada pausa.
- **Tokens en CSS.** `src/styles/tokens.css` declara como propiedades personalizadas los tokens semánticos y de componente de `docs/design-tokens.json`, con un test de Vitest que falla si algún valor deja de coincidir con el JSON. Discarded: un plugin de Vite que genere el CSS al compilar.
- **Scripts y entorno.** npm (ya hay `package-lock.json`); scripts `dev`, `build`, `typecheck`, `test` y `lint`; TypeScript en modo `strict`; Vitest con entorno `node`; `@lemoncode/lemony` se queda en `devDependencies`. Discarded: otro gestor de paquetes.

## Group 1 — Proyecto y primer tramo en marcha _(instala la cadena de herramientas y deja algo ejecutable: el único grupo que añade código de terceros)_ [risk: supply-chain]

- [x] T1 — Proyecto Vite + TypeScript sin framework, con Vitest y ESLint; respeta la lista cerrada de dependencias del PRD.
  `package.json` con los scripts `dev`, `build`, `typecheck`, `test` y `lint`; dependencias solo `vite`, `typescript`, `vitest`, `eslint`, `@eslint/js` y `typescript-eslint` (más `@lemoncode/lemony`, que se conserva). `index.html` con `lang="es"` y título `Pomodoro`. Los cinco scripts pasan en verde sobre el proyecto vacío.
- [x] T2 — Tracer: núcleo con reloj inyectado que arranca un Trabajo de 25:00 por hora real, formato mm:ss y página mínima que lo muestra en cuenta atrás; implements PD5.
  El núcleo guarda la marca de fin del tramo y calcula el restante como fin − ahora (nunca restando ticks); `mm:ss` con redondeo hacia arriba. Tests unitarios con reloj falso. La página muestra la etiqueta, el tiempo y un botón Empezar que lo pone en marcha.

## Group 2 — Ciclo completo en el núcleo _(lógica pura y testeada sin DOM; cierra con el núcleo entero verificable por tests)_

- [x] T3 — Pausar, reanudar con Empezar y Reiniciar al inicio del tramo actual quedando parado; distingue «parado» de «en pausa»; implements PD1, PD8.
  Pausar conserva el restante; Empezar desde la pausa fija una nueva marca de fin. Reiniciar desde en marcha o en pausa deja el tramo actual completo y parado, sin rastro de pausa. Tests con reloj falso.
- [x] T4 — Transición automática a la hora exacta del fin, descanso largo cada 4 pomodoros y contador; implements PD3, PD5.
  Un pomodoro cuenta al terminar un Trabajo; el siguiente tramo empieza en la marca de fin del anterior. Si han pasado varios tramos sin tick, el núcleo avanza por todos (cuenta sus pomodoros). Posición en el ciclo 0–4: llena durante el descanso largo, vuelve a 0 al empezar el siguiente Trabajo. El núcleo informa de qué tramos acaban de empezar para que la capa de audio y los anuncios reaccionen.
- [x] T5 — Preajustes 25/5/15 (por defecto), 50/10/30 y 15/3/10 en el núcleo; cambio directo sin tramo a medias, confirmación con tramo a medias; implements PD6, PD7.
  Sin tramo a medias (parado), el cambio se aplica y el tramo actual muestra su nueva duración completa. En marcha o en pausa, el núcleo indica que hace falta confirmar; confirmar reinicia el tramo actual (el que esté en curso en ese momento) con la nueva duración y lo deja parado; cancelar no cambia nada. El contador se conserva siempre; el ciclo sigue siendo de 4. Elegir el preajuste ya activo no hace nada.

## Group 3 — Pantalla principal _(primera interfaz completa que el humano puede probar a mano en el navegador)_

- [x] T6 — Presentación pura: del estado del núcleo a textos, botones activos, contador, título de la pestaña y tema del tramo; implements PD2, PD3, PD4, PD8.
  Etiqueta del tramo y sufijo «En pausa» solo en pausa; Empezar desactivado en marcha y Pausar desactivado parado o en pausa; variante de Empezar (primaria / contorno de acento / desactivado); `1 pomodoro` / `N pomodoros` y el texto accesible «Llevas N de 4 para el descanso largo · M pomodoros»; título `mm:ss · <Tramo>` en marcha y `Pomodoro` si no; tema trabajo / descanso / en pausa. Tests unitarios de cada caso del §6 y la tabla §10 del diseño.
- [x] T7 — Pantalla de una columna según el diseño: etiqueta, tiempo, marcas, botones, estilos desde tokens y comportamiento de foco; implements PD1, PD2.
  Construye §2, §4, §5 (botones y marcas), §6, §7 y §9 de `plan/ui-handoff.md` con el skill `build-ui`: tokens como propiedades CSS (con el test de coincidencia con el JSON), sin animaciones ni transiciones, colores forzados, sin desbordes desde 320 px de ancho ni en horizontal a ~320 px de alto, objetivos de 44 px. Al desactivarse el botón pulsado, el foco pasa a su pareja. Verificación a mano en navegador; `lemony design-tokens validate` y `contrast` en verde.
- [x] T8 — Anuncios para lector de pantalla en una región `aria-live="polite"`.
  Lógica pura testeada que decide el anuncio: «Empieza <Tramo>», «En marcha», «En pausa», «Reiniciado, <Tramo> mm:ss», «Quedan N minutos» / «Queda 1 minuto» cada minuto con 15 o menos, solo en marcha y nunca en el primer minuto del tramo. El tiempo no se anuncia cada segundo. Enlace con la región en el DOM.

## Group 4 — Preajustes y diálogo de confirmación _(primer diálogo modal: un fallo de foco deja al usuario de teclado o lector de pantalla atrapado o perdido)_ [risk: other]

- [x] T9 — Lista de preajustes siempre visible bajo los botones, como botones `aria-pressed` en un grupo «Duración de los tramos»; implements PD6.
  Anatomía, estados y estructura accesible del §5 del diseño (nombre = título, descripción por `aria-describedby`, círculo `aria-hidden`). Sin tramo a medias, el cambio se aplica directamente y se anuncia «Tiempos: <Título>, a, b y c minutos». Lógica de textos testeada; DOM a mano.
- [x] T10 — Diálogo modal propio (`<dialog>`) al cambiar de preajuste con un tramo a medias; implements PD7, PD8.
  «¿Seguro que quieres finalizar el tramo?» con «Finalizar tramo» y «Cancelar». Foco inicial en Cancelar; Escape cancela; al cancelar, la selección sigue en el preajuste anterior y el foco vuelve al botón pulsado; al confirmar, el preajuste pulsado queda elegido, conserva el foco, el tramo queda parado sin «En pausa» y el contador se conserva. El reloj sigue corriendo con el diálogo abierto; fondo azulado en descansos. Verificación a mano con teclado y lector de pantalla.

## Group 5 — Pitido con la Web Audio API _(costura nueva con el audio del navegador y la suposición sin comprobar de PD5; aislada para revisarla a mano en un navegador real)_

- [x] T11 — Pitido corto de fin de tramo programado por adelantado en el reloj del `AudioContext`, creado o reanudado al pulsar Empezar y cancelado al pausar, reiniciar o confirmar un cambio de preajuste; implements PD5.
  Se programa un pitido para el fin de cada tramo que empieza a correr (también en las transiciones automáticas), calculado desde la hora real. Tests con un `AudioContext` falso inyectado: crea/reanuda en Empezar, programa en el instante correcto, cancela en pausa/reinicio/confirmación, reprograma en cada tramo. Comprobación manual del PRD (Assumptions): arrancar, ocultar la pestaña hasta el fin del tramo y oír el pitido a su hora; pausar o reiniciar antes del fin y confirmar que no suena.

## Group 6 — Tres pitidos al acabar el tramo _(tarea añadida por la discovery D001; por defecto en su propio grupo y sobre la misma costura de audio que el grupo 5, revisable a mano en un navegador real)_

- [x] T12 — Al acabar cada tramo suenan tres pitidos seguidos (mismo tono de unos 880 Hz y 0,2 s, pausa corta entre ellos, menos de 1 s en total) en lugar de uno; implements PD9, respeta PD5.
  Los tres se programan por adelantado en el reloj del `AudioContext` para el fin de cada tramo que empieza a correr (también en las transiciones automáticas) y se cancelan juntos al pausar, reiniciar o confirmar un cambio de preajuste. Se conservan la regla de margen `LATE_GRACE_MS` (un tramo recién terminado conserva sus pitidos aunque el reloj de audio vaya un poco por detrás) y el «sin pitidos atrasados» tras dormir el ordenador; si el primero ya está sonando, los tres terminan. Tests con el `AudioContext` falso: tres osciladores en los instantes correctos, total menor de 1 s, cancelación conjunta en pausa/reinicio/confirmación, margen y caso tras dormir. Comprobación manual: oír los tres pitidos con la pestaña oculta y ninguno al pausar o reiniciar antes del fin.
