import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import {
  extractCMD, parseCMDString, fingerprint, cmdOrder, codeMap,
  sharedCore, kendallTau, CHANCE_P
} from '../lib/lineage.mjs';

const fx = fileURLToPath(new URL('./fixtures/', import.meta.url));
const CMD = () => extractCMD(readFileSync(fx + 'cmd.js', 'utf8'));

test('extractCMD: verbatim extraction from a bundle source', () => {
  assert.deepEqual(CMD(), { M: 1, L: 2, C: 3, Q: 4, A: 5, Z: 6, R: 7 });
});

test('extractCMD: identifier boundary — `xSs={…}` is not the marker `Ss`', () => {
  const src = 'var xSs={Z:9};var Ss={M:1,L:2};';
  assert.deepEqual(extractCMD(src), { M: 1, L: 2 });
});

test('extractCMD: rejects a same-named object that is not a { letter: int } table', () => {
  assert.equal(extractCMD('var Ss={a:"x"};'), null);
  // …and keeps scanning to the real one
  assert.deepEqual(extractCMD('var Ss={a:"x"};var Ss={M:1,L:2};'), { M: 1, L: 2 });
});

test('parseCMDString', () => {
  assert.deepEqual(parseCMDString('M:1,L:2,C:3'), { M: 1, L: 2, C: 3 });
});

test('cmdOrder / codeMap: sort order vs the real code values', () => {
  assert.deepEqual(cmdOrder({ R: 7, M: 1, C: 3, L: 2 }), ['M', 'L', 'C', 'R']);
  assert.deepEqual(codeMap({ M: 1, L: 2 }), { 1: 'M', 2: 'L' });
});

test('fingerprint: Canvas/PostScript τ=1.0, AS3/SWF differ POSITIONALLY (the flagship)', () => {
  const fp = fingerprint(CMD());
  assert.deepEqual(fp.order, ['M', 'L', 'C', 'Q', 'A', 'Z', 'R']);
  assert.equal(fp.n, 7);
  assert.equal(fp.chance, CHANCE_P, '1/7! = 1.98e-4');
  const byName = Object.fromEntries(fp.lineages.map(l => [l.name, l]));
  // Canvas/PostScript: the parent — 7/7 positions, τ = 1.0 over all 5 core commands
  assert.equal(byName['Canvas/PostScript'].posMatch, '7/7');
  assert.equal(byName['Canvas/PostScript'].shared, 5);
  assert.equal(byName['Canvas/PostScript'].tau, 1);
  // AS3: shares M,L,Q,C — same relative order (τ = 2/3) BUT the code POSITIONS
  // disagree (2/7): its code 3 is QUADRATIC, the bundle's is CUBIC.
  assert.equal(byName['AS3 GraphicsPathCommand'].posMatch, '2/7');
  assert.equal(byName['AS3 GraphicsPathCommand'].shared, 4);
  assert.equal(byName['AS3 GraphicsPathCommand'].tau, 2 / 3);
  // SWF: only L,Q shared (no cubic at all) — posMatch 0/7 is the real signature,
  // and τ over one pair is one bit, flagged by `shared === 2`.
  assert.equal(byName['SWF edge records'].posMatch, '0/7');
  assert.equal(byName['SWF edge records'].shared, 2);
  // PostScript-only: lacks Q (quadratic) and R (rect) — Canvas is the true parent
  assert.equal(byName['PostScript-only'].posMatch, '3/7');
  assert.equal(byName['PostScript-only'].shared, 4);
});

// ── regressions: the partial-ranking artifact, second pass ────────────────────
// The first draft ranked labels past the CANDIDATE's length. The first fix
// still ranked labels absent from the BUNDLE (indexOf → −1), which is the same
// phantom-inversion bug from the other side. Both directions are pinned here.

test('kendallTau: a core command the BUNDLE lacks contributes no phantom inversion', () => {
  const bundle = ['M', 'L', 'C', 'Q'];                // no arc
  const canvas = ['M', 'L', 'C', 'Q', 'A', 'Z', 'R']; // has arc
  assert.deepEqual(sharedCore(bundle, canvas), ['M', 'L', 'C', 'Q']);
  assert.equal(kendallTau(bundle, canvas), 1, 'τ over the intersection is +1, not 0.2');
});

test('kendallTau: τ is null — not 0, not ±1 — when fewer than 2 commands are shared', () => {
  assert.equal(kendallTau(['M', 'L'], ['C', 'A']), null, 'no shared core');
  assert.equal(kendallTau(['M'], ['M', 'C']), null, 'one shared core');
  assert.equal(kendallTau(['M', 'C'], ['C', 'M']), -1, 'two shared: ±1, one bit');
});

test('fingerprint: positional match reads the CODE VALUES, not the sort index', () => {
  // same ordering, numbered from 2 — a different fingerprint, not a 7/7 parent
  const shifted = fingerprint(parseCMDString('M:2,L:3,C:4,Q:5,A:6,Z:7,R:8'));
  const canvas = shifted.lineages.find(l => l.name === 'Canvas/PostScript');
  assert.equal(canvas.posMatch, '0/7', 'every code is off by one');
  assert.equal(canvas.tau, 1, 'the ORDER still matches — τ and posMatch answer different questions');
});

test("fingerprint: chance is 1/n! for the table's own size", () => {
  assert.equal(fingerprint(parseCMDString('M:1,L:2,C:3')).chance, 1 / 6);
});
