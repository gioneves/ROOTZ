// lib/identity.mjs — the numeric identity test between easing tables.
// Two functions that agree to within the threshold on N points are the same code.
// Where they diverge, the divergence is a named editorial decision — a fingerprint.
//
// ⚠️ SECURITY: extraction EVALUATES a slice of the bundle, and `loadGsap`
// EXECUTES the whole comparison bundle. Both are `eval`/`require` on input you
// are, by construction, treating as unknown. Run this tool only on artifacts you
// are willing to execute, or run it in a sandbox.

import { createRequire } from 'node:module';

/**
 * "Identical" tolerance. NOT machine epsilon — double ε is 2.22e-16; this is a
 * deliberately loose 1e-12 so that a legitimate re-association of the same
 * arithmetic still reads as identical. The measured agreement on real bundles
 * sits four orders below it (worst observed on ECharts 6.0.0 × GSAP 3.12.2:
 * 3.89e-16 ≈ 1.75 ε), which is what makes the verdict "the same code".
 */
export const IDENTITY_THRESHOLD = 1e-12;
const require = createRequire(import.meta.url);

/**
 * Verbatim extraction of a ZRender/ECharts easing table from a bundle source.
 * Balanced-brace scan from the canonical marker `{linear:function(t){return t}`.
 * Returns the evaluated object, or null if not found. No manual transcription.
 *
 * ⚠️ Self-references: the real table is NOT self-contained — `bounceIn` calls
 * `yn.bounceOut`, `bounceInOut` calls `yn.bounceIn`. The eval'd object closes
 * over the variable it is being assigned to. The self-reference name is
 * DETECTED (any `IDENT.key(` whose `key` is a key of the table), not assumed to
 * be `yn`, and rebinding failure THROWS: a silently un-rebound function is a
 * ReferenceError at first call, i.e. a crash far from its cause.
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
  const keys = new Set(Object.keys(table));
  const SELF = /([A-Za-z_$][\w$]*)\.([A-Za-z_$][\w$]*)\s*\(/g;
  for (const k of Object.keys(table)) {
    if (typeof table[k] !== 'function') continue;
    const src = Function.prototype.toString.call(table[k]);
    let self = null;
    SELF.lastIndex = 0;
    let m;
    while ((m = SELF.exec(src)) !== null) {
      if (keys.has(m[2])) { self = m[1]; break; }
    }
    if (!self) continue;
    // direct eval: the arrow parameter shadows `self`, and `table` is in scope
    const rebound = eval(`(${self} => (${src}))`)(table);
    if (typeof rebound !== 'function') {
      throw new Error(`extractEasingTable: could not rebind self-reference "${self}" in "${k}"`);
    }
    table[k] = rebound;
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
 * The canonical ECharts/ZRender ↔ GSAP easing bridge, at each library's DEFAULT
 * parameters (the vocabularies differ; identical where the same equation
 * descends from the same ancestor).
 *
 * The three `elastic*` are absent on purpose: GSAP's default elastic is
 * (amplitude 1, period 0.3) and ZRender's is frozen at (1, 0.4), so a
 * default-parameter pairing would compare two different curves and report a
 * divergence that is not one. Use GSAP_BRIDGE_CALIBRATED for those.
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
 * The CALIBRATED bridge — the same pairing with each library's frozen
 * parameter supplied to the side that exposes it.
 *
 * This is the sharper instrument, and it changes the verdict. Under
 * GSAP_BRIDGE, ECharts 6.0.0 × GSAP 3.12.2 reads "27 identical / 1 divergent"
 * over the 28 pairs that default parameters allow. Under this bridge all 31
 * easings are identical, worst max|Δ| = 3.89e-16. The two apparent divergences
 * are not code differences at all — they are FROZEN DEFAULTS, and both are
 * numerically recoverable:
 *
 *   backInOut  ZRender hard-codes 2.5949095 = 1.70158 × 1.525, Penner's
 *              In-Out exception. GSAP kept the parameter and dropped the
 *              ×1.525 from its default. `back.inOut(2.5949095)` → 2.22e-16.
 *              (backIn/backOut already agree at the default 1.70158: the
 *              divergence is exactly and only the In-Out exception.)
 *   elastic*   ZRender's `var n=.1` can never satisfy `n<1 ? … : asin(1/n)`,
 *              so amplitude and period are frozen at (1, 0.4) by an
 *              unreachable branch. `elastic.*(1,0.4)` → ≤ 3.89e-16.
 *              The dead branch and the (1,0.4) identity are one fact.
 *
 * Reading: a parameter divergence is WEAKER evidence of editorial distance and
 * STRONGER evidence of descent than a code divergence — the equation survived
 * intact and only a default moved.
 */
export const GSAP_BRIDGE_CALIBRATED = {
  ...GSAP_BRIDGE,
  backInOut: 'back.inOut(2.5949095)',
  elasticIn: 'elastic.in(1,0.4)',
  elasticOut: 'elastic.out(1,0.4)',
  elasticInOut: 'elastic.inOut(1,0.4)'
};

/**
 * Compare two tables that share names. Returns
 * { identical, divergent, total, results: [{name, max, mean, at, identical}] }.
 */
export function compareTables(a, b, samples = 1001) {
  const all = Object.keys(a).filter(n => typeof a[n] === 'function');
  const names = all.filter(n => typeof b[n] === 'function');
  return compareNames(names, n => a[n], n => b[n], samples,
    all.filter(n => !names.includes(n)));
}

/**
 * Compare an ECharts/ZRender table against a GSAP instance via the bridge.
 * Pairs by `bridge`; parseEase resolves the GSAP side. Every function in the
 * table that the bridge does not pair is reported in `unpaired` — an easing
 * left out of the bridge is a silent hole in the census, not a non-result.
 */
export function compareViaBridge(zrTable, gsap, samples = 1001, bridge = GSAP_BRIDGE) {
  const resolves = (n) => {
    try { return typeof gsap.parseEase(bridge[n]) === 'function'; } catch { return false; }
  };
  const names = Object.keys(bridge).filter(n =>
    typeof zrTable?.[n] === 'function' && typeof gsap?.parseEase === 'function' && resolves(n));
  const unpaired = Object.keys(zrTable || {})
    .filter(n => typeof zrTable[n] === 'function' && !names.includes(n));
  return compareNames(names, n => zrTable[n], n => gsap.parseEase(bridge[n]), samples, unpaired);
}

function compareNames(names, fnA, fnB, samples, unpaired = []) {
  if (!Number.isInteger(samples) || samples < 2) {
    throw new Error(`samples must be an integer ≥ 2 (got ${samples})`);
  }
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
  return { identical, divergent, total: results.length, samples, unpaired, results };
}
