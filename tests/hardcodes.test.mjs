// The hardcode guard over this repository's registry, with its plants built in memory (no file is touched).
// Run: node --test tests/hardcodes.test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { scan, scanCode, scanCss } from '../scripts/check-hardcodes.mjs';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const CSS_FILE = 'registry/priority-nav.css';
const CODE_FILE = 'registry/priority-nav.tsx';
const css = fs.readFileSync(path.join(ROOT, CSS_FILE), 'utf8').replace(/\r\n/g, '\n');
const code = fs.readFileSync(path.join(ROOT, CODE_FILE), 'utf8').replace(/\r\n/g, '\n');
const key = (f) => `${f.line} ${f.cls} ${f.value}`;
/** What a planted text adds over the real one: the findings on the lines after the real text ends. */
const added = (scanFn, real, extra, file) => {
  const lines = real.split('\n').length;
  const before = new Set(scanFn(real, file).map(key));
  return scanFn(`${real}\n${extra}`, file).filter((f) => f.line > lines || !before.has(key(f))).map((f) => `${f.cls} ${f.value}`);
};

test('the registry holds no raw colour, length, shadow, duration, easing or opacity outside the --pn-* tokens', () => {
  const { files, found } = scan(ROOT);
  assert.ok(files >= 2, 'the stylesheet and the code are read');
  assert.deepEqual(found.map((f) => `${f.file}:${f.line} ${f.cls} ${f.value} (${f.where})`), []);
});

test('plant: a literal colour put back is red', () => {
  assert.deepEqual(added(scanCss, css, '.pn-control:hover { background: #e5e5e5; }', CSS_FILE), ['colour #e5e5e5']);
  assert.deepEqual(added(scanCss, css, '.pn-control:hover { color: white; }', CSS_FILE), ['colour white']);
  assert.deepEqual(added(scanCss, css, '.pn-panel { border-color: rgb(0 0 0 / .2); }', CSS_FILE), ['colour rgb(…)']);
});

test('plant: focus painted with a system colour around its token is red, in CSS and in a style object', () => {
  assert.deepEqual(added(scanCss, css, '.pn-control:focus-visible { outline: var(--pn-focus-width) solid Highlight; }', CSS_FILE), ['colour Highlight']);
  assert.deepEqual(added(scanCode, code, 'const planted = <a style={{ outlineColor: "Highlight" }} />', CODE_FILE), ['colour Highlight']);
});

test('plant: a literal length, shadow, duration, easing and opacity are red', () => {
  assert.deepEqual(added(scanCss, css, '.pn-row { gap: 6px; }', CSS_FILE), ['length 6px']);
  assert.deepEqual(added(scanCss, css, '.pn-panel { box-shadow: 0 2px 4px var(--pn-line); }', CSS_FILE), ['shadow 0 2px 4px var(--pn-line)']);
  assert.deepEqual(added(scanCss, css, '.pn-menu-icon path { transition: transform 150ms ease; }', CSS_FILE), ['duration 150ms']);
  assert.deepEqual(added(scanCode, code, 'const planted = { duration: 200 }', CODE_FILE), ['duration 200']);
  assert.deepEqual(added(scanCode, code, 'const planted = "translateX(10px)"', CODE_FILE), ['length 10px']);
  assert.deepEqual(added(scanCode, code, 'setTimeout(close, 300)', CODE_FILE), ['duration 300']);
  assert.deepEqual(added(scanCode, code, 'const planted = <div style={{ padding: 8 }} />', CODE_FILE), ['length 8']);
  assert.deepEqual(added(scanCss, css, '.pn-trigger { transition-timing-function: cubic-bezier(.2, .65, .35, 1); }', CSS_FILE), ['easing cubic-bezier(…)']);
  assert.deepEqual(added(scanCode, code, 'const planted = { easing: "cubic-bezier(.2, .65, .35, 1)" }', CODE_FILE), ['easing cubic-bezier(…)']);
  assert.deepEqual(added(scanCss, css, '.pn-link[aria-disabled] { opacity: .5; }', CSS_FILE), ['opacity .5']);
  assert.deepEqual(added(scanCode, code, 'const planted = [{ opacity: .48 }, { opacity: 1 }]', CODE_FILE), ['opacity .48']);
});

test('kept: token declarations, zero, 100%, 1 of a font metric, keywords, system colours under forced colours, unitless numbers, angles, SVG drawing data, comments, at-rule preludes', () => {
  const kept = `.x {
  --pn-planted: 3px solid #fff;
  --pn-planted-shadow: 0 1px 2px #0003;
  --pn-planted-motion: 150ms;
  --pn-planted-easing: cubic-bezier(.2, .65, .35, 1);
  --pn-planted-faded: .48;
  margin: 0;
  inline-size: 100%;
  inset: 0 auto auto 0;
  color: currentColor;
  background: transparent;
  line-height: 1.25;
  font-weight: 590;
  z-index: 4;
  opacity: 0;
  opacity: 1;
  vertical-align: calc((1cap - var(--pn-icon-size)) / 2);
  block-size: 1lh;
  transition-timing-function: ease;
  transform: rotate(45deg);
  gap: var(--pn-gap);
  box-shadow: none;
  /* a comment: #fff 4px 150ms */
}
@media (min-width: 40rem) { .x { gap: var(--pn-gap); } }
.y { --pn-planted-ink: var(--foreground, CanvasText); }
@media (forced-colors: active) { .x:focus-visible { outline-color: Highlight; color: CanvasText; } }`;
  assert.deepEqual(scanCss(kept, 'kept.css'), []);
  const keptCode = 'const a = `translateX(${offset}px)`; // 10px in a comment\nconst b = { inlineSize: `${box.width}px`, opacity: 1, duration: 0 }\nconst d = { label: "Mark", title: "Canvas" }\nconst c = <svg viewBox="0 0 16 16" width="16" height="16"><circle cx={3} cy="8" r="1.25" /></svg>\n/* #fff */';
  assert.deepEqual(scanCode(keptCode, 'kept.tsx'), []);
});

test('a folder with no registry is unchecked, never green', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pn-hardcodes-'));
  try { assert.deepEqual(scan(dir), { files: 0, found: [] }); } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});
