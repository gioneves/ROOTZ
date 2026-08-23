import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import {
  extractEasingTable, compareTables, compareViaBridge,
  GSAP_BRIDGE, GSAP_BRIDGE_CALIBRATED
} from '../lib/identity.mjs';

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

// ── self-reference: the table is not self-contained ───────────────────────────

test('extractEasingTable: detects the self-reference variable by NAME, not by assuming `yn`', async () => {
  const src = readFileSync(fx + 'easing-selfref.js', 'utf8');
  const t = extractEasingTable(src);
  assert.ok(t, 'extracts the table');
  // bounceIn = 1 - bounceOut(1-t); bounceOut = t² ⇒ bounceIn(0.25) = 1 - 0.5625
  assert.equal(t.bounceIn(0.25), 1 - 0.75 * 0.75,
    'the self-referencing function is rebound against the extracted table');
});

test('compareNames: samples < 2 is refused (it would divide by zero)', () => {
  const a = extractEasingTable(zrSrc);
  assert.throws(() => compareTables(a, a, 1), /samples must be an integer/);
});

// ── the calibrated bridge: frozen defaults are not code divergences ───────────

test('GSAP_BRIDGE omits elastic on purpose; GSAP_BRIDGE_CALIBRATED supplies the parameters', () => {
  for (const n of ['elasticIn', 'elasticOut', 'elasticInOut']) {
    assert.equal(GSAP_BRIDGE[n], undefined, `${n} has no default-parameter pairing`);
  }
  assert.equal(GSAP_BRIDGE_CALIBRATED.elasticOut, 'elastic.out(1,0.4)');
  assert.equal(GSAP_BRIDGE_CALIBRATED.backInOut, 'back.inOut(2.5949095)');
  // 1.70158 × 1.525 — Penner's In-Out exception, pre-multiplied in the bundle
  assert.ok(Math.abs(2.5949095 - 1.70158 * 1.525) < 1e-12);
  assert.equal(GSAP_BRIDGE_CALIBRATED.backIn, GSAP_BRIDGE.backIn,
    'backIn/backOut already agree at the default 1.70158');
});

test('compareViaBridge: an easing the bridge does not pair is reported as UNPAIRED', () => {
  const zr = extractEasingTable(zrSrc);
  const gsSrcTable = extractEasingTable(gsSrc);
  const mockGsap = { parseEase: (name) => name === 'power2.out' ? gsSrcTable.cubicOut : null };
  const r = compareViaBridge(zr, mockGsap, 1001, { cubicOut: 'power2.out' });
  assert.equal(r.total, 1);
  assert.deepEqual(r.unpaired.sort(), ['backInOut', 'linear'],
    'un-bridged easings are visible, not silently absent from the denominator');
});
