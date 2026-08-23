import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { extractCMD, parseCMDString, fingerprint, cmdOrder, CHANCE_P } from '../lib/lineage.mjs';

const fx = fileURLToPath(new URL('./fixtures/', import.meta.url));

test('extractCMD: verbatim extraction from a bundle source', () => {
  const cmd = extractCMD(readFileSync(fx + 'cmd.js', 'utf8'));
  assert.deepEqual(cmd, { M: 1, L: 2, C: 3, Q: 4, A: 5, Z: 6, R: 7 });
});

test('parseCMDString', () => {
  assert.deepEqual(parseCMDString('M:1,L:2,C:3'), { M: 1, L: 2, C: 3 });
});

test('cmdOrder: letters sorted by code', () => {
  assert.deepEqual(cmdOrder({ R: 7, M: 1, C: 3, L: 2 }), ['M', 'L', 'C', 'R']);
});

test('fingerprint: Canvas/PostScript τ=1.0, AS3/SWF differ POSITIONALLY (the flagship)', () => {
  const cmd = extractCMD(readFileSync(fx + 'cmd.js', 'utf8'));
  const fp = fingerprint(cmd);
  assert.deepEqual(fp.order, ['M', 'L', 'C', 'Q', 'A', 'Z', 'R']);
  assert.equal(fp.chance, CHANCE_P, '1/7! = 1.98e-4');
  const byName = Object.fromEntries(fp.lineages.map(l => [l.name, l]));
  // Canvas/PostScript: the parent — 7/7 positions, τ = 1.0 over all 5 core commands
  assert.equal(byName['Canvas/PostScript'].posMatch, '7/7');
  assert.equal(byName['Canvas/PostScript'].present, 5);
  assert.equal(byName['Canvas/PostScript'].tau, 1);
  // AS3: shares M,L,Q,C — same relative order (τ = 2/3) BUT the code POSITIONS
  // disagree (2/7): its code 3 is QUADRATIC, the bundle's is CUBIC.
  assert.equal(byName['AS3 GraphicsPathCommand'].posMatch, '2/7');
  assert.equal(byName['AS3 GraphicsPathCommand'].present, 4);
  assert.equal(byName['AS3 GraphicsPathCommand'].tau, 2 / 3);
  // SWF: only L,Q shared (no cubic at all) — posMatch 0/7 is the real signature
  assert.equal(byName['SWF edge records'].posMatch, '0/7');
  assert.equal(byName['SWF edge records'].present, 2);
  // PostScript-only: lacks Q (quadratic) and R (rect) — Canvas is the true parent
  assert.equal(byName['PostScript-only'].posMatch, '3/7');
  assert.equal(byName['PostScript-only'].present, 4);
});
