#!/usr/bin/env node
// The hardcode guard: no raw colour, length, shadow, duration, easing or opacity in the component's CSS or code outside
// the --pn-* token declarations. A design value lives in one place, the token, and a theme overrides it there.
//
// Usage: node scripts/check-hardcodes.mjs [root]      (root defaults to the repository; it reads the files directly in
//        <root>/registry, not its subfolders)
// Exit 0: nothing found. Exit 1: one line per finding, «file:line  class  value  (where)». Exit 2: nothing to read.
//
// What counts, in CSS (comments stripped; at-rule preludes such as @media conditions are not declarations and are
// not read, since a custom property cannot stand there):
//   - colour:   a hex colour, a colour function (rgb, hsl, hwb, lab, lch, oklab, oklch, color, color-mix) or a named
//               colour. A system colour (Canvas, Highlight, …) counts too: which one a state paints is a design
//               value. Kept: currentColor, transparent, the CSS-wide keywords, and system colours inside
//               @media (forced-colors: active), where the system's palette is the point.
//   - length:   a number with a length unit (px, rem, em, %, vw, ch, cap, …). Kept: zero, 100%, and 1 of a font-metric
//               unit (1cap, 1lh, 1ex, 1ch, 1ic), which is the font's own measure, not a chosen value.
//   - shadow:   any box-shadow or text-shadow other than none or a lone var(), and any drop-shadow().
//   - duration: a number with ms or s.
//   - easing:   a cubic-bezier(), steps() or linear() function. Easing keywords (ease, linear) are kept.
//   - opacity:  an opacity other than 0 or 1. How faded a state looks is a design value.
//   A declaration of a --pn-* property is the token block: its values are where raw values belong. Other unitless
//   numbers (line-height, font-weight, z-index, flex), angles and SVG drawing attributes are kept.
// In code (.ts, .tsx; comments skipped), what is read:
//   - inside string and template literals: hex colours, colour functions, easing functions, lengths and durations,
//     with the same exceptions as in CSS;
//   - a system colour string immediately after a listed colour key and colon (outlineColor: "Highlight");
//   - a non-zero number given to duration or delay;
//   - a non-zero number as the last argument of a setTimeout/setInterval call, when nothing before it holds parentheses:
//     setTimeout(close, 180) and setTimeout(x => y, 180) are read;
//   - an opacity number other than 0 or 1;
//   - a non-zero number after one of the length keys listed in scanCode (width, padding, …) and a colon, unless arithmetic follows.
//   A template's ${…} is a measurement, not a hardcode.
// In code, what is NOT read, so it passes:
//   - a named colour inside a string ("red"), or a system colour assigned with el.style.outlineColor = "Highlight";
//   - a timer delay after a callback that holds parentheses: setTimeout(() => close(), 180);
//   - a timer delay followed by more arguments: setTimeout(tick, 180, arg);
//   - a duration given to Element.animate by position: el.animate(frames, 180).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const TOKEN_PREFIX = '--pn-';
const KEYWORDS = new Set(['currentcolor', 'transparent', 'inherit', 'initial', 'unset', 'revert', 'revert-layer']);
const NAMED_COLOURS = new Set(('aliceblue antiquewhite aqua aquamarine azure beige bisque black blanchedalmond blue blueviolet brown '
  + 'burlywood cadetblue chartreuse chocolate coral cornflowerblue cornsilk crimson cyan darkblue darkcyan darkgoldenrod darkgray '
  + 'darkgreen darkgrey darkkhaki darkmagenta darkolivegreen darkorange darkorchid darkred darksalmon darkseagreen darkslateblue '
  + 'darkslategray darkslategrey darkturquoise darkviolet deeppink deepskyblue dimgray dimgrey dodgerblue firebrick floralwhite '
  + 'forestgreen fuchsia gainsboro ghostwhite gold goldenrod gray green greenyellow grey honeydew hotpink indianred indigo ivory '
  + 'khaki lavender lavenderblush lawngreen lemonchiffon lightblue lightcoral lightcyan lightgoldenrodyellow lightgray lightgreen '
  + 'lightgrey lightpink lightsalmon lightseagreen lightskyblue lightslategray lightslategrey lightsteelblue lightyellow lime '
  + 'limegreen linen magenta maroon mediumaquamarine mediumblue mediumorchid mediumpurple mediumseagreen mediumslateblue '
  + 'mediumspringgreen mediumturquoise mediumvioletred midnightblue mintcream mistyrose moccasin navajowhite navy oldlace olive '
  + 'olivedrab orange orangered orchid palegoldenrod palegreen paleturquoise palevioletred papayawhip peachpuff peru pink plum '
  + 'powderblue purple rebeccapurple red rosybrown royalblue saddlebrown salmon sandybrown seagreen seashell sienna silver skyblue '
  + 'slateblue slategray slategrey snow springgreen steelblue tan teal thistle tomato turquoise violet wheat white whitesmoke '
  + 'yellow yellowgreen').split(' '));
const HEX = /#[0-9a-f]{3,8}\b/gi;
const COLOUR_FN = /\b(rgba?|hsla?|hwb|lab|lch|oklab|oklch|color|color-mix)\(/gi;
const LENGTH = /(?<![\w#.-])([+-]?(?:\d+\.?\d*|\.\d+))(px|rem|em|%|vw|vh|vmin|vmax|vi|vb|svh|lvh|dvh|svw|lvw|dvw|ch|ex|cap|ic|lh|rlh|cqw|cqh|cqi|cqb|cqmin|cqmax|pt|pc|in|cm|mm|q)(?![\w-])/gi;
const SYSTEM_COLOURS = new Set(('accentcolor accentcolortext activetext buttonborder buttonface buttontext canvas canvastext '
  + 'field fieldtext graytext highlight highlighttext linktext mark marktext selecteditem selecteditemtext visitedtext').split(' '));
const COLOUR_PROPS = 'color|background|backgroundColor|border\\w*Color|outlineColor|fill|stroke|accentColor|caretColor|textDecorationColor|columnRuleColor';
const EASING_FN = /\b(cubic-bezier|steps|linear)\(/gi;
const FONT_METRIC = /^(cap|lh|ex|ch|ic)$/i;
const DURATION = /(?<![\w#.-])((?:\d+\.?\d*|\.\d+))(ms|s)(?![\w-])/gi;

const lineAt = (text, i) => text.slice(0, i).split('\n').length;
const isZero = (n) => Number(n) === 0;

/** Raw colours, lengths and durations in one value; `at` maps an index in the value to a line. */
function valueFindings(value, at, { namedColours, systemColours = false }) {
  const out = [];
  const plain = value.replace(/(var\(\s*)(--[\w-]+)/g, (m, open, name) => open + ' '.repeat(name.length)); // a var name is not a value; its parentheses stay
  for (const m of plain.matchAll(HEX)) out.push({ line: at(m.index), cls: 'colour', value: m[0] });
  // a colour function is one finding: its arguments (a mix ratio, channel values) are not read again as lengths
  let rest = plain;
  for (const m of plain.matchAll(COLOUR_FN)) {
    if (rest[m.index] === ' ') continue; // inside an outer colour function already counted
    out.push({ line: at(m.index), cls: 'colour', value: `${m[1]}(…)` });
    let depth = 0; let j = m.index + m[0].length - 1;
    for (; j < plain.length; j++) { if (plain[j] === '(') depth++; else if (plain[j] === ')' && --depth === 0) break; }
    rest = rest.slice(0, m.index) + ' '.repeat(j + 1 - m.index) + rest.slice(j + 1);
  }
  for (const m of rest.matchAll(EASING_FN)) {
    out.push({ line: at(m.index), cls: 'easing', value: `${m[1]}(…)` });
    let depth = 0; let j = m.index + m[0].length - 1;
    for (; j < rest.length; j++) { if (rest[j] === '(') depth++; else if (rest[j] === ')' && --depth === 0) break; }
    rest = rest.slice(0, m.index) + ' '.repeat(j + 1 - m.index) + rest.slice(j + 1);
  }
  if (namedColours) for (const m of rest.matchAll(/[a-z]+/gi)) {
    const w = m[0].toLowerCase();
    const before = rest[m.index - 1] ?? ' ';
    if ((NAMED_COLOURS.has(w) || (systemColours && SYSTEM_COLOURS.has(w))) && !/[\w-]/.test(before) && !/[\w-]/.test(rest[m.index + m[0].length] ?? ' ')) out.push({ line: at(m.index), cls: 'colour', value: m[0] });
  }
  for (const m of rest.matchAll(LENGTH)) {
    if (isZero(m[1]) || (m[2] === '%' && Number(m[1]) === 100) || (Number(m[1]) === 1 && FONT_METRIC.test(m[2]))) continue;
    out.push({ line: at(m.index), cls: 'length', value: m[0] });
  }
  for (const m of rest.matchAll(DURATION)) out.push({ line: at(m.index), cls: 'duration', value: m[0] });
  return out;
}

/** CSS: every declaration outside the --pn-* token declarations. */
export function scanCss(text, file) {
  const src = text.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' '));
  const found = [];
  let buf = ''; let start = 0; let quote = null; let paren = 0;
  const blocks = []; // the preludes of the open blocks, outermost first
  const flush = () => {
    const decl = buf; const from = start; buf = '';
    const c = decl.indexOf(':');
    if (c < 0) return;
    const prop = decl.slice(0, c).trim().toLowerCase();
    if (!/^(--)?[a-z][\w-]*$/.test(prop)) return; // a selector fragment, not a declaration
    if (prop.startsWith(TOKEN_PREFIX)) return; // the token block
    const value = decl.slice(c + 1);
    const vfrom = from + c + 1;
    const at = (i) => lineAt(src, vfrom + i);
    const v = value.trim().toLowerCase();
    if (/^(box|text)-shadow$/.test(prop) && !/^(none|initial|inherit|unset|revert)$/.test(v) && !/^var\(--[\w-]+\)$/.test(v)) {
      found.push({ file, line: at(value.search(/\S/)), cls: 'shadow', value: value.trim(), where: prop });
      return;
    }
    if (/^(fill-|stroke-)?opacity$/.test(prop)) {
      const n = v.match(/^([+-]?(?:\d+\.?\d*|\.\d+))(%?)$/);
      if (n && !(Number(n[1]) === 0 || (n[2] ? Number(n[1]) === 100 : Number(n[1]) === 1))) found.push({ file, line: at(value.search(/\S/)), cls: 'opacity', value: value.trim(), where: prop });
      if (n) return;
    }
    if (/drop-shadow\(/.test(v)) found.push({ file, line: at(value.indexOf('drop-shadow(')), cls: 'shadow', value: 'drop-shadow(…)', where: prop });
    const forced = blocks.some((p) => /^@media\b[^{]*forced-colors\s*:\s*active/i.test(p));
    for (const f of valueFindings(value, at, { namedColours: true, systemColours: !forced })) found.push({ file, ...f, where: prop });
  };
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (quote) { buf += ch; if (ch === quote && src[i - 1] !== '\\') quote = null; continue; }
    if (ch === '"' || ch === "'") { quote = ch; buf += ch; continue; }
    if (ch === '(') paren++;
    if (ch === ')') paren = Math.max(0, paren - 1);
    if (paren === 0 && ch === '{') { blocks.push(buf.trim()); buf = ''; start = i + 1; continue; } // a selector or an at-rule prelude
    if (paren === 0 && (ch === ';' || ch === '}')) { flush(); if (ch === '}') blocks.pop(); start = i + 1; continue; }
    if (!buf.trim()) { buf = ''; start = i; }
    buf += ch;
  }
  return found;
}

/** Code: string and template literals, and numbers given to duration, delay, timers and style lengths. */
export function scanCode(text, file) {
  const found = [];
  const code = []; // [index, text] of code stretches, comments and literals blanked
  let i = 0; let cur = '';
  const pushCode = () => { code.push(cur); cur = ''; };
  const literal = (from, body) => {
    for (const f of valueFindings(body, (k) => lineAt(text, from + k), { namedColours: false })) found.push({ file, ...f, where: 'a string' });
    const key = text.slice(Math.max(0, from - 40), from - 1).match(new RegExp(String.raw`\b(${COLOUR_PROPS})\s*:\s*$`));
    if (key && SYSTEM_COLOURS.has(body.trim().toLowerCase())) found.push({ file, line: lineAt(text, from), cls: 'colour', value: body.trim(), where: `style ${key[1]}` });
  };
  const readTemplate = () => { // at the opening backtick; returns after the closing one
    i++;
    let from = i; let body = '';
    while (i < text.length) {
      const ch = text[i];
      if (ch === '\\') { body += text.slice(i, i + 2); i += 2; continue; }
      if (ch === '`') { literal(from, body); cur += ' '.repeat(body.length + 2); i++; return; }
      if (ch === '$' && text[i + 1] === '{') {
        literal(from, body); cur += ' '.repeat(body.length); body = '';
        i += 2; let depth = 1; cur += '  ';
        while (i < text.length && depth) {
          const c = text[i];
          if (c === '`') { readTemplate(); continue; }
          if (c === '"' || c === "'") { readString(); continue; }
          if (c === '{') depth++;
          if (c === '}') depth--;
          cur += depth ? c : ' '; i++;
        }
        from = i; continue;
      }
      body += ch; i++;
    }
  };
  const readString = () => {
    const q = text[i]; const from = i + 1; i++;
    let body = '';
    while (i < text.length && text[i] !== q && text[i] !== '\n') { if (text[i] === '\\') { body += text[i]; i++; } body += text[i]; i++; }
    literal(from, body); cur += ' '.repeat(body.length + 2); i++;
  };
  while (i < text.length) {
    const ch = text[i];
    if (ch === '/' && text[i + 1] === '/') { while (i < text.length && text[i] !== '\n') { cur += ' '; i++; } continue; }
    if (ch === '/' && text[i + 1] === '*') { const e = text.indexOf('*/', i + 2); const end = e < 0 ? text.length : e + 2; cur += text.slice(i, end).replace(/[^\n]/g, ' '); i = end; continue; }
    if (ch === '`') { readTemplate(); continue; }
    if (ch === '"' || ch === "'") { readString(); continue; }
    cur += ch; i++;
  }
  pushCode();
  const blank = code.join('');
  const num = String.raw`(?:\d+\.?\d*|\.\d+)`;
  for (const m of blank.matchAll(new RegExp(String.raw`\b(duration|delay)\s*:\s*(${num})\b`, 'g'))) {
    if (!isZero(m[2])) found.push({ file, line: lineAt(blank, m.index), cls: 'duration', value: m[2], where: m[1] });
  }
  for (const m of blank.matchAll(new RegExp(String.raw`\b(setTimeout|setInterval)\s*\([^()]*?,\s*(${num})\s*\)`, 'g'))) {
    if (!isZero(m[2])) found.push({ file, line: lineAt(blank, m.index), cls: 'duration', value: m[2], where: m[1] });
  }
  for (const m of blank.matchAll(new RegExp(String.raw`\bopacity\s*:\s*(${num})\b`, 'g'))) {
    if (!isZero(m[1]) && Number(m[1]) !== 1) found.push({ file, line: lineAt(blank, m.index), cls: 'opacity', value: m[1], where: 'opacity' });
  }
  const lengthProps = 'width|height|inlineSize|blockSize|minWidth|maxWidth|minHeight|maxHeight|minInlineSize|maxInlineSize|minBlockSize|maxBlockSize|top|left|right|bottom|inset\\w*|margin\\w*|padding\\w*|gap|rowGap|columnGap|fontSize|letterSpacing|borderRadius|border\\w*Width|outlineWidth|outlineOffset|translate';
  for (const m of blank.matchAll(new RegExp(String.raw`\b(${lengthProps})\s*:\s*(-?${num})\b(?!\s*[*/+-])`, 'g'))) {
    if (!isZero(m[2])) found.push({ file, line: lineAt(blank, m.index), cls: 'length', value: m[2], where: `style ${m[1]}` });
  }
  return found;
}

/** Every finding under <root>/registry, in file order. */
export function scan(root) {
  const dir = path.join(root, 'registry');
  if (!fs.existsSync(dir)) return { files: 0, found: [] };
  const files = fs.readdirSync(dir).filter((f) => /\.(css|tsx?)$/.test(f)).sort();
  const found = [];
  for (const f of files) {
    const text = fs.readFileSync(path.join(dir, f), 'utf8').replace(/\r\n/g, '\n');
    const rel = `registry/${f}`;
    found.push(...(f.endsWith('.css') ? scanCss(text, rel) : scanCode(text, rel)));
  }
  found.sort((a, b) => (a.file === b.file ? a.line - b.line : a.file < b.file ? -1 : 1));
  return { files: files.length, found };
}

function main() {
  const root = path.resolve(process.argv[2] ?? path.join(path.dirname(fileURLToPath(import.meta.url)), '..'));
  const { files, found } = scan(root);
  if (!files) { console.error(`check-hardcodes: no CSS or code read under ${path.join(root, 'registry')}; unchecked, not green`); process.exit(2); }
  for (const f of found) console.log(`${f.file}:${f.line}  ${f.cls}  ${f.value}  (${f.where})`);
  const by = (c) => found.filter((f) => f.cls === c).length;
  console.log(`check-hardcodes: ${files} files read; ${found.length} raw value(s) outside the ${TOKEN_PREFIX}* tokens (colour ${by('colour')}, length ${by('length')}, shadow ${by('shadow')}, duration ${by('duration')}, easing ${by('easing')}, opacity ${by('opacity')})`);
  process.exit(found.length ? 1 : 0);
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
