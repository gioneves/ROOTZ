// Synthetic GSAP-like easing table SOURCE.
// `backInOut` carries the OTHER lineage's gene: `e = 1.70158` (the discarded
// ×1.525 — the same gene-loss divergence the real bundles exhibit).
const T={linear:function(t){return t},cubicOut:function(t){return--t*t*t+1},backInOut:function(t){var e=1.70158;return t<.5?(t*=2,0.5*t*t*((e+1)*t-e)):(t=2*t-2,0.5*t*t*((e+1)*t+e)+1)}};
