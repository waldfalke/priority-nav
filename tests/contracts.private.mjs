// The contract validator over this repository's contracts, with its plants built in memory (no file is touched).
// Run with the maintainer's local forms: npm run test:contracts
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { loadForms, readSource, validateAll } from '../scripts/validate-contracts.mjs';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const base = validateAll(ROOT);
const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const byForm = (id) => base.contracts.find((c) => c.file.endsWith(suffixOf(id)));
const suffixOf = (id) => [...base.forms].find(([, f]) => f.id === id)?.[0];
const redOf = (r, file) => r.contracts.find((c) => c.file === file).red;
const plant = (file, change) => { const d = structuredClone(base.docs.get(file)); change(d); return validateAll(ROOT, { data: new Map([[file, d]]) }); };

test('the three forms are read, each with an id, a file suffix and its sections', () => {
  const ids = [...loadForms(ROOT).values()].map((f) => f.id).sort();
  assert.deepEqual(ids, ['behavioral-metacontract', 'consumer-metacontract', 'supplier-metacontract']);
});

test('every contract holds against its form and the source', () => {
  assert.deepEqual(base.unchecked, []);
  for (const id of ['supplier-metacontract', 'consumer-metacontract', 'behavioral-metacontract']) assert.ok(byForm(id), `a contract of the ${id} form exists`);
  for (const c of base.contracts) assert.deepEqual(c.red, [], `${c.file} holds`);
  assert.ok(base.source.tokens.size > 0 && base.source.slots.size > 0 && base.source.parts.size > 0, 'the source offers tokens, slots and parts');
});

test('plant: a required field removed goes red, naming it, in every contract', () => {
  for (const c of base.contracts) {
    const form = [...base.forms].find(([s]) => c.file.endsWith(s))[1];
    // the first required field of the last required section that has one, taken from the form itself
    const [section, spec] = Object.entries(form.sections).filter(([, s]) => s.required === true && isObject(s.fields) && Object.values(s.fields).some((f) => f.required === true)).at(-1);
    const field = Object.entries(spec.fields).find(([, f]) => f.required === true)[0];
    const r = plant(c.file, (d) => { delete d[section][field]; });
    assert.ok(redOf(r, c.file).some((x) => x.startsWith(`${section}.${field}: missing`)), `${c.file}: ${section}.${field} removed is red`);
  }
});

test('plant: a token the stylesheet does not declare goes red', () => {
  const sup = byForm('supplier-metacontract').file;
  const r = plant(sup, (d) => {
    if (Array.isArray(d.tokens_used)) d.tokens_used.push('--pn-planted-absent');
    else d.tokens_used['--pn-planted-absent'] = 'planted: declared nowhere';
  });
  assert.deepEqual(redOf(r, sup).filter((x) => x.includes('--pn-planted-absent')).length, 1);
  assert.ok(redOf(r, sup).every((x) => x.includes('--pn-planted-absent')), 'and nothing else');
});

test('plant: a declared token left out of tokens_used goes red', () => {
  const sup = byForm('supplier-metacontract').file;
  const doc = base.docs.get(sup);
  // the victim: a token that another entry still mentions (var(--x) in a default), when there is one, so a mention
  // cannot pass for a listing
  const text = JSON.stringify(doc.tokens_used);
  const declared = [...readSource(ROOT).tokens].filter((t) => t.startsWith('--pn-'));
  const victim = declared.find((t) => text.split(t).length > 3) ?? declared.find((t) => text.includes(t));
  const drop = (node) => {
    if (Array.isArray(node)) return node.filter((x) => !(typeof x === 'string' ? x.trim().split(/[\s:]/)[0] === victim : x?.name === victim)).map(drop);
    if (node && typeof node === 'object') { delete node[victim]; for (const k of Object.keys(node)) node[k] = drop(node[k]); }
    return node;
  };
  const r = plant(sup, (d) => {
    d.tokens_used = drop(d.tokens_used);
    for (const k of Object.keys(d.ai_summary ?? {})) if (k === 'tokens') d.ai_summary.tokens = d.ai_summary.tokens.filter((t) => t !== victim);
  });
  assert.ok(redOf(r, sup).some((x) => x === `tokens_used: ${victim} is declared in the stylesheet but not listed`));
});

test('plant: a slot outside the API and a part outside the markup go red', () => {
  const con = byForm('consumer-metacontract').file;
  const r = plant(con, (d) => {
    d.slots = { ...(d.slots ?? {}), plantedSlot: { purpose: 'planted' } };
    d.parts = [...(d.parts ?? []), 'planted-part'];
  });
  const red = redOf(r, con);
  assert.ok(red.some((x) => x.startsWith('slots.plantedSlot: not a key of the slots API')));
  assert.ok(red.some((x) => x.includes('«planted-part» is no data-slot value')));
  assert.equal(red.length, 2);
});

test('plant: a source file that does not exist, and a value outside the form\'s list, go red', () => {
  const beh = byForm('behavioral-metacontract').file;
  const r = plant(beh, (d) => { d.metadata.source_file = 'registry/planted-missing.tsx'; d.metadata.scope = 'galaxy'; });
  const red = redOf(r, beh);
  assert.ok(red.includes('metadata.source_file: «registry/planted-missing.tsx» does not exist'));
  assert.ok(red.some((x) => x.startsWith('metadata.scope: «galaxy» is not one of')));
});

test('shapes the forms accept: grouped tokens_used, a token family, examples as a mapping, not_owned under domain', () => {
  const sup = byForm('supplier-metacontract').file;
  const beh = byForm('behavioral-metacontract').file;
  // tokens_used grouped one level down, every name still counted; a family written as --pn-badge-*
  const grouped = plant(sup, (d) => {
    const names = [...JSON.stringify(d.tokens_used).matchAll(/--pn-[\w-]+/g)].map((m) => m[0]);
    d.tokens_used = { theme: Object.fromEntries(names.slice(0, 2).map((n) => [n, 'a theme value'])), runtime: names.slice(2) };
    d.ai_summary.gotchas = [...(d.ai_summary.gotchas ?? []).slice(0, 4), 'the --pn-badge-* family sizes the badge'];
  });
  assert.deepEqual(redOf(grouped, sup), []);
  const family = plant(sup, (d) => { d.ai_summary.gotchas = [...(d.ai_summary.gotchas ?? []).slice(0, 4), 'the --pn-planted-family-* tokens']; });
  assert.ok(redOf(family, sup).some((x) => x.includes('the family --pn-planted-family-*')), 'a family with no declared token is red');
  const shapes = plant(beh, (d) => {
    d.examples = { basic_usage: Array.isArray(d.examples) ? String(d.examples[0]) : 'x' };
    d.semantic_ownership.not_owned = d.semantic_ownership.not_owned.map(({ concern, ...rest }) => ({ domain: concern, ...rest }));
  });
  assert.deepEqual(redOf(shapes, beh), []);
});

test('plant: a stated default the stylesheet does not declare goes red; the declared one holds', () => {
  const sup = byForm('supplier-metacontract').file;
  const { values } = readSource(ROOT);
  const [token, declared] = [...values].find(([n]) => n.startsWith('--pn-'));
  const withDefault = (value) => plant(sup, (d) => {
    d.tokens_used = { ...(Array.isArray(d.tokens_used) ? { listed: d.tokens_used } : d.tokens_used), stated: { [token]: { default: value, controls: 'planted' } } };
  });
  assert.deepEqual(redOf(withDefault([...declared][0]), sup), []);
  const red = redOf(withDefault('Highlight'), sup);
  assert.equal(red.length, 1, red.join('\n'));
  assert.match(red[0], new RegExp(`stated\\.${token}\\.default: «Highlight», but the stylesheet declares`));
});

test('plant: a contract whose form path does not lead to its form goes red', () => {
  for (const { file } of base.contracts) {
    const wrongPath = redOf(plant(file, (d) => { d.metadata.meta_contract.path = 'contracts/meta/' + d.metadata.meta_contract.path.split('/').pop(); }), file);
    assert.equal(wrongPath.length, 1, wrongPath.join('\n'));
    assert.match(wrongPath[0], /^metadata\.meta_contract\.path: .* does not lead to contracts\/meta\//);
  }
});

test('a folder with no contract is unchecked, never green', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pn-contracts-'));
  try {
    fs.mkdirSync(path.join(dir, 'contracts', 'meta'), { recursive: true });
    for (const f of fs.readdirSync(path.join(ROOT, 'contracts', 'meta'))) fs.copyFileSync(path.join(ROOT, 'contracts', 'meta', f), path.join(dir, 'contracts', 'meta', f));
    const r = validateAll(dir);
    assert.ok(r.unchecked.includes('no contract under contracts/'));
    assert.deepEqual(r.contracts, []);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});
