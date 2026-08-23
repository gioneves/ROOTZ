// lib/lineage.mjs — the path-command lineage fingerprint.
// The ORDER of a CMD table is a lineage signature: code 3 cubic vs quadratic
// separates the PostScript/Canvas family from the SWF family. Kendall's τ
// quantifies which family the ordering matches and which it inverts.

/**
 * Verbatim extraction of a `Ss={M:1,...}` CMD table from a bundle source.
 * Returns { letter: code }, or null. No manual transcription. Extracts ONLY
 * the object literal (the `Ss=` assignment would throw in strict-mode eval).
 *
 * The minified name is a PARAMETER: another bundle — or another build of the
 * same library — will not call it `Ss`. Matched on an identifier boundary so
 * `xSs={` is not a hit, and validated as { letter: integer } so an unrelated
 * object literal is rejected instead of silently fingerprinted.
 */
export function extractCMD(source, marker = 'Ss') {
  const re = new RegExp(`(?:^|[^A-Za-z0-9_$])${marker}\\s*=\\s*\\{`, 'g');
  let m;
  while ((m = re.exec(source)) !== null) {
    const open = source.indexOf('{', m.index);
    let depth = 0, i = open;
    for (; i < source.length; i++) {
      if (source[i] === '{') depth++;
      else if (source[i] === '}') { depth--; if (depth === 0) break; }
    }
    let table;
    try {
      table = eval('(' + source.slice(open, i + 1) + ')');
    } catch {
      continue;
    }
    const vals = Object.values(table);
    if (vals.length && vals.every(v => Number.isInteger(v))) return table;
  }
  return null;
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
 * The table indexed by its ACTUAL code values: { 1: 'M', 2: 'L', … }.
 * Positional match must read the codes, not the sort index: a table numbered
 * from 2, or one with a gap, is a different fingerprint at the same ordering.
 */
export function codeMap(cmdObject) {
  const out = {};
  for (const [letter, code] of Object.entries(cmdObject)) out[code] = letter;
  return out;
}

/**
 * The core commands the bundle and the candidate BOTH carry. τ is defined only
 * over this set: a label one side does not have has no rank there, and ranking
 * it anyway is exactly what manufactured the phantom inversions of the first
 * draft (see docs/METHOD.md, "A correction, recorded honestly").
 */
export function sharedCore(bundleOrder, candidate) {
  return candidate.filter(l => CORE.includes(l) && bundleOrder.includes(l));
}

/**
 * Kendall's τ over the shared core commands. Returns `null` when fewer than
 * two are shared — τ is undefined there, and reporting 0 (or ±1 out of a
 * single pair) would invent a signal the data does not carry.
 * 1.0 = same relative order; −1.0 = exact inverse.
 */
export function kendallTau(bundleOrder, candidate) {
  const order = sharedCore(bundleOrder, candidate);
  const pairs = order.length * (order.length - 1) / 2;
  if (pairs < 1) return null;
  let conc = 0, disc = 0;
  for (let i = 0; i < order.length; i++) {
    for (let j = i + 1; j < order.length; j++) {
      if (bundleOrder.indexOf(order[i]) < bundleOrder.indexOf(order[j])) conc++;
      else disc++;
    }
  }
  return (conc - disc) / pairs;
}

/**
 * Positional match: how many CODES carry the same semantic label in the bundle
 * and in the candidate. Reads the real code values, so a shifted or gapped
 * numbering scores as the mismatch it is.
 */
export function positionalMatch(byCode, lineage) {
  let n = 0;
  for (let i = 0; i < lineage.length; i++) {
    if (lineage[i] && lineage[i] === byCode[i + 1]) n++;
  }
  return n;
}

/** Chance of matching a 7-label order by accident (the reference case). */
export const CHANCE_P = 1 / 5040; // 1/7!

const factorial = (n) => { let f = 1; for (let i = 2; i <= n; i++) f *= i; return f; };

/**
 * Full fingerprint of a CMD object against the candidate lineages.
 *
 * - `posMatch` — codes carrying the same label, over the candidate's span.
 * - `shared`   — core commands the candidate and the bundle BOTH carry. τ is
 *                computed over exactly these: `shared < 2` ⇒ τ undefined;
 *                `shared === 2` ⇒ τ is one pair, i.e. one bit — read
 *                `posMatch`, not τ.
 * - `tau`      — Kendall's τ over `shared`, or null when undefined.
 *
 * `chance` is 1/n! for the table's OWN size, not a fixed 1/7!, and it is the
 * null only for a candidate that matches every code (posMatch = n/n).
 */
export function fingerprint(cmdObject, lineages = CMD_LINEAGES) {
  const order = cmdOrder(cmdObject);
  const byCode = codeMap(cmdObject);
  const out = {
    order, byCode, n: order.length,
    chance: 1 / factorial(order.length),
    lineages: []
  };
  for (const [name, lineage] of Object.entries(lineages)) {
    out.lineages.push({
      name,
      posMatch: `${positionalMatch(byCode, lineage)}/${lineage.length}`,
      shared: sharedCore(order, lineage).length,
      tau: kendallTau(order, lineage)
    });
  }
  return out;
}
