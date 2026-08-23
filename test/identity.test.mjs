import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { extractEasingTable, compareTables, compareViaBridge, GSAP_BRIDGE } from '../lib/identity.mjs';

const fx = fileURLToPath(new URL('./fixtures/', import.meta.url));
const zrSrc = readFileSync(fx + 'easing-zr.js', 'utf8');
const gsSrc = readFileSync(fx + 'easing-gsap-like.js', 'utf8');

test('extractEasingTable: verbatim balanced-brace extraction', () => {
  const t = extractEasingTable(zrSrc);
  assert.ok(t, 'extracts the table');
  assert.equal(typeof t.linear, 'function');
  assert.equal(t.cubicOut(0.5), 0.875, 'cubicOut(0.5) = 1 - 0.125 = 0.875');
  // backInOut is normalized (maps 0→1); the overshoot constant sits in the interior
  assert.equal(t.backInOut(0.5), 0.5, 'backInOut(0.5) = 0.5 for any overshoot');
  assert.ok(t.backInOut(0) === 0, 'backInOut(0) = 0');
  assert.equal(t.backInOut(1), 1, 'backInOut(1) = 1');
});

test('extractEasingTable: null when the marker is missing', () => {
  assert.equal(extractEasingTable('var x = 1;'), null);
});

test('compareTables: 2 identical, 1 divergent (the ×1.525 gene loss)', () => {
  const a = extractEasingTable(zrSrc);
  const b = extractEasingTable(gsSrc);
  const r = compareTables(a, b, 1001);
  assert.equal(r.total, 3);
  assert.equal(r.identical, 2, 'linear + cubicOut bit-identical');
  assert.equal(r.divergent, 1, 'backInOut diverges');
  const back = r.results.find(x => x.name === 'backInOut');
  assert.ok(back.max > 0.05 && back.max < 0.35, `backInOut max|Δ| ≈ 0.17 (got ${back.max.toFixed(3)})`);
  assert.ok(!back.identical);
});

test('compareViaBridge: cross-vocabulary via the ECharts↔GSAP bridge', () => {
  const zr = extractEasingTable(zrSrc);
  const mockGsap = {
    parseEase: (name) => {
      const table = extractEasingTable(gsSrc);
      const zrName = Object.keys(GSAP_BRIDGE).find(n => GSAP_BRIDGE[n] === name);
      return zrName ? table[zrName] : null;
    }
  };
  const r = compareViaBridge(zr, mockGsap, 1001, { cubicOut: 'power2.out', backInOut: 'back.inOut' });
  assert.equal(r.total, 2);
  assert.equal(r.identical, 1, 'cubicOut ≡ power2.out');
  assert.equal(r.divergent, 1, 'backInOut ≠ back.inOut (gene loss)');
});
