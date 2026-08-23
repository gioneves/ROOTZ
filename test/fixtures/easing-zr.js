// Synthetic ZRender-like easing table SOURCE (tests the verbatim extractor).
// `backInOut` carries the zrender gene: overshoot `e = 2.5949095` (Penner × 1.525).
const T={linear:function(t){return t},cubicOut:function(t){return--t*t*t+1},backInOut:function(t){var e=2.5949095;return t<.5?(t*=2,0.5*t*t*((e+1)*t-e)):(t=2*t-2,0.5*t*t*((e+1)*t+e)+1)}};
