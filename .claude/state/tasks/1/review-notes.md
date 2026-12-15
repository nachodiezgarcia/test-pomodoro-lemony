## Notes that do not block

a. Los tests usan toBe/toEqual en lugar de toStrictEqual
b. Los tests de CSS comprueban el texto de la hoja de estilos, no cómo se pinta
c. main.ts y screen.ts no tienen tests automáticos (cableado del DOM, comprobado a mano)
d. Mutantes que sobreviven: el margen exacto de 1 s del pitido y el recorte a 0 del formato
e. No hay un script test:mutation para que las revisiones prueben mutantes de forma automática
f. eslint 10.17.0 es una versión muy reciente y el repo no fija una antigüedad mínima de versiones
g. La imagen del README añade unos 1,9 MB al repositorio
h. La columna entera se centra, preajustes incluidos; en ventanas bajas los preajustes requieren scroll

## Findings outside this change

i. No hay un token para el grosor de los bordes; se reutiliza el ancho del anillo de foco
j. La comprobación de valores fijos de lemony solo detecta px, no rem, em ni breakpoints
