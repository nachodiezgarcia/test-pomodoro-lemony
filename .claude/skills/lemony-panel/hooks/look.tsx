// The air around the pane and the character of whoever holds the move.
import type { ElementTable } from 'claude-code';
import {
  FIGURE_COLUMNS,
  FIGURE_ROWS,
  figureCells,
  figureColor,
  figureSvg,
} from './figures';
import type { Who } from './figures';
import { drawable, drawableMarkdown } from './project';

// The air around the pane's content: two columns at each side, a row above and below.
export const PANE_PADDING_X = 2;
export const PANE_PADDING_Y = 1;
// Under this many columns a terminal pane leaves the character out: beside it
// the words would have under twenty columns, and the words say who it is.
export const CHARACTER_MIN_COLUMNS = 50;

/**
 * A tree the pane or the band hands the engine, with every text in it `drawable`: its words,
 * its labels, an `Input`'s value. One character the engine refuses, in any of them, and it
 * draws nothing at all. What the pane says comes from GitHub, from the project's files and
 * from the session's last answer: it is cleaned here, where all of it leaves, and not source
 * by source. A `source` (an `Svg`'s markup) is left as written: its line breaks are its own.
 */
export const drawableTree = <Node,>(node: Node): Node => {
  if (typeof node === 'string') return drawable(node) as Node;
  if (Array.isArray(node)) return node.map(drawableTree) as Node;
  if (
    node === null ||
    typeof node !== 'object' ||
    Object.getPrototypeOf(node) !== Object.prototype
  )
    return node;
  const copy = { ...(node as Record<string, unknown>) };
  // A `Markdown`'s text keeps its line breaks and tabs, the two control characters it takes:
  // they are its paragraphs and its list lines. Cleaned as a `Text`'s string, it would run
  // into one paragraph.
  const props = copy.props as Record<string, unknown> | undefined;
  if (copy.type === 'Markdown' && typeof props?.text === 'string')
    return {
      ...copy,
      props: { ...props, text: drawableMarkdown(props.text) },
    } as Node;
  for (const key of Object.keys(copy))
    if (key !== 'source') copy[key] = drawableTree(copy[key]);
  return copy as Node;
};

// The surface is asked by name: a table can carry an element its surface draws nothing for.
// A terminal pane too narrow for the character gets a dot of the role's colour in its place.
export const avatar = (
  ui: ElementTable,
  surface: string,
  who: Who,
  bodyColumns: number,
): JSX.Element => {
  const { Text } = ui;
  if (
    surface === 'terminal' &&
    'Raster' in ui &&
    bodyColumns >= CHARACTER_MIN_COLUMNS
  ) {
    return (
      <ui.Raster
        key={`who-${who}`}
        columns={FIGURE_COLUMNS}
        rows={FIGURE_ROWS / 2}
        cells={figureCells(who)}
      />
    );
  }
  if (surface !== 'terminal' && 'Svg' in ui) {
    return (
      <ui.Svg
        source={figureSvg(who)}
        alt={who}
        width={FIGURE_COLUMNS * 5}
        height={FIGURE_ROWS * 5}
      />
    );
  }
  return <Text color={figureColor(who)}>●</Text>;
};
