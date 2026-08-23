// lib/identity.mjs — the numeric identity test between easing tables.
// Two functions that agree to machine epsilon on N points are the same code.
// Where they diverge, the divergence is a named editorial decision — a fingerprint.

import { createRequire } from 'node:module';

export const IDENTITY_THRESHOLD = 1e-12;
const require = createRequire(import.meta.url);

/**
 * Verbatim extraction of a ZRender/ECharts easing table from a bundle source.
 * Balanced-brace scan from the canonical marker `{linear:function(t){return t}`.
 * Returns the evaluated object, or null if not found. No manual transcription.
 *
 * ⚠️ Self-references: the real table is NOT self-contained — `bounceIn` calls
 * `yn.bounceOut`, `bounceInOut` calls `yn.bounceIn`. The eval'd object closes
 * over its own variable `yn`. Functions whose source references `yn.` are
 * rebound through an arrow that closes over the extracted table.
 */
export function extractEasingTable(source) {
  const marker = '{linear:function(t){return t}';
  const start = source.indexOf(marker);
  if (start < 0) return null;
  let depth = 0, i = start;
  for (; i < source.length; i++) {
    if (source[i] === '{') depth++;
    else if (source[i] === '}') { depth--; if (depth === 0) break; }
  }
  let table;
  try {
    table = eval('(' + source.slice(start, i + 1) + ')');
  } catch {
    return null;
  }
  // rebind self-referencing functions (the `yn` they close over)
  for (const k of Object.keys(table)) {
    if (typeof table[k] !== 'function') continue;
    const src = Function.prototype.toString.call(table[k]);
    if (src.includes('yn.')) {
      try {
        table[k] = eval('(yn => ' + src + ')(table)');
      } catch { /* keep the original if rebinding fails */ }
    }
  }
  return table;
}

/**
 * Load a GSAP UMD bundle (populates exports in CommonJS). Returns the gsap
 * instance. Accepts a file path.
 */
export function loadGsap(path) {
  const mod = require(path);
  return mod?.gsap || mod?.default || mod;
}

/**
 * The canonical ECharts/ZRender ↔ GSAP easing bridge (the vocabularies differ;
 * identical where the same equation descends from the same ancestor).
 */
export const GSAP_BRIDGE = {
  linear: 'none',
  quadraticIn: 'power1.in', quadraticOut: 'power1.out', quadraticInOut: 'power1.inOut',
  cubicIn: 'power2.in', cubicOut: 'power2.out', cubicInOut: 'power2.inOut',
  quarticIn: 'power3.in', quarticOut: 'power3.out', quarticInOut: 'power3.inOut',
  quinticIn: 'power4.in', quinticOut: 'power4.out', quinticInOut: 'power4.inOut',
  sinusoidalIn: 'sine.in', sinusoidalOut: 'sine.out', sinusoidalInOut: 'sine.inOut',
  exponentialIn: 'expo.in', exponentialOut: 'expo.out', exponentialInOut: 'expo.inOut',
  circularIn: 'circ.in', circularOut: 'circ.out', circularInOut: 'circ.inOut',
  backIn: 'back.in', backOut: 'back.out', backInOut: 'back.inOut',
  bounceIn: 'bounce.in', bounceOut: 'bounce.out', bounceInOut: 'bounce.inOut'
};

/**
 * Compare two tables that share names. Returns
 * { identical, divergent, total, results: [{name, max, mean, at, identical}] }.
 */
export function compareTables(a, b, samples = 1001) {
  const names = Object.keys(a).filter(n =>
    typeof a[n] === 'function' && typeof b[n] === 'function');
  return compareNames(names, n => a[n], n => b[n], samples);
}

/**
 * Compare an ECharts/ZRender table against a GSAP instance via the bridge.
 * Pairs by GSAP_BRIDGE; parseEase resolves the GSAP side.
 */
export function compareViaBridge(zrTable, gsap, samples = 1001, bridge = GSAP_BRIDGE) {
  const names = Object.keys(bridge).filter(n =>
    typeof zrTable?.[n] === 'function' && typeof gsap.parseEase === 'function'
    && (() => { try { return typeof gsap.parseEase(bridge[n]) === 'function'; } catch { return false; } })());
  return compareNames(names, n => zrTable[n], n => gsap.parseEase(bridge[n]), samples);
}

function compareNames(names, fnA, fnB, samples) {
  const results = [];
  let identical = 0, divergent = 0;
  for (const name of names) {
    const a = fnA(name), b = fnB(name);
    let mx = 0, mean = 0, at = 0;
    for (let k = 0; k < samples; k++) {
      const t = k / (samples - 1);
      const d = Math.abs(a(t) - b(t));
      mean += d;
      if (d > mx) { mx = d; at = t; }
    }
    mean /= samples;
    const same = mx < IDENTITY_THRESHOLD;
    if (same) identical++; else divergent++;
    results.push({ name, max: mx, mean, at, identical: same });
  }
  return { identical, divergent, total: results.length, results };
}
