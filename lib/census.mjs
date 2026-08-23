// lib/census.mjs — the shipped-surface census.
// Every prototype method a bundle declares survives minification. The diff
// against a usage corpus is the measured inventory of what the consumer
// mentions and what it never touches.
//
// ⚠️ A census number measures the CORPUS as much as it measures the bundle.
// The same ECharts 6.0.0 bundle reads 28.4% used against one app's `www/`,
// 62–72% unseen against app+docs, and 1.9% unseen when a vendored copy of the
// library's own source is inside the walked tree. Publishing a census figure
// without the corpus manifest that produced it publishes nothing — `census()`
// therefore returns `corpusBytes`, and the CLI prints the manifest.

const PROTO_RE = /\.prototype\.([A-Za-z_$][A-Za-z0-9_$]*)\s*=\s*function/g;

/**
 * Extract every prototype method name a bundle declares. A minified bundle
 * preserves these identifiers because they are called from outside the module.
 *
 * SCOPE: `X.prototype.name = function`. That is complete for an ES5-target
 * bundle (ECharts 6.0.0: 0 `class` declarations, 2126 matches → 1182 unique)
 * and INCOMPLETE for an ES2015+ bundle, where methods live in `class` bodies
 * and never touch `.prototype`. Check the target before trusting a total:
 * a modern bundle will silently census as near-zero surface.
 */
export function extractPrototypeMethods(source) {
  const names = new Set();
  let m;
  PROTO_RE.lastIndex = 0;
  while ((m = PROTO_RE.exec(source)) !== null) names.add(m[1]);
  return [...names];
}

/**
 * Names whose "used" verdict cannot be trusted from a substring match: either
 * short enough to occur inside ordinary prose/identifiers (`on`, `add`, `map`)
 * or a substring of another declared method (`add` ⊂ `addSelf`). Reported so
 * the used-count carries its own error bar.
 *
 * The bias is one-directional and known: substring matching can only turn
 * unseen into used, so `publicUnseen` is a LOWER BOUND on what is unused, and
 * `publicUsed` an upper bound on what is touched.
 */
export function ambiguousNames(names, minLength = 4) {
  const set = new Set(names);
  return names.filter(n =>
    n.length < minLength || [...set].some(m => m !== n && m.includes(n)));
}

/**
 * Census: total / private / public, and public used-by-corpus vs mentioned
 * nowhere. `corpus` is the concatenated text of the consuming app + docs.
 * A name is "used" if it appears anywhere in the corpus (it is mentioned, not
 * necessarily invoked — the census is intentionally generous; see
 * `ambiguousNames` for the size of that generosity).
 */
export function census(source, corpus) {
  const all = extractPrototypeMethods(source);
  const privateNames = all.filter(n => n.startsWith('_'));
  const publicNames = all.filter(n => !n.startsWith('_'));

  const used = new Set();
  for (const n of publicNames) {
    if (corpus.includes(n)) used.add(n);
  }
  const unseen = publicNames.filter(n => !used.has(n));
  const ambiguous = ambiguousNames(publicNames).filter(n => used.has(n));

  return {
    total: all.length,
    private: privateNames.length,
    public: publicNames.length,
    publicUsed: used.size,
    publicUnseen: unseen.length,
    pctPublicUsed: publicNames.length ? +(100 * used.size / publicNames.length).toFixed(1) : 0,
    pctPublicUnseen: publicNames.length ? +(100 * unseen.length / publicNames.length).toFixed(1) : 0,
    corpusBytes: corpus.length,
    ambiguousUsed: ambiguous.length,
    ambiguous,
    unseen
  };
}
