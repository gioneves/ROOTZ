// lib/census.mjs — the shipped-surface census.
// Every prototype method a bundle declares survives minification. The diff
// against a usage corpus is the measured inventory of what the consumer
// mentions and what it never touches.

const PROTO_RE = /\.prototype\.([A-Za-z_$][A-Za-z0-9_$]*)\s*=\s*function/g;

/**
 * Extract every prototype method name a bundle declares. A minified bundle
 * preserves these identifiers because they are called from outside the module.
 */
export function extractPrototypeMethods(source) {
  const names = new Set();
  let m;
  PROTO_RE.lastIndex = 0;
  while ((m = PROTO_RE.exec(source)) !== null) names.add(m[1]);
  return [...names];
}

/**
 * Census: total / private / public, and public used-by-corpus vs mentioned
 * nowhere. `corpus` is the concatenated text of the consuming app + docs.
 * A name is "used" if it appears anywhere in the corpus (it is mentioned, not
 * necessarily invoked — the census is intentionally generous).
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

  return {
    total: all.length,
    private: privateNames.length,
    public: publicNames.length,
    publicUsed: used.size,
    publicUnseen: unseen.length,
    pctPublicUsed: publicNames.length ? +(100 * used.size / publicNames.length).toFixed(1) : 0,
    pctPublicUnseen: publicNames.length ? +(100 * unseen.length / publicNames.length).toFixed(1) : 0,
    unseen
  };
}
