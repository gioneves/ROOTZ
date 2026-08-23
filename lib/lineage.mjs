// lib/lineage.mjs — the path-command lineage fingerprint.
// The ORDER of a CMD table is a lineage signature: code 3 cubic vs quadratic
// separates the PostScript/Canvas family from the SWF family. Kendall's τ
// quantifies which family the ordering matches and which it inverts.

/**
 * Verbatim extraction of a `Ss={M:1,...}` CMD table from a bundle source.
 * Returns { letter: code }, or null. No manual transcription. Extracts ONLY
 * the object literal (the `Ss=` assignment would throw in strict-mode eval).
 */
export function extractCMD(source) {
  const marker = 'Ss={';
  const start = source.indexOf(marker);
  if (start < 0) return null;
  const open = start + marker.length - 1; // position of '{'
  let depth = 0, i = open;
  for (; i < source.length; i++) {
    if (source[i] === '{') depth++;
    else if (source[i] === '}') { depth--; if (depth === 0) break; }
  }
  try {
    return eval('(' + source.slice(open, i + 1) + ')');
  } catch {
    return null;
  }
}

/**
 * Parse a `"M:1,L:2,C:3"` string into { letter: code }.
 */
export function parseCMDString(str) {
  const out = {};
  for (const part of str.split(',')) {
    const [letter, code] = part.split(':');
    out[letter.trim()] = Number(code);
  }
  return out;
}

// Candidate lineages as SEMANTIC LABELS at each code position 1..7.
// `x`/`y` = AS3-only commands with no Canvas analog; null = no command.
export const CMD_LINEAGES = {
  'Canvas/PostScript': ['M', 'L', 'C', 'Q', 'A', 'Z', 'R'],
  'AS3 GraphicsPathCommand': ['M', 'L', 'Q', 'x', 'y', 'C', null],
  'SWF edge records': ['L', 'Q', null, null, null, null, null],
  'PostScript-only': ['M', 'L', 'C', 'A', 'Z', null, null]
};

const CORE = ['M', 'L', 'C', 'Q', 'A'];

/**
 * The bundle's command order: letters sorted by code value.
 */
export function cmdOrder(cmdObject) {
  return Object.entries(cmdObject)
    .sort((a, b) => a[1] - b[1])
    .map(([letter]) => letter);
}

/**
 * Kendall's τ over the core commands (M, L, C, Q, A) between the bundle order
 * and a candidate order. Computed over the INTERSECTION (the labels both
 * orderings actually share) — a partial ranking never invents inversions for
 * labels the candidate lacks. 1.0 = same relative order; −1.0 = exact inverse.
 */
export function kendallTau(bundleOrder, candidate) {
  const order = candidate.filter(l => CORE.includes(l));
  let conc = 0, disc = 0;
  for (let i = 0; i < order.length; i++) {
    for (let j = i + 1; j < order.length; j++) {
      const ri = bundleOrder.indexOf(order[i]);
      const rj = bundleOrder.indexOf(order[j]);
      if (ri < rj) conc++; else disc++;
    }
  }
  const pairs = order.length * (order.length - 1) / 2;
  if (!pairs) return 0;
  return (conc - disc) / pairs;
}

/**
 * Positional match over codes 1..7: how many positions carry the same semantic
 * label as the bundle's command order.
 */
export function positionalMatch(bundleOrder, lineage) {
  let n = 0;
  for (let i = 0; i < 7; i++) {
    if (lineage[i] && lineage[i] === bundleOrder[i]) n++;
  }
  return n;
}

/** Chance of matching a 7-label order by accident. */
export const CHANCE_P = 1 / 5040; // 1/7!

/**
 * Full fingerprint of a CMD object against the candidate lineages.
 * `present` = how many of the 5 core commands the lineage shares with the
 * bundle (τ over 1–2 shared commands is a partial agreement, not the full
 * ordering). Returns { order, chance, lineages: [{ name, posMatch, present, tau }] }.
 */
export function fingerprint(cmdObject, lineages = CMD_LINEAGES) {
  const order = cmdOrder(cmdObject);
  const out = { order, chance: CHANCE_P, lineages: [] };
  for (const [name, lineage] of Object.entries(lineages)) {
    const present = lineage.filter(l => CORE.includes(l)).length;
    out.lineages.push({
      name,
      posMatch: `${positionalMatch(order, lineage)}/7`,
      present,
      tau: kendallTau(order, lineage)
    });
  }
  return out;
}
