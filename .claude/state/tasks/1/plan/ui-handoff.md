# UI handoff — #1 Temporizador Pomodoro

**Status**: completed

> Owned by the Orchestrator (authored via `grill-ui`). Sibling of the plan. The implementer builds
> from this via the `build-ui` skill; the design QA lens checks the built UI against it at REVIEW.
> Decisions-altitude; text-first; tokens by reference.
> PRD: `docs/prds/pomodoro-timer-2026-12-14.md` (PD1–PD8).

## 1. Personas / users served

- Ver `docs/personas.md` (creado en esta definición). Resumen: una persona trabajando en
  escritorio, con el Pomodoro abierto en otra ventana o pestaña, que lo mira de reojo. El tiempo
  tiene que leerse a distancia y desde el título de la pestaña (PD4).
- El móvil debe funcionar bien (táctil, sin zoom ni desbordes), pero no es el caso que se optimiza
  primero.

## 2. Aesthetic direction

**Tone preset**: controlled (sobrio), con un solo gesto fuerte: el tiempo enorme.
**Dials**: variance = medium · motion = low (sin animaciones ni transiciones: PRD) · density = low
**Brand references**: ninguna.
**Voice / feel**: tranquilo, directo, legible de reojo.

- **Tipografía del tiempo**: sans del sistema, gruesa (800) y compacta (interletrado negativo,
  token `component.timer.tracking`), con **cifras tabulares obligatorias** (`tabular-nums`), para que
  no bailen cada segundo. Solo fuentes del sistema: no se descarga ninguna. Tipo "reloj de
  estación". Descartadas: la monoespaciada amarilla y la sans fina blanca con acento.
- **Resto del texto**: sans del sistema. La etiqueta del tramo va en mayúsculas pequeñas con
  interletrado amplio; el texto del DOM está en minúsculas normales y las mayúsculas las pone el
  CSS.
- **Trabajo vs descanso**: en un tramo de trabajo, el tiempo va en amarillo (acento) sobre el fondo
  oscuro base y la etiqueta en gris claro. En un descanso (corto o largo), el tiempo pasa a blanco,
  la etiqueta del tramo va en amarillo y el fondo cambia a un azulado muy oscuro. El cambio es
  instantáneo, sin transición. Ahí vive el dial variance = medium: un sistema de color que cambia
  con el tramo, sin que la estructura cambie. Descartado: distinguir los tramos solo por la etiqueta.
- **En pausa** (solo un tramo parado a medias: PD8): el tiempo pasa a gris (`text-muted`). La
  etiqueta muestra el nombre del tramo en gris y `· En pausa` en amarillo, también en los descansos.
  Mientras está en pausa, el amarillo de la etiqueta significa siempre «en pausa».

## 3. Screen inventory + nav / flow

Una única pantalla, sin navegación, más un diálogo modal de confirmación (PD7).

```mermaid
stateDiagram-v2
  [*] --> Parado: carga (Trabajo, preajuste 25/5/15)
  Parado --> EnMarcha: Empezar
  EnMarcha --> EnPausa: Pausar
  EnPausa --> EnMarcha: Empezar
  EnMarcha --> Parado: Reiniciar (inicio del tramo actual)
  EnPausa --> Parado: Reiniciar (inicio del tramo actual)
  EnMarcha --> EnMarcha: fin de tramo → pitido + siguiente tramo
  Parado --> Parado: elegir preajuste (directo)
  EnMarcha --> Dialogo: elegir otro preajuste
  EnPausa --> Dialogo: elegir otro preajuste
  Dialogo --> Parado: Finalizar tramo (inicio del tramo actual, nueva duración)
  Dialogo --> EnMarcha: Cancelar (si venía en marcha; el tiempo no se detiene mientras se pregunta)
  Dialogo --> EnPausa: Cancelar (si venía en pausa)
```

## 4. Per-screen layout

Columna única, centrada horizontalmente, en este orden de arriba abajo (también en móvil):

1. **Etiqueta del tramo** (`Trabajo`, `Descanso`, `Descanso largo`), más `· En pausa` cuando está en
   pausa.
2. **Tiempo** `mm:ss`: lo primero que ve el ojo, mucho más grande que todo lo demás.
3. **Contador**, pegado al tiempo: cuatro marcas (círculos; los del ciclo actual llenos en amarillo,
   el resto solo con contorno amarillo) seguidas de `6 pomodoros`.
4. **Botones** Empezar · Pausar · Reiniciar, en una fila.
5. **Preajustes** (PD6): una lista siempre visible, separada del bloque anterior por una línea fina.
   Una fila por preajuste, a lo ancho de la columna (ancho máximo acotado).

Mucho aire alrededor (density low). El bloque 1–4 queda centrado en la primera pantalla; los
preajustes van debajo y pueden requerir desplazarse en ventanas bajas. Descartados: el contador
debajo de los botones, el contador como cabecera y los botones pegados abajo en móvil.

## 5. Components

- **Botón** (tres instancias, siempre visibles; PD2), elementos `<button>` nativos:
  - **Empezar**:
    - **Parado** (inicial o tras Reiniciar): variante **primaria**, rellena de amarillo con texto
      oscuro.
    - **En pausa** (sirve para continuar): variante **contorno de acento**, sin relleno, con borde y
      texto amarillos. No va relleno para no competir con `En pausa`.
    - **En marcha**: desactivado y atenuado.
  - **Pausar** y **Reiniciar**: variante **secundaria**, con contorno gris y texto blanco.
  - **Estados**: normal, hover, foco visible, pulsado y desactivado (`disabled` real).
    - Hover: la primaria pasa a un amarillo un paso más claro; en las de contorno, el borde pasa a
      blanco (`text-strong`).
    - Pulsado: la primaria pasa a un amarillo un paso más oscuro; las de contorno se rellenan con
      `surface-raised` (`surface-raised-break` durante un descanso).
    - Desactivado: texto y borde en `disabled`, con el borde siempre visible para que se vea que el
      botón existe (PD2).
  - **Qué está activo**: Empezar se desactiva en marcha; Pausar, cuando está parado o en pausa;
    Reiniciar está siempre activo.
  - **Foco**: anillo de 2 px separado al menos 2 px del botón, de modo que se dibuja sobre el fondo y
    nunca sobre el relleno amarillo.
  - Descartados: rellenar el botón disponible en cada momento y todos los botones con contorno.
- **Marcas del ciclo**: 4 círculos con la posición en el ciclo hasta el descanso largo (PD3).
  - Son `aria-hidden`.
  - El texto visible es `6 pomodoros`. El texto accesible del contador es
    «Llevas 2 de 4 para el descanso largo · 6 pomodoros».
  - Las marcas se quedan llenas durante el descanso largo y se vacían cuando empieza el siguiente
    tramo de Trabajo.
  - En modo de colores forzados, las marcas llenas y vacías se distinguen por borde y relleno
    (`currentColor`), no solo por el color de fondo.
- **Fila de preajuste** (PD6; componente nuevo):
  - **Anatomía**: un círculo grande (token `component.preset.circle-size`) con la combinación
    `25/5/15` dentro; a su derecha, un título subrayado en amarillo y debajo la descripción
    `Trabajo 25 min · Descanso 5 min · Descanso largo 15 min`.
  - **Comportamiento**: tres botones conmutables (`<button aria-pressed>`) dentro de un grupo
    (`role="group"`) con el nombre accesible «Duración de los tramos», que no se muestra en pantalla.
    Se llega a cada uno con Tab y se elige con Enter o Espacio. No son radios: con radios, cada flecha
    cambiaría la selección y abriría el diálogo de confirmación.
  - **Estructura accesible**: el nombre del botón es el título («Clásico»). La descripción se enlaza
    con `aria-describedby`. El círculo con `25/5/15` es `aria-hidden`, para que no se lea «25 barra 5
    barra 15».
  - **Seleccionado**: círculo relleno de amarillo con texto oscuro y borde de la fila en amarillo.
  - **No seleccionado**: círculo con contorno gris, texto blanco y borde de la fila tenue.
  - **Estados**: hover (el borde de la fila pasa a `border`) y foco visible (anillo alrededor de la
    fila). Nunca está desactivado: el cambio siempre es posible (PD7).
  - **No hacer**: animar la selección, o que el círculo sea el único indicador de cuál está elegido
    (`aria-pressed` lo dice también a la tecnología de asistencia).
- **Diálogo de confirmación** (PD7): un `<dialog>` modal nativo.
  - **Texto**: título «¿Seguro que quieres finalizar el tramo?» y una línea con lo que pasará: «El
    tramo vuelve al inicio con la nueva duración y se queda parado.»
  - **Botones**: «Finalizar tramo» (primario, amarillo) y «Cancelar» (secundario).
  - **Fondo y teclado**: fondo `surface-raised` (`surface-raised-break` durante un descanso), telón
    oscuro (`component.dialog.backdrop`) y sin animación. Escape equivale a
    Cancelar. El foco inicial va a Cancelar, la opción segura, y al cerrar vuelve a la fila de
    preajuste pulsada.
  - **Resultado**: al cancelar, la selección sigue en el preajuste anterior y el foco vuelve al botón
    pulsado; al confirmar, el preajuste pulsado queda elegido y conserva el foco. El reloj sigue
    corriendo mientras el diálogo está abierto. Si el tramo termina con el diálogo abierto, el
    siguiente empieza como siempre, y «Finalizar tramo» reinicia el tramo que esté en curso en ese
    momento. Es intencionado y no es un fallo.

## 6. States

- **Inicial / parado** (al cargar, tras Reiniciar o tras cambiar de preajuste: PD8): la etiqueta del
  tramo sin sufijo y el tiempo completo del tramo con el preajuste activo. Empezar va relleno de
  amarillo y Pausar desactivado. Título de la pestaña: `Pomodoro`. Al cargar: `Trabajo`, `25:00`,
  marcas vacías, `0 pomodoros` y el preajuste 25/5/15 elegido.
- **En marcha**: Empezar desactivado y Pausar activo. Título: `mm:ss · <Tramo>` (PD4).
- **En pausa**: tiempo en gris, etiqueta `<Tramo>` en gris con `· En pausa` en amarillo y Empezar
  con contorno amarillo. Pausar desactivado. Título: `Pomodoro`.
- **Descanso / Descanso largo**: fondo azulado, tiempo en blanco y etiqueta en amarillo (§2). En
  pausa se aplica la regla de pausa.
- **Tras el descanso largo**: las marcas se vacían al empezar el siguiente Trabajo; el total sigue
  sumando.
- **Diálogo abierto**: ver §5.
- No hay estados de carga, error ni vacío: la app no carga datos.

## 7. Responsive / breakpoints

- Se diseña primero para escritorio. El tiempo escala con la ventana según su anchura **y** su
  altura, entre un mínimo y un máximo (tokens `component.timer.size-*`). No desborda a 320 px de
  ancho ni en un móvil horizontal de unos 320 px de alto.
- **Móvil (estrecho)**: la columna sigue centrada. Los tres botones forman una fila a todo el ancho,
  de igual anchura, con al menos 44 px de alto. Las filas de preajuste ocupan todo el ancho.
- **Escritorio**: los botones vuelven a su tamaño natural, centrados. La lista de preajustes tiene un
  ancho máximo acotado.
- Sin scroll horizontal ni zoom en ningún ancho desde 320 px.

## 8. Motion / interaction

- Motion: ninguna. Ni animaciones ni transiciones (PRD). Los cambios de estado son instantáneos.
- Teclado: todos los controles son nativos (Tab, Enter y Espacio; los preajustes se recorren con Tab, sin flechas). No hay
  atajos propios.
- **Foco al desactivarse**: cuando el botón pulsado se desactiva a sí mismo, el foco pasa a su
  pareja: Empezar → Pausar y Pausar → Empezar. Reiniciar conserva el foco.

## 9. Accessibility

- Objetivo **WCAG 2.1 AA**:
  - contraste AA para texto y controles, en los dos fondos (base y azulado);
  - foco visible en ambos fondos;
  - objetivos táctiles de 44 px o más;
  - `lang="es"`.
- El tramo y la pausa nunca se comunican solo con color: la etiqueta lo dice siempre en texto.
- **Lector de pantalla**: una región `aria-live="polite"`. El tiempo no se anuncia cada segundo.
  - Cambios de tramo: «Empieza Descanso», «Empieza Descanso largo», «Empieza Trabajo».
  - Cambios de estado: «En marcha», «En pausa», «Reiniciado, Trabajo 25:00» (con el tramo y la
    duración reales).
  - Cambio de preajuste: «Tiempos: Clásico, 25, 5 y 15 minutos».
  - Minutos restantes: cada minuto, cuando quedan 15 o menos, en cualquier tramo y solo en marcha:
    «Quedan 15 minutos» … «Queda 1 minuto». En el primer minuto de un tramo no se anuncia, porque
    se solaparía con «Empieza …».
  - El separador `·` de la etiqueta va oculto a la tecnología de asistencia.
- **Colores forzados** (Windows Alto contraste):
  - Botones y filas de preajuste conservan el borde.
  - El botón primario y el preajuste elegido se distinguen sin depender del relleno.
  - Las marcas usan `currentColor`.
- `prefers-reduced-motion` no aplica: no hay movimiento.

## 10. Microcopy

| Dónde | Texto |
| --- | --- |
| Etiquetas de tramo | Trabajo · Descanso · Descanso largo |
| Sufijo de pausa | En pausa |
| Botones | Empezar · Pausar · Reiniciar |
| Contador (visible) | `1 pomodoro` / `N pomodoros` (incluido `0 pomodoros`) |
| Contador (accesible) | Llevas N de 4 para el descanso largo · M pomodoros |
| Título de la pestaña | En marcha: `24:13 · Trabajo`; si no: `Pomodoro` |
| Preajustes: grupo (solo accesible) | Duración de los tramos |
| Preajustes: títulos (texto visible; el círculo muestra la combinación) | Clásico · Concentración larga · Tramos cortos |
| Preajustes: descripción | Trabajo N min · Descanso N min · Descanso largo N min |
| Diálogo | ¿Seguro que quieres finalizar el tramo? · El tramo vuelve al inicio con la nueva duración y se queda parado. · Finalizar tramo · Cancelar |
| Anuncios | Empieza <Tramo> · En marcha · En pausa · Reiniciado, <Tramo> mm:ss · Tiempos: <Título>, a, b y c minutos · Quedan N minutos / Queda 1 minuto |

Descartados: «Foco/…» y «Concentración/Pausa corta/Pausa larga».

## 11. Token reference

`docs/design-tokens.json` (3 niveles DTCG: `primitive` → `semantic` → `component`), creado en esta
definición a partir de las decisiones de arriba, más una escala básica de espaciado, radios y
tipografía. Los pares de contraste se declaran en ese archivo y los comprueba
`lemony design-tokens contrast`. No hay herramienta de diseño conectada: los tokens se mantienen
solo en código.

## Tightened after the critique

- **Foco al desactivarse un botón**: pasa a su pareja (§8). Sin esto, el foco se pierde con el
  teclado y el lector de pantalla.
- **Tokens de tipografía**: tamaño fluido del tiempo con mínimo y máximo, también según la altura;
  interletrados; tamaños de etiqueta, cuerpo y botón. `tabular-nums` pasa a ser obligatorio.
  Motivo: no dejar la firma visual de la app a criterio de quien implemente.
- **Hover y pulsado**: decididos y con tokens (§5). Motivo: estaban listados en el documento, pero
  no tenían definición.
- **Anillo de foco separado del botón** (§5). Motivo: el anillo amarillo era invisible sobre el
  relleno amarillo.
- **Marcas del ciclo**: texto accesible sin ambigüedad («Llevas N de 4…»). Se especifica cuándo se
  vacían, y van `aria-hidden`.
- **Anuncios**: sin aviso de minutos en el primer minuto del tramo; etiquetas en minúsculas en el
  DOM y en mayúsculas por CSS; separador `·` oculto; «Reiniciado» con el tramo y la duración.
- **Colores forzados** (§9). Motivo: los rellenos desaparecen en Alto contraste.
- **Limpieza de tokens**: `on-accent` reutiliza el tono más oscuro; la escala de tamaños se ordena;
  el desactivado conserva el borde visible.
- **Dónde se ve variance = medium**: en el sistema de color de los tramos (§2).
- **Diálogo** (decidido con el requester: propio de la app): foco inicial en Cancelar, Escape
  cancela, el foco vuelve al preajuste y el reloj no se detiene mientras se pregunta. Son detalles
  de accesibilidad y de comportamiento que decidí sin preguntar.
- **Títulos de los preajustes** («Clásico», «Concentración larga», «Tramos cortos»): propuestos en
  el dibujo que vio el requester, que eligió esa opción sin comentar los títulos.
- **Segunda pasada de la crítica**:
  - Los preajustes son botones `aria-pressed` en lugar de radios, para que las flechas no abran el
    diálogo.
  - El nombre accesible es el título y el círculo es `aria-hidden`; el nombre del grupo solo es
    accesible.
  - El diálogo y el relleno de pulsado usan la superficie azulada durante un descanso.
  - Se añaden tokens para el telón, el diálogo (relleno, radio, ancho máximo) y el texto del círculo.
  - Se declaran los pares de contraste de borde y foco sobre las superficies elevadas.
  - Si el tramo acaba con el diálogo abierto, el comportamiento es intencionado.

## Open questions

Ninguna.
