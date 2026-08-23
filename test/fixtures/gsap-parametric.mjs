// A synthetic GSAP with PARAMETRIC easings — the "expose the parameter" side of
// the calibration. `parseEase("back.inOut(2.5949095)")` and
// `parseEase("elastic.out(1,0.4)")` return the SAME equations the frozen
// ZRender literals hardcode — which is exactly the calibrated-bridge claim:
// frozen defaults are not code divergences, the parameter closes them.

const TAU = Math.PI * 2;

// Penner back, parameter = overshoot s (GSAP passes it straight through; the
// ×1.525 that ZRender bakes into its 2.5949095 literal is an author-side choice).
// ⚠️ power index ≠ exponent: Power0=linear, Power1=quad, Power2=CUBIC (§12 of
// the project's ADOBEFLASH skill — power2.out ≡ cubicOut, the ECharts default).
const backIn = s => t => t * t * ((s + 1) * t - s);
const backOut = s => t => { const u = t - 1; return u * u * ((s + 1) * u + s) + 1; };
const backInOut = s => t => (t < 0.5)
  ? 0.5 * (t *= 2) * t * ((s + 1) * t - s)
  : (t = 2 * t - 2, 0.5 * t * t * ((s + 1) * t + s) + 1);

function elastic(dir, a, p) {
  a = Math.max(a || 1, 1);
  const s = p / TAU * Math.asin(1 / a);
  const out = t => (t === 0 ? 0 : t === 1 ? 1
    : a * Math.pow(2, -10 * t) * Math.sin((t - s) * TAU / p) + 1);
  const inn = t => 1 - out(1 - t);                       // GSAP mirrors `in`
  const inout = t => (t < 0.5 ? 0.5 * inn(2 * t) : 0.5 * out(2 * t - 1) + 0.5);
  return { out, in: inn, inOut: inout }[dir];
}

const power = (n, dir) => {
  const e = n + 1;                                   // PowerN = exponent N+1
  const base = { in: t => Math.pow(t, e), out: t => 1 - Math.pow(1 - t, e) }[dir];
  if (dir === 'inOut') return t => (t < 0.5 ? Math.pow(2 * t, e) / 2 : 1 - Math.pow(2 * (1 - t), e) / 2);
  return base;
};

export function makeParametricGsap() {
  return {
    parseEase(name) {
      if (name === 'none') return t => t;
      const pow = /^power([1-4])\.(in|out|inOut)$/.exec(name);
      if (pow) return power(Number(pow[1]), pow[2]);
      const m = /^(back|elastic)\.(in|out|inOut)(?:\(([^)]*)\))?$/.exec(name);
      if (!m) return null;
      const [, kind, dir, args] = m;
      if (kind === 'back') {
        const s = args !== undefined ? Number(args) : 1.70158;
        return { in: backIn, out: backOut, inOut: backInOut }[dir](s);
      }
      const [a, p] = args !== undefined
        ? args.split(',').map(Number)
        : [1, dir === 'inOut' ? 0.45 : 0.3];             // GSAP defaults
      return elastic(dir, a, p);
    }
  };
}
