#!/usr/bin/env node
// The contract validator: each contract in contracts/ against its form in contracts/meta/, and against the source.
//
// Usage: node scripts/validate-contracts.mjs [root]      (root defaults to the repository)
// Exit 0: the checked contract requirements hold. Exit 1: one line per problem. Exit 2: no form or no contract was read (unchecked).
//
// Against the form: a contract's kind is its file suffix, and each form declares its own (file_suffix). The
// required sections and fields, their types and their limits come from the form's contract_structure, never from a
// list in this file, so a form change is a validator change. A requirement written as a condition in words is
// reported as not checked by machine.
// Against the source (registry/):
//   - every custom property a contract names, under the prefixes the supplier contract claims
//     (implementation_scope.token_scope; every --name when none is claimed), is declared in a stylesheet;
//   - every --prefix-* property a stylesheet declares is listed in the supplier contract's tokens_used;
//   - a token whose tokens_used entry gives a `default` is declared with that value (whitespace aside);
//   - every key of a contract's slots is a key of the component's slots API (a type or interface named …Slots);
//   - every name in a contract's parts is a data-slot value in the markup;
//   - every field typed path names a file that exists.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse } from 'yaml';

const SEMVER = /^\d+\.\d+\.\d+(?:-[\w.]+)?$/;
const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

/** The forms: Map(file_suffix → { id, file, sections }). */
export function loadForms(root) {
  const dir = path.join(root, 'contracts', 'meta');
  const forms = new Map();
  if (!fs.existsSync(dir)) return forms;
  for (const f of fs.readdirSync(dir).filter((x) => /_METACONTRACT\.ya?ml$/.test(x)).sort()) {
    const form = parse(fs.readFileSync(path.join(dir, f), 'utf8'));
    const sections = form?.contract_structure?.sections;
    if (!form?.id || !form?.file_suffix || !isObject(sections)) throw new Error(`contracts/meta/${f}: a form needs id, file_suffix and contract_structure.sections`);
    forms.set(form.file_suffix, { id: form.id, file: `contracts/meta/${f}`, sections });
  }
  return forms;
}

/** What the source offers: declared tokens, the slots API's keys, the data-slot part names. */
/** A CSS value with its whitespace evened out, for comparing a stated default with a declaration. */
const squash = (v) => String(v).trim().replace(/\s+/g, ' ').replace(/\(\s+/g, '(').replace(/\s+\)/g, ')').replace(/\s*,\s*/g, ', ');

export function readSource(root) {
  const dir = path.join(root, 'registry');
  const files = fs.existsSync(dir) ? fs.readdirSync(dir).sort() : [];
  const read = (f) => fs.readFileSync(path.join(dir, f), 'utf8');
  const tokens = new Set(); const values = new Map(); const slots = new Set(); const parts = new Set(); let slotTypes = 0;
  for (const f of files.filter((x) => x.endsWith('.css'))) {
    const css = read(f).replace(/\/\*[\s\S]*?\*\//g, '');
    for (const m of css.matchAll(/(?:^|[;{\s])(--[a-zA-Z][\w-]*)\s*:/g)) {
      tokens.add(m[1]);
      let i = m.index + m[0].length; let depth = 0; const from = i; // the value runs to ; or } at depth 0
      for (; i < css.length; i++) { const ch = css[i]; if (ch === '(') depth++; else if (ch === ')') depth--; else if (depth === 0 && (ch === ';' || ch === '}')) break; }
      if (!values.has(m[1])) values.set(m[1], new Set());
      values.get(m[1]).add(squash(css.slice(from, i)));
    }
  }
  for (const f of files.filter((x) => /\.tsx?$/.test(x))) {
    const code = read(f);
    for (const m of code.matchAll(/\b(?:type\s+\w*Slots\s*=|interface\s+\w*Slots\s*)\s*\{/g)) {
      slotTypes++;
      let depth = 0; let i = m.index + m[0].length - 1; const start = i + 1;
      for (; i < code.length; i++) { if (code[i] === '{') depth++; else if (code[i] === '}' && --depth === 0) break; }
      let flat = ''; let d = 0; // the body's top level only: nested brackets are dropped
      for (const ch of code.slice(start, i)) { if ('{(['.includes(ch)) d++; if (d === 0) flat += ch; if ('})]'.includes(ch)) d--; }
      for (const k of flat.matchAll(/(?:^|[\n;,])\s*(?:readonly\s+)?["']?([A-Za-z_$][\w$]*)["']?\??\s*:/g)) slots.add(k[1]);
    }
    for (const m of code.matchAll(/\bdata-slot\s*=\s*(?:"([^"]+)"|'([^']+)'|\{\s*["']([^"']+)["']\s*\})/g)) parts.add(m[1] ?? m[2] ?? m[3]);
  }
  return { files: files.length, tokens, values, slots, slotTypes, parts };
}

const typeOk = (t, v, root) => {
  switch (t) {
    case 'object': return isObject(v);
    case 'array': return Array.isArray(v);
    case 'string': return typeof v === 'string';
    case 'boolean': return typeof v === 'boolean';
    case 'integer': return Number.isInteger(v);
    case 'semver': return typeof v === 'string' && SEMVER.test(v);
    case 'path': return typeof v === 'string' && fs.existsSync(path.join(root, v));
    default: return true;
  }
};

/** A field's value, under its name or one of the aliases the form accepts for it. */
const fieldOf = (obj, k, s) => obj[k] ?? [].concat(s?.aliases ?? []).map((a) => obj[a]).find((v) => v !== undefined);

/** One node of a contract against one node of its form. */
function checkNode(spec, value, at, ctx) {
  if (!isObject(spec)) return;
  const req = spec.required;
  if (value === undefined || value === null) {
    if (req === true) ctx.red.push(`${at}: missing (required by the form)`);
    else if (typeof req === 'string') ctx.conditional.push(`${at}: required ${req} (not checked by machine)`);
    return;
  }
  const types = spec.type === undefined ? [] : [].concat(spec.type);
  if (types.length && !types.some((t) => typeOk(t, value, ctx.root))) {
    const path_ = types.includes('path') && typeof value === 'string';
    ctx.red.push(path_ ? `${at}: «${value}» does not exist` : `${at}: is ${Array.isArray(value) ? 'array' : typeof value}, the form wants ${types.join(' or ')}`);
    return;
  }
  const n = Array.isArray(value) ? value.length : isObject(value) ? Object.keys(value).length : null;
  if (n !== null && spec.min_items !== undefined && n < spec.min_items) ctx.red.push(`${at}: has ${n} item(s), the form wants at least ${spec.min_items}`);
  if (n !== null && spec.max_items !== undefined && n > spec.max_items) ctx.red.push(`${at}: has ${n} item(s), the form allows at most ${spec.max_items}`);
  if (typeof value === 'string' && spec.max_length !== undefined && value.length > spec.max_length) ctx.red.push(`${at}: is ${value.length} characters, the form allows ${spec.max_length}`);
  if (Array.isArray(spec.values) && !Array.isArray(value) && !isObject(value) && !spec.values.includes(value)) ctx.red.push(`${at}: «${value}» is not one of ${spec.values.join(', ')}`);
  if (isObject(spec.fields)) {
    if (!isObject(value)) ctx.red.push(`${at}: the form gives it fields, so it must be a mapping`);
    else for (const [k, s] of Object.entries(spec.fields)) checkNode(s, fieldOf(value, k, s), `${at}.${k}`, ctx);
  }
  if (isObject(spec.item_fields)) {
    const items = Array.isArray(value) ? value.map((v, i) => [`${at}[${i}]`, v]) : isObject(value) ? Object.entries(value).map(([k, v]) => [`${at}.${k}`, v]) : [];
    for (const [where, item] of items) {
      if (!isObject(item)) { ctx.red.push(`${where}: an item must be a mapping`); continue; }
      for (const [k, s] of Object.entries(spec.item_fields)) checkNode(s, fieldOf(item, k, s), `${where}.${k}`, ctx);
    }
  }
}

/** Every string and key in a contract, with where it sits. */
function* strings(v, at = '') {
  if (typeof v === 'string') yield [at, v];
  else if (Array.isArray(v)) for (let i = 0; i < v.length; i++) yield* strings(v[i], `${at}[${i}]`);
  else if (isObject(v)) for (const [k, x] of Object.entries(v)) { yield [`${at}${at ? '.' : ''}${k} (key)`, k]; yield* strings(x, `${at}${at ? '.' : ''}${k}`); }
}

/**
 * Check every contract. `texts` (Map file → text) replaces a contract's file content and `data` (Map file → parsed
 * object) replaces its parsed form, so a test can plant without touching a file.
 * Returns { forms, contracts: [{ file, red, conditional, warn }], source, unchecked }.
 */
export function validateAll(root, { texts = new Map(), data = new Map() } = {}) {
  const forms = loadForms(root);
  const source = readSource(root);
  const dir = path.join(root, 'contracts');
  const files = fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => /\.ya?ml$/.test(f)).sort().map((f) => `contracts/${f}`) : [];
  const out = { forms, source, contracts: [], docs: new Map(), unchecked: [] };
  if (!forms.size) out.unchecked.push('no form under contracts/meta/');
  if (!files.length) out.unchecked.push('no contract under contracts/');
  if (!source.files) out.unchecked.push('no source under registry/');
  if (out.unchecked.length) return out;
  const parsed = files.map((file) => {
    const text = texts.get(file) ?? fs.readFileSync(path.join(root, file), 'utf8');
    let doc; let err = null;
    try { doc = data.has(file) ? data.get(file) : parse(text); } catch (e) { err = e.message.split('\n')[0]; }
    const suffix = [...forms.keys()].find((s) => file.endsWith(s));
    if (!err) out.docs.set(file, doc);
    return { file, doc, err, form: suffix ? forms.get(suffix) : null };
  });
  // the token prefixes the supplier contract claims
  const prefixes = [];
  for (const p of parsed) for (const s of [].concat(p.doc?.implementation_scope?.token_scope ?? [])) if (typeof s === 'string' && /^--[\w-]*\*$/.test(s)) prefixes.push(s.slice(0, -1));
  const named = (t) => (prefixes.length ? prefixes.some((p) => t.startsWith(p)) : true);
  for (const p of parsed) {
    const ctx = { root, red: [], conditional: [], warn: [] };
    out.contracts.push({ file: p.file, ...ctx });
    const c = out.contracts.at(-1);
    if (p.err) { c.red.push(`not YAML: ${p.err}`); continue; }
    if (!p.form) { c.red.push(`no form declares this file's suffix (${[...forms.keys()].join(', ')})`); continue; }
    if (!isObject(p.doc)) { c.red.push('the contract is not a mapping'); continue; }
    const cx = { root, red: c.red, conditional: c.conditional };
    for (const [name, spec] of Object.entries(p.form.sections)) checkNode(spec, p.doc[name], name, cx);
    for (const k of Object.keys(p.doc)) if (!(k in p.form.sections)) c.warn.push(`${k}: a section the form does not name`);
    // the form a contract names is the form that reads it: its path leads to that file (the id is held by the form's values)
    const formRef = p.doc.metadata?.meta_contract;
    if (isObject(formRef)) {
      if (typeof formRef.path === 'string' && path.posix.normalize(path.posix.join(path.posix.dirname(p.file), formRef.path)) !== p.form.file) c.red.push(`metadata.meta_contract.path: «${formRef.path}» does not lead to ${p.form.file} (the path is relative to the contract)`);
    }
    // against the source
    const seen = new Set();
    for (const [at, s] of strings(p.doc)) for (const m of s.matchAll(/(?<![\w-])--[a-zA-Z][\w-]*(\*)?/g)) {
      const family = Boolean(m[1]); // --pn-badge-* names a family, not one token
      const t = family ? m[0].slice(0, -1) : m[0].replace(/-+$/, '');
      if (seen.has(m[0]) || (!family && !named(t))) continue;
      seen.add(m[0]);
      if (family) { if (!prefixes.some((p) => t.startsWith(p) || p.startsWith(t)) && !named(t)) continue; if (![...source.tokens].some((x) => x.startsWith(t))) c.red.push(`${at}: names the family ${m[0]}, and no stylesheet under registry/ declares a token in it`); continue; }
      if (!source.tokens.has(t)) c.red.push(`${at}: names ${t}, which no stylesheet under registry/ declares`);
    }
    const slotKeys = isObject(p.doc.slots) ? Object.keys(p.doc.slots) : [];
    if (slotKeys.length && !source.slotTypes) c.red.push('slots: the source has no …Slots type to check them against');
    for (const k of slotKeys) if (source.slotTypes && !source.slots.has(k)) c.red.push(`slots.${k}: not a key of the slots API (${[...source.slots].join(', ')})`);
    for (const [i, part] of (Array.isArray(p.doc.parts) ? p.doc.parts : []).entries()) {
      const name = typeof part === 'string' ? part : part?.name;
      if (typeof name !== 'string') c.red.push(`parts[${i}]: a part is a data-slot name`);
      else if (!source.parts.has(name)) c.red.push(`parts[${i}]: «${name}» is no data-slot value in the markup`);
    }
  }
  // every declared token under a claimed prefix is documented in the supplier contract
  const supplier = parsed.find((p) => p.form?.id === 'supplier-metacontract' && isObject(p.doc));
  if (supplier && prefixes.length) {
    // A token is listed by an entry of its own, at any depth of groups: a key, a `name:`, or a list item or one-line
    // group value that starts with it. A mention inside another entry (var(--pn-ink) in a default, a description)
    // is not a listing. An entry written --pn-badge-* lists every declared token in that family.
    const listed = new Set();
    const lead = (s) => { const m = s.trim().match(/^--[a-zA-Z][\w-]*\*?/); if (m) listed.add(m[0].endsWith('*') ? m[0] : m[0].replace(/-+$/, '')); };
    const collect = (node) => {
      if (typeof node === 'string') return lead(node);
      if (Array.isArray(node)) return node.forEach(collect);
      if (!isObject(node)) return;
      if (typeof node.name === 'string') return lead(node.name); // an entry object: its name is the listing
      for (const [k, v] of Object.entries(node)) {
        if (k.startsWith('--')) lead(k); // an entry keyed by its name; its value describes it
        else collect(v); // a group
      }
    };
    collect(supplier.doc.tokens_used);
    const families = [...listed].filter((x) => x.endsWith('*')).map((x) => x.slice(0, -1));
    const c = out.contracts.find((x) => x.file === supplier.file);
    for (const t of [...source.tokens].filter(named).sort()) if (!listed.has(t) && !families.some((f) => t.startsWith(f))) c.red.push(`tokens_used: ${t} is declared in the stylesheet but not listed`);
    // a stated default is the declared value: a contract that says --pn-focus defaults to the ink must not sit over Highlight
    const stated = [];
    const walk = (node, at) => {
      if (Array.isArray(node)) node.forEach((x, i) => walk(x, `${at}[${i}]`));
      else if (isObject(node)) {
        if (typeof node.name === 'string' && node.name.startsWith('--') && 'default' in node) stated.push([node.name, node.default, at]);
        for (const [k, v] of Object.entries(node)) {
          if (k.startsWith('--') && isObject(v) && 'default' in v) stated.push([k, v.default, `${at}.${k}`]);
          else if (typeof v === 'object' && v) walk(v, `${at}.${k}`);
        }
      }
    };
    walk(supplier.doc.tokens_used, 'tokens_used');
    for (const [t, d, at] of stated) {
      const declared = source.values.get(t);
      if (!declared) continue; // an undeclared token is red above
      if (!declared.has(squash(d))) c.red.push(`${at}.default: «${d}», but the stylesheet declares ${t} as «${[...declared].join('» or «')}»`);
    }
  }
  return out;
}

function main() {
  const root = path.resolve(process.argv[2] ?? path.join(path.dirname(fileURLToPath(import.meta.url)), '..'));
  let r;
  try { r = validateAll(root); } catch (e) { console.error(`validate-contracts: could not run: ${e.message}`); process.exit(2); }
  if (r.unchecked.length) { console.error(`validate-contracts: unchecked, not green: ${r.unchecked.join('; ')}`); process.exit(2); }
  let red = 0;
  for (const c of r.contracts) {
    for (const x of c.red) console.log(`${c.file}  ${x}`);
    for (const x of c.warn) console.log(`${c.file}  note: ${x}`);
    red += c.red.length;
    console.log(`${c.file}: ${c.red.length ? `RED ${c.red.length}` : 'holds'}${c.conditional.length ? `; ${c.conditional.length} conditional requirement(s) not checked by machine` : ''}`);
  }
  const s = r.source;
  console.log(`validate-contracts: ${r.contracts.length} contract(s) against ${r.forms.size} form(s); source: ${s.tokens.size} tokens, ${s.slots.size} slots, ${s.parts.size} parts; RED ${red}`);
  process.exit(red ? 1 : 0);
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
