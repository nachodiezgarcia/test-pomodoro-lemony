// A question's options shown as a page in the browser (#806). An interview that asks a question
// whose options are much better seen than read writes one page beside it, at a fixed place, and
// names that place in the question; the panel opens it while the question is open and deletes it
// once the question closes. No agent reads the page after the choice: the decision goes on in
// words.

/** The folder of the page, from the repository's root: `.lemony/` is git-ignored by the install. */
export const OPTIONS_DIR = '.lemony/options';

/** The page an interview writes, always this name: a page left behind is overwritten by the next. */
export const PAGE_PATH = `${OPTIONS_DIR}/question.html`;

/** The panel's own page around it, written beside it and deleted with it. */
export const VIEW_PATH = `${OPTIONS_DIR}/view.html`;

/**
 * Whether a question dialog names the page: the interview writes its path into the question.
 * Looked for in the whole dialog (each question, its header, its options and their descriptions):
 * the path anywhere in it says the page was drawn for it.
 */
export const namesPage = (questions: readonly unknown[]): boolean =>
  JSON.stringify(questions).includes(PAGE_PATH);

const escapeAttribute = (text: string): string =>
  text
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

/**
 * What the panel's page does with the interview's before showing it, in the browser itself: the
 * browser parses the page into a tree that loads and runs nothing, the script takes out of that
 * tree what the policy and the frame do not hold, and moves the same tree into the frame. The tree
 * shown is the tree that was looked at: nothing is parsed a second time, so no spelling of the
 * page's text (an entity, a frame inside a frame) brings back what was taken out.
 *
 * Taken out: `link`, the one element that reaches the network outside the policy (`rel=preconnect`
 * opens a connection in WebKit, and a host's name can carry data); every element that holds
 * another document (`iframe`, `frame`, `frameset`, `object`, `embed`), whose text would be parsed
 * unseen; `script`, `meta` and `base`, which the frame already leaves without effect; and SVG's
 * animation elements (`set`, `animate`, `animateMotion`, `animateTransform`). With no script they
 * are the one thing that changes an attribute once the page is shown: one gave a link an address
 * after the cleaning, and Chromium sent a request for it on a click with a modifier key. Without
 * them the tree shown stays the tree that was looked at. CSS animation is untouched.
 *
 * A link of the page leads nowhere outside it: its address, its `ping` and its `target` go, since
 * WebKit opens a connection for a clicked link before the frame refuses the navigation. It keeps
 * a link's look by pointing at the frame's own document (`about:srcdoc#`, with the link's own
 * fragment when it had one, so a link to a place in the page still goes there): a bare `#`
 * resolves against the page around the frame, and Chromium then leaves the frame for an error
 * page.
 *
 * It listens from the head, on the way down: a script after the frame can miss the frame's load
 * (measured in Chromium with a page that put the script across a 2 MiB mark: 5 loads in 160
 * never shown).
 */
export const VIEW_SCRIPT = [
  "document.addEventListener('load', (event) => {",
  '  const frame = event.target;',
  "  if (frame.localName !== 'iframe') return;",
  "  const page = new DOMParser().parseFromString(frame.dataset.page, 'text/html');",
  "  for (const one of page.querySelectorAll('link,iframe,frame,frameset,object,embed,script,meta,base,set,animate,animateMotion,animateTransform')) one.remove();",
  "  for (const one of page.querySelectorAll('a,area')) {",
  "    const own = one.getAttribute('href') ?? one.getAttribute('xlink:href');",
  "    for (const name of ['href', 'xlink:href', 'ping', 'target']) one.removeAttribute(name);",
  "    if (own !== null) one.setAttribute('href', own.startsWith('#') ? `about:srcdoc${own}` : 'about:srcdoc#');",
  '  }',
  '  const shown = frame.contentDocument;',
  '  shown.replaceChild(shown.adoptNode(page.documentElement), shown.documentElement);',
  '}, true);',
].join('\n');

/**
 * The script's SHA-256, as the policy names it: the browser runs this script and no other. A
 * script changed without its hash runs nowhere, and the page shows empty.
 */
export const VIEW_SCRIPT_HASH =
  'sha256-JhoeVRkYion/4TUh8XZ/pzVASmJSodge9wk7zvGxrl0=';

/**
 * The page the panel opens: a policy that lets nothing load from anywhere and runs one script,
 * the panel's own; the interview's page, held as text; and a frame that runs no script, sends no
 * form, opens no window and inherits the policy, into which the script moves the page once it has
 * cleaned it (`VIEW_SCRIPT`). The frame is of the same origin as the page around it so that the
 * script can reach its document; it still runs no script of its own. A model writes the page, and
 * a session that read something hostile could put a script or a request out in it.
 *
 * Measured (#806) on a local server that counts requests and connections, over `file:`, in
 * WebKit and headless Chromium. 21 pages (an image, a stylesheet, a font, a form, a refresh, a
 * script, an event handler, links clicked or entered, `rel=preconnect` in nine places and
 * spellings, three of them inside nested frames): no request, no connection, the page still
 * shown after each click; with the cleaning left out of the script, WebKit opened a connection
 * for ten and Chromium lost the page on three. 11 more pages (links given an address by an
 * animation, forms, a download link, an image map), each clicked plain, with the middle button
 * and with three modifier keys: none of the 55 sent anything or lost the page, and a link to a
 * place in the page went there. Firefox was not run, nor a real Chrome or Safari, and a host name
 * looked up with no connection opened would not have been seen.
 */
export const viewPage = (page: string, title: string): string =>
  [
    '<!doctype html>',
    '<html>',
    '<head>',
    '<meta charset="utf-8">',
    `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src '${VIEW_SCRIPT_HASH}'; style-src 'unsafe-inline'; img-src data:; font-src data:">`,
    '<meta name="viewport" content="width=device-width, initial-scale=1">',
    `<title>${escapeAttribute(title)}</title>`,
    '<style>html,body{margin:0;height:100%}iframe{display:block;width:100%;height:100%;border:0}</style>',
    `<script>${VIEW_SCRIPT}</script>`,
    '</head>',
    '<body>',
    `<iframe sandbox="allow-same-origin" srcdoc="" data-page="${escapeAttribute(page)}"></iframe>`,
    '</body>',
    '</html>',
    '',
  ].join('\n');

/**
 * The browser macOS opens `https:` links with, by its bundle id, as `defaults read
 * com.apple.LaunchServices/com.apple.launchservices.secure LSHandlers` prints the list; null
 * when the list names none, which is Safari. Read from each entry's own keys: an entry holds a
 * nested dictionary whose keys carry the same names.
 */
export const httpsHandler = (listed: string): string | null => {
  let depth = 0;
  let own = '';
  for (const char of listed) {
    if (char === '{') {
      depth += 1;
      if (depth === 1) own = '';
      continue;
    }
    if (char === '}') {
      if (depth === 1 && /LSHandlerURLScheme\s*=\s*"?https"?;/.test(own)) {
        const id = /LSHandlerRoleAll\s*=\s*"?([^";\s]+)"?;/.exec(own)?.[1];
        if (id !== undefined && id !== '-') return id;
      }
      depth = Math.max(0, depth - 1);
      continue;
    }
    if (depth === 1) own += char;
  }
  return null;
};

/** The browser macOS always has: the one opened when none is set, or the one set is gone. */
export const SAFARI = 'com.apple.Safari';

/**
 * The command that opens a local page in the person's browser, on the system `uname -s` names;
 * null on one the panel does not open on. macOS opens a file with the app set for its type, which
 * can be an editor, so the browser set for web links is named. Only macOS is opened on (#806):
 * Linux and Windows are left out until they can be run (an opener that does not return holds the
 * person's answer; Windows' paths, delete and opener are each their own).
 */
export const browserOpener = (
  sysname: string,
  browser: string | null,
  path: string,
): string[] | null =>
  sysname === 'Darwin' ? ['open', '-b', browser ?? SAFARI, path] : null;

/** The command that shows a file in the system's file manager: the person sees the page's source from there. */
export const fileShower = (path: string): string[] => ['open', '-R', path];
