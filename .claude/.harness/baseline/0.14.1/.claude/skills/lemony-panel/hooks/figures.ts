// The characters of the pane: one per role and one for the human, each a lemon drawn by
// hand, nineteen pixels by twelve, with a grey rim added around it (twenty-one by fourteen:
// twenty-one terminal columns by seven rows, two pixels a cell, or a vector drawing elsewhere).
//
// Every head stands in the same columns and every face in the same place, eyes and mouth:
// side by side, a face one column off read as a different figure. The first column is the
// hard hats' brim, which reaches past the head on both sides.
//
// They follow pictures the maintainer made, redrawn for this size: a picture reduced this
// far loses its eyes, its mouth and its ticks. What read best when he looked at them in his
// terminal is the rule for all: one accessory that changes the outline, a plain face (two
// eyes, a small mouth), one tool of one shape, and the hand below the face.
const DEFAULT_COLOR = 0x01000000;
const UPPER_HALF = 0x2580;
const LOWER_HALF = 0x2584;
const SPACE = 0x20;

export const FIGURE_COLUMNS = 21;
export const FIGURE_ROWS = 14;

// The rim around every figure: it tells a dark part (the tailcoat) from a dark panel and a
// light part (the helmet, the bubble) from a light one. A grey that shows on both.
const RIM = 0x7d8597;

// One letter a colour; `.` is nothing.
const COLOURS: Readonly<Record<string, number>> = {
  Y: 0xf7d33c, // the lemon
  K: 0x141414, // ink: eyes, mouth, the dots of a bubble
  G: 0x3cc850, // the leaf, a tick, a dab of paint
  W: 0xf5f5f5, // paper, shirt, baton, helmet, bubble
  R: 0xd7322d, // the bow tie, the beret
  B: 0x111111, // the tailcoat
  N: 0x8b5e34, // wood: clipboard, handles
  S: 0x969ba5, // steel, a written line, a helmet's brim
  H: 0x96622c, // the hat
  h: 0x5c3a1a, // its band
  D: 0x5f73a0, // the glass's ring
  L: 0x7db4f5, // the glass
  O: 0xf5961e, // the hard hat, a pencil
  o: 0xc86914, // its brim and ribs
  P: 0x2f6fde, // the set square, a dab of paint
  C: 0xe8cda0, // the palette
  E: 0x18a060, // the eyeshade's band
  e: 0x96d660, // its see-through peak, green over the lemon's yellow
  V: 0xc6ccd6, // the ribs of a white helmet
  M: 0xa6d23a, // the lime: a teammate
  F: 0x2e8b3a, // the lime's leaf, darker than the lemon's so it shows on the green
};

type Figure = {
  /** The colour the role's name is written in beside its figure. */
  color: number;
  /** Twelve rows of nineteen letters. */
  rows: readonly string[];
};

const FIGURES = {
  // The Orchestrator, drawn as the conductor of an orchestra: a tailcoat, a bow tie and a
  // raised baton. The hand leaves the sleeve below the face: at eye level it read as an ear.
  orchestrator: {
    color: 0x5e5ce6,
    rows: [
      '.....GG............',
      '....GG.............',
      '...YYYYYYY.........',
      '..YYYYYYYYY........',
      '.YYYYYYYYYYY.......',
      '.YYYKYYYKYYY.....W.',
      '.YYYKYYYKYYY....W..',
      '.YYYYYYYYYYY...W...',
      '..YYYYKKYYY...W....',
      '..BBBWRWBBBBYN.....',
      '...BBBWBBB.........',
      '...BB...BB.........',
    ],
  },
  // A green eyeshade, the see-through visor of an old newsroom or counting house, with a
  // pencil tucked in it, and the clipboard with its ticks in green.
  planner: {
    color: 0x18a060,
    rows: [
      '.....GG....K.......',
      '....GG.....O.......',
      '...YYYYYYY.O..NN...',
      '.EEEEEEEEEEO.NNNNNN',
      '.eeeeeeeeeee.NWWWWN',
      '.YYYKYYYKYYY.NGWSSN',
      '.YYYKYYYKYYY.NWWWWN',
      '.YYYYYYYYYYYYNGWSSN',
      '..YYYYKKYYY..NWWWWN',
      '...YYYYYYY...NNNNNN',
      '...YY...YY.........',
      '...................',
    ],
  },
  // A beret, and a palette with three colours on it.
  designer: {
    color: 0xd7322d,
    rows: [
      '.......R...........',
      '....RRRRRR.........',
      '..RRRRRRRRR........',
      '..YYYYYYYYY........',
      '.YYYYYYYYYYY..CCC..',
      '.YYYKYYYKYYY.CPCRC.',
      '.YYYKYYYKYYY.CCCCC.',
      '.YYYYYYYYYYYYCGCCC.',
      '..YYYYKKYYY...CCC..',
      '...YYYYYYY.........',
      '...YY...YY.........',
      '...................',
    ],
  },
  // A hard hat: a dome with its ribs and its ridge over a brim wider than the head (a dome
  // that ends at the head's own width read as a cap). And a hammer, held close: an arm longer
  // than the others' read as a different figure.
  implementer: {
    color: 0xf5961e,
    rows: [
      '.....ooo...........',
      '...OOoOoOO.........',
      '..OOOoOoOOO........',
      'ooooooooooooo......',
      '.YYYYYYYYYYY.SSSS..',
      '.YYYKYYYKYYY.SSSS..',
      '.YYYKYYYKYYY..N....',
      '.YYYYYYYYYYYYYN....',
      '..YYYYKKYYY...N....',
      '...YYYYYYY.........',
      '...YY...YY.........',
      '...................',
    ],
  },
  // A hat with a band and a wide brim, a wink, and a magnifying glass. The open eye is the
  // one beside the glass: it is the eye that looks through it. The eyes start a row below
  // the brim, as on every other figure: right under it they read as stuck to the hat.
  // The hand holds the glass by its handle, raised beside the hat: a hand that met the ring
  // read as holding the glass itself.
  reviewer: {
    color: 0xac8e68,
    rows: [
      '....HHHHH..........',
      '...HHHHHHH.....DDD.',
      '...hhhhhhh....DLLLD',
      '.HHHHHHHHHHHH.DLLLD',
      '.YYYYYYYYYYY..DLLLD',
      '.YYYYYYYKYYY...DDD.',
      '.YYYKKYYKYYY...N...',
      '.YYYYYYYYYYYYYN....',
      '..YYYYKKYYY........',
      '...YYYYYYY.........',
      '...YY...YY.........',
      '...................',
    ],
  },
  // A white site helmet, the builder's shape in another colour, and a set square: a hollow
  // blue triangle. Plans were tried three ways and read as a square, a figure "2" and a document.
  architect: {
    color: 0x2f6fde,
    rows: [
      '.....VVV...........',
      '...WWVWVWW.........',
      '..WWWVWVWWW........',
      'SSSSSSSSSSSSS......',
      '.YYYYYYYYYYY.P.....',
      '.YYYKYYYKYYY.PP....',
      '.YYYKYYYKYYY.P.P...',
      '.YYYYYYYYYYYYP..P..',
      '..YYYYKKYYY..PPPPP.',
      '...YYYYYYY.........',
      '...YY...YY.........',
      '...................',
    ],
  },
  // Lab goggles pushed up on the forehead, their strap past the head on both sides, and an
  // Erlenmeyer flask with a lip: the one who runs the grill's experiments. The goggles sit
  // above the eyes, so the face stays the plain face of the rest.
  spike: {
    color: 0xaf52de,
    rows: [
      '.....GG............',
      '....GG.............',
      '..DDDDYDDDD........',
      '.SDLLDSDLLDS..WWWW.',
      '.YDDDDYDDDDY...WW..',
      '.YYYKYYYKYYY..WGGW.',
      '.YYYKYYYKYYY.WGGGGW',
      '.YYYYYYYYYYYYWGGGGW',
      '..YYYYKKYYY..WWWWWW',
      '...YYYYYYY.........',
      '...YY...YY.........',
      '...................',
    ],
  },
  // The human: a lemon like the rest, with no hat and no tool, and a speech bubble: the task
  // waits for your word. A lemon has no gender and no skin tone to choose. A raised hand was
  // tried three ways and read as a spout, a pole and a fork.
  you: {
    color: 0xff9f0a,
    rows: [
      '.....GG......WWWWW.',
      '....GG......WWWWWWW',
      '...YYYYYYY..WKWKWKW',
      '..YYYYYYYYY.WWWWWWW',
      '.YYYYYYYYYYY.WWWWW.',
      '.YYYKYYYKYYY.W.....',
      '.YYYKYYYKYYY.......',
      '.YYYYYYYYYYY.......',
      '..YYYYKKYYY........',
      '...YYYYYYY.........',
      '...YY...YY.........',
      '...................',
    ],
  },
  // A teammate: the human's own figure as a lime, not a lemon. Another person, who acts, and
  // whose word the task waits for; the colour keeps it from reading as "your move".
  teammate: {
    color: 0x8cc63f,
    rows: [
      '.....FF......WWWWW.',
      '....FF......WWWWWWW',
      '...MMMMMMM..WKWKWKW',
      '..MMMMMMMMM.WWWWWWW',
      '.MMMMMMMMMMM.WWWWW.',
      '.MMMKMMMKMMM.W.....',
      '.MMMKMMMKMMM.......',
      '.MMMMMMMMMMM.......',
      '..MMMMKKMMM........',
      '...MMMMMMM.........',
      '...MM...MM.........',
      '...................',
    ],
  },
} satisfies Record<string, Figure>;

export type Who = keyof typeof FIGURES;

const hex = (color: number): string =>
  `#${color.toString(16).padStart(6, '0')}`;

/** A figure's twelve rows of nineteen letters, for a variant drawn from them. */
export const figureRows = (who: Who): readonly string[] => FIGURES[who].rows;

/** The figure's pixels, a colour or null where clear, its rim included. */
const pixelsOf = (
  who: Who,
  rows: readonly string[] = FIGURES[who].rows,
): (number | null)[][] => {
  const clear = (): (number | null)[] =>
    Array.from({ length: FIGURE_COLUMNS }, () => null);
  const drawn: (number | null)[][] = [
    clear(),
    ...rows.map((row) => [
      null,
      ...[...row].map((mark) => COLOURS[mark] ?? null),
      null,
    ]),
    clear(),
  ];
  const isPainted = (row: number, column: number): boolean =>
    (drawn[row]?.[column] ?? null) !== null;

  return drawn.map((line, row) =>
    line.map((color, column) => {
      if (color !== null) return color;
      const touches =
        isPainted(row, column + 1) ||
        isPainted(row, column - 1) ||
        isPainted(row + 1, column) ||
        isPainted(row - 1, column);
      return touches ? RIM : null;
    }),
  );
};

/** The figure as a Raster's cells: each cell holds two pixels, one above the other. */
export const figureCells = (who: Who, rows?: readonly string[]): string => {
  const pixels = pixelsOf(who, rows);
  const cellRows = FIGURE_ROWS / 2;
  const words = new Uint32Array(FIGURE_COLUMNS * cellRows * 3);
  for (let cellRow = 0; cellRow < cellRows; cellRow += 1) {
    for (let column = 0; column < FIGURE_COLUMNS; column += 1) {
      const top = pixels[cellRow * 2]?.[column] ?? null;
      const bottom = pixels[cellRow * 2 + 1]?.[column] ?? null;
      const at = (cellRow * FIGURE_COLUMNS + column) * 3;
      if (top === null && bottom === null) {
        words.set([SPACE, DEFAULT_COLOR, DEFAULT_COLOR], at);
      } else if (bottom === null) {
        words.set([UPPER_HALF, top ?? DEFAULT_COLOR, DEFAULT_COLOR], at);
      } else if (top === null) {
        words.set([LOWER_HALF, bottom, DEFAULT_COLOR], at);
      } else {
        words.set([UPPER_HALF, top, bottom], at);
      }
    }
  }
  // The mod environment has Uint8Array's toBase64; this TypeScript lib does not list it yet.
  const bytes = new Uint8Array(words.buffer) as Uint8Array & {
    toBase64: () => string;
  };
  return bytes.toBase64();
};

/** The same figure as an SVG, five units a pixel, for the surfaces that draw vectors. */
export const figureSvg = (who: Who, rows?: readonly string[]): string => {
  const rects: string[] = [];
  pixelsOf(who, rows).forEach((line, row) => {
    line.forEach((color, column) => {
      if (color === null) return;
      rects.push(
        `<rect x="${column}" y="${row}" width="1" height="1" fill="${hex(color)}"/>`,
      );
    });
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${FIGURE_COLUMNS} ${FIGURE_ROWS}" width="${FIGURE_COLUMNS * 5}" height="${FIGURE_ROWS * 5}" shape-rendering="crispEdges">${rects.join('')}</svg>`;
};

/** The colour the role's name is written in, as text takes it. */
export const figureColor = (who: Who): string => hex(FIGURES[who].color);
