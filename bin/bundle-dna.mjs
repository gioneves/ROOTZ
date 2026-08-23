#!/usr/bin/env node
// bundle-dna — phylogenetic forensics for minified JavaScript libraries.
// identity | lineage | census
//
// ⚠️ SECURITY: `identity` evaluates a slice of the analysed bundle and executes
// the whole comparison bundle (`--gsap`). Analyse only artifacts you are willing
// to run, or run this in a sandbox.

import { readFileSync, readdirSync, statSync } from 'node:fs';
import { resolve, join, extname, basename, dirname } from 'node:path';
import {
  extractEasingTable, loadGsap, compareTables, compareViaBridge,
  GSAP_BRIDGE, GSAP_BRIDGE_CALIBRATED, IDENTITY_THRESHOLD
} from '../lib/identity.mjs';
import {
  extractCMD, parseCMDString, fingerprint
} from '../lib/lineage.mjs';
import {
  census as runCensus
} from '../lib/census.mjs';

const USAGE = `bundle-dna — phylogenetic forensics for minified JS libraries

USAGE
  bundle-dna identity   --zrender <e.js> --gsap <g.js> [--samples N] [--calibrated] [--yes]
  bundle-dna identity   --table-a <a.js> --table-b <b.js> [--samples N] [--yes]
  bundle-dna lineage    --bundle <e.js> [--marker Ss] [--cmd "M:1,L:2,..."]
  bundle-dna census     --bundle <e.js> --corpus <path> [--corpus <path> ...]
                        [--exclude name,name] [--ext .js,.md]

SECURITY
  identity evaluates a slice of the analysed bundle and executes the comparison
  bundle. Only analyse artifacts you are willing to run. A stderr warning is
  printed unless --yes (or BUNDLE_DNA_ASSUME_YES=1) is given.

INSTRUMENTS
  identity  numeric identity test between two easing tables (same-name or
            cross-vocabulary via the ECharts↔GSAP bridge). Divergence below the
            threshold = the same code running twice.
            --calibrated supplies each library's frozen parameter (back
            overshoot, elastic amplitude/period) instead of comparing defaults;
            it pairs all 31 easings instead of the 28 defaults allow.
  lineage   path-command lineage fingerprint: positional match over the real
            code values + Kendall's τ over the SHARED core commands.
  census    shipped surface vs usage: prototype methods declared vs mentioned
            by a corpus. The "mentioned nowhere" count is the haystack — and it
            is only meaningful together with the corpus manifest printed below
            it. Re-running against a different tree gives a different number.

EXAMPLES
  bundle-dna identity --zrender c/e.js --gsap c/g.js --calibrated
  bundle-dna lineage --bundle c/e.js
  bundle-dna census --bundle c/e.js --corpus app/ --corpus docs/
`;

const flag = (args, name) => {
  const i = args.indexOf(name);
  return i >= 0 && i + 1 < args.length ? args[i + 1] : undefined;
};
const has = (args, name) => args.includes(name);
const flagNum = (args, name, def) => {
  const v = flag(args, name);
  return v === undefined ? def : Number(v);
};

/** Every value that follows any occurrence of `name`, until the next flag. */
const flagList = (args, name) => {
  const out = [];
  for (let i = 0; i < args.length; i++) {
    if (args[i] !== name) continue;
    for (let j = i + 1; j < args.length && !args[j].startsWith('-'); j++) out.push(args[j]);
  }
  return out;
};

function read(path) {
  return readFileSync(resolve(path), 'utf8');
}

function fmtIdentity(summary, bridgeName) {
  const lines = [
    `identity [${bridgeName}]: ${summary.identical} identical / ${summary.divergent} divergent`,
    `  ${summary.total} pairs · ${summary.samples} samples · threshold ${IDENTITY_THRESHOLD.toExponential(0)}`
  ];
  const worstSame = summary.results.filter(r => r.identical).reduce((a, r) => Math.max(a, r.max), 0);
  if (summary.identical) {
    lines.push(`  worst |Δ| among the identical: ${worstSame.toExponential(2)}  (double ε = 2.22e-16)`);
  }
  for (const r of summary.results) {
    if (r.identical) continue;
    lines.push(`  divergent  ${r.name.padEnd(16)} max|Δ| = ${r.max.toExponential(2)} @t=${r.at.toFixed(3)}` +
      `  mean|Δ| = ${r.mean.toExponential(2)}`);
  }
  if (summary.unpaired.length) {
    lines.push(`  UNPAIRED (not compared — not a "no divergence"): ${summary.unpaired.join(', ')}`);
  }
  return lines.join('\n');
}

async function cmdIdentity(args) {
  const samples = flagNum(args, '--samples', 1001);
  const zr = flag(args, '--zrender');
  const gs = flag(args, '--gsap');
  const ta = flag(args, '--table-a');
  const tb = flag(args, '--table-b');
  // ⚠️ SECURITY (runtime, stderr): identity EVALUATES a slice of the analysed
  // bundle and EXECUTES the comparison bundle (`--gsap`). Analyse only artifacts
  // you are willing to run, or run in a sandbox. Suppress with --yes or
  // BUNDLE_DNA_ASSUME_YES=1 (also honoured by the same name in the environment).
  const assumeYes = has(args, '--yes') || process.env.BUNDLE_DNA_ASSUME_YES === '1';
  if (!assumeYes) {
    const subject = (zr && gs) ? `evaluates a slice of ${zr} and executes ${gs}`
      : (ta && tb) ? `evaluates slices of ${ta} and ${tb}` : null;
    if (subject) {
      console.error(`bundle-dna: ⚠ SECURITY — identity ${subject} via eval/require. ` +
        `Only analyse artifacts you are willing to run (or run in a sandbox). ` +
        `Suppress with --yes or BUNDLE_DNA_ASSUME_YES=1.`);
    }
  }
  if (zr && gs) {
    const table = extractEasingTable(read(zr));
    if (!table) throw new Error('easing table not found in --zrender bundle (marker `{linear:function` missing)');
    const gsap = loadGsap(resolve(gs));
    const calibrated = has(args, '--calibrated');
    const bridge = calibrated ? GSAP_BRIDGE_CALIBRATED : GSAP_BRIDGE;
    return fmtIdentity(compareViaBridge(table, gsap, samples, bridge),
      calibrated ? 'calibrated bridge' : 'default-parameter bridge');
  }
  if (ta && tb) {
    const a = extractEasingTable(read(ta));
    const b = extractEasingTable(read(tb));
    if (!a || !b) throw new Error('easing table not found in one of --table-a/--table-b');
    return fmtIdentity(compareTables(a, b, samples), 'same-name');
  }
  throw new Error('identity needs (--zrender + --gsap) or (--table-a + --table-b)');
}

function cmdLineage(args) {
  const bundle = flag(args, '--bundle');
  const cmdStr = flag(args, '--cmd');
  let cmd;
  if (cmdStr) {
    cmd = parseCMDString(cmdStr);
  } else if (bundle) {
    const marker = flag(args, '--marker') || 'Ss';
    cmd = extractCMD(read(bundle), marker);
    if (!cmd) throw new Error(`CMD table not found in --bundle (marker \`${marker}={\` missing or not a { letter: int } table)`);
  } else {
    throw new Error('lineage needs --bundle or --cmd');
  }
  const fp = fingerprint(cmd);
  const codes = Object.entries(fp.byCode).map(([c, l]) => `${l}:${c}`).join(',');
  const lines = [
    `CMD table: ${codes}`,
    `CMD order: ${fp.order.join(',')}   (n = ${fp.n})`,
    `P(exact ${fp.n}-label order by chance) = 1/${fp.n}! = ${fp.chance.toExponential(2)}`
  ];
  for (const l of fp.lineages) {
    const tau = l.tau === null ? '  n/a ' : l.tau.toFixed(4).padStart(6);
    const warn = l.shared < 2 ? '  ← τ undefined (<2 shared)'
      : l.shared === 2 ? '  ← τ from a single pair (1 bit)' : '';
    lines.push(`  ${l.name.padEnd(28)} posMatch ${l.posMatch.padEnd(4)}  shared ${l.shared}/5  τ = ${tau}${warn}`);
  }
  lines.push('', 'posMatch is the lineage signal; τ only says whether the shared commands');
  lines.push('keep their relative order (a swap at one code leaves τ = 1).');
  return lines.join('\n');
}

const DEFAULT_EXCLUDE = ['node_modules', '.git', 'dist'];
const DEFAULT_EXT = ['.js', '.mjs', '.cjs', '.ts', '.md'];

function readCorpus(paths, { exclude, exts, skipFile }) {
  let corpus = '';
  const files = [];
  const walk = (p) => {
    let st;
    try { st = statSync(p); } catch { return; }
    if (st.isDirectory()) {
      if (exclude.includes(basename(p))) return;
      for (const entry of readdirSync(p)) walk(join(p, entry));
    } else if (exts.includes(extname(p)) && p !== skipFile) {
      try {
        const text = readFileSync(p, 'utf8');
        corpus += text;
        files.push([p, text.length]);
      } catch { /* skip unreadable */ }
    }
  };
  for (const p of paths) walk(p);
  return { corpus, files };
}

function cmdCensus(args) {
  const bundle = flag(args, '--bundle');
  if (!bundle) throw new Error('census needs --bundle');
  const bundlePath = resolve(bundle);
  const paths = flagList(args, '--corpus').map(p => resolve(p));
  if (!paths.length) throw new Error('census needs at least one --corpus file or directory');

  // the bundle's own directory is excluded by default: a vendor dir holds the
  // sibling bundles, and counting a library's own bytes as "usage" reads 98%.
  const exclude = [
    ...DEFAULT_EXCLUDE,
    ...(flag(args, '--exclude') || '').split(',').filter(Boolean),
    basename(dirname(bundlePath))
  ];
  const exts = (flag(args, '--ext') || '').split(',').filter(Boolean);
  const { corpus, files } = readCorpus(paths, {
    exclude,
    exts: exts.length ? exts : DEFAULT_EXT,
    skipFile: bundlePath
  });
  if (!corpus) throw new Error(`corpus is empty (no readable ${(exts.length ? exts : DEFAULT_EXT).join('/')} files under the given paths)`);

  const c = runCensus(read(bundlePath), corpus);
  return [
    `prototype methods declared: ${c.total}`,
    `  private (_-prefixed):     ${c.private}  (${(100 * c.private / c.total).toFixed(0)}%)`,
    `  public surface:           ${c.public}  (${(100 * c.public / c.total).toFixed(0)}%)`,
    `  public used by corpus:    ${c.publicUsed}  (${c.pctPublicUsed}%)   ← upper bound`,
    `  public mentioned nowhere: ${c.publicUnseen}  (${c.pctPublicUnseen}%)  ← lower bound`,
    ``,
    `of the ${c.publicUsed} "used", ${c.ambiguousUsed} match only ambiguously`,
    `(short name, or a substring of another declared method): ${c.ambiguous.slice(0, 8).join(', ')}${c.ambiguous.length > 8 ? ', …' : ''}`,
    ``,
    `CORPUS MANIFEST — the number above is not reproducible without it`,
    `  roots:    ${paths.join('  ')}`,
    `  excluded: ${[...new Set(exclude)].join(', ')}`,
    `  files:    ${files.length}   bytes: ${c.corpusBytes}`,
    ``,
    `first unseen: ${c.unseen.slice(0, 12).join(', ')}${c.unseen.length > 12 ? ', …' : ''}`
  ].join('\n');
}

const commands = { identity: cmdIdentity, lineage: cmdLineage, census: cmdCensus };

const cmd = process.argv[2];
if (!cmd || cmd === '--help' || cmd === '-h') {
  console.log(USAGE);
  process.exit(cmd ? 0 : 1);
}
if (!commands[cmd]) {
  console.error(`bundle-dna: unknown command "${cmd}"\n\n${USAGE}`);
  process.exit(1);
}
try {
  const out = await commands[cmd](process.argv.slice(3));
  console.log(out);
} catch (err) {
  console.error(`bundle-dna: ${err.message}`);
  process.exit(1);
}
