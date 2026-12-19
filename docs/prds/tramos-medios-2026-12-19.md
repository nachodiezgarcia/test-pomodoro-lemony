---
Status: completed
Topic: Nuevo preajuste «Tramos medios» (20/4/12)
Date: 2026-12-19
---

# PRD: Preajuste «Tramos medios»

**Date**: 2026-12-19
**Mode**: co-creation
**Status**: completed

## Problem Statement

Petición: «agrega un nuevo tramo que contenga un intervalo de tramos medios». La app tiene
tres preajustes de duración (`src/core/presets.ts`): Clásico 25/5/15 (por defecto),
Concentración larga 50/10/30 y Tramos cortos 15/3/10. Se quiere uno más, de duración media.

## User Stories

1. Como usuario, quiero un preajuste de 20 minutos de trabajo, 4 de descanso y 12 de descanso largo, para sesiones algo más largas que «Tramos cortos» sin llegar a las del Clásico.

## Product / UX Decisions

- **PD1 — Duraciones**: 20 min de trabajo, 4 de descanso y 12 de descanso largo — elegido por el requester entre 35/7/20, 40/8/20 y 20/4/12.
- **PD2 — Nombre y posición**: se llama «Tramos medios» y va el último de la lista, tras «Tramos cortos» — elegido por el requester; descartados: ordenar la lista por duración, y el nombre «Concentración media».
- **PD3 — Comportamiento y aspecto**: igual que los demás preajustes (fila con círculo `20/4/12`, título subrayado y descripción «Trabajo 20 min · Descanso 4 min · Descanso largo 12 min», hover, elegido, diálogo si hay un tramo a medias); «Clásico» sigue siendo el de por defecto.

## Technical Decisions

None.

## Testing Decisions

- **Preajustes**: los tests de `presets` y de la vista de preajustes cubren el nuevo (duraciones, orden, texto).

## Out of Scope

- Cambiar los preajustes existentes o el de por defecto.
- Duraciones personalizadas por el usuario.

## Discarded Alternatives

- **35/7/20 y 40/8/20**: descartados por PD1.
- **Ordenar por duración**: descartado por PD2.

## Assumptions

None.

## Risks

- Una cuarta fila alarga la lista: en ventanas bajas y en móvil hay que desplazarse un poco más.

## Open Points

None.

## Next Steps

- [ ] Hand off to the Planner (`write-plan`) to turn this PRD into the task's plan.
