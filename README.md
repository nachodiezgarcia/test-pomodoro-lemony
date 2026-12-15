# Pomodoro

![Temporizador Pomodoro con fondo ilustrado en magenta y violeta, con cristales dorados y cian](docs/images/tema-ilustrado.png)

<sub>Así se verá con el tema ilustrado, que está en preparación. La versión actual usa un fondo oscuro liso con acento amarillo. La ilustración de fondo está generada con IA.</sub>

Temporizador Pomodoro de una sola página, hecho con Vite y TypeScript, sin framework.

- **Ciclo:** 25 minutos de trabajo y 5 de descanso. Cada 4 pomodoros, un descanso largo de 15. Al acabar un tramo suenan tres pitidos y empieza solo el siguiente.
- **Duraciones:** Clásico (25/5/15), Concentración larga (50/10/30) y Tramos cortos (15/3/10).
- **Controles:** Empezar, Pausar y Reiniciar. Se maneja con teclado y lector de pantalla, y se puede usar en el móvil.
- **Sin guardado:** al recargar la página, todo empieza de cero.

## Uso

```bash
npm install
npm run dev        # servidor de desarrollo
npm run build      # compilación de producción en dist/
npm test           # tests (Vitest)
npm run lint       # ESLint
npm run typecheck  # comprobación de tipos
```
