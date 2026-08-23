#!/usr/bin/env node
// bundle-dna — phylogenetic forensics for minified JavaScript libraries.
// identity | lineage | census

import { readFileSync, readdirSync, statSync } from 'node:fs';
import { resolve, join, extname } from 'node:path';
import {
  extractEasingTable, loadGsap, compareTables, compareViaBridge
} from '../lib/identity.mjs';
import {
  extractCMD, parseCMDString, fingerprint
} from '../lib/lineage.mjs';
import {
  census as runCensus
} from '../lib/census.mjs';

const USAGE = `bundle-dna — phylogenetic forensics for minified JS libraries

USAGE
  bundle-dna identity   --zrender <e.js> --gsap <g.js> [--samples N]
  bundle-dna identity   --table-a <a.js> --table-b <b.js> [--samples N]
  bundle-dna lineage    --bundle <e.js> [--cmd "M:1,L:2,..."]
  bundle-dna census     --bundle <e.js> --corpus <file|dir>...

INSTRUMENTS
  identity  numeric identity test between two easing tables (same-name or
            cross-vocabulary via the ECharts↔GSAP bridge). Divergence at
            machine epsilon = the same code running twice.
  lineage   path-command lineage fingerprint: positional match + Kendall's τ
            against the Canvas/PostScript, AS3, SWF and PostScript families.
  census    shipped surface vs usage: prototype methods declared vs mentioned
            by a corpus. The "mentioned nowhere" count is the haystack.

EXAMPLES
  bundle-dna identity --zrender c/e.js --gsap c/g.js
  bundle-dna lineage --bundle c/e.js
  bundle-dna census --bundle c/e.js --corpus app/ docs/
`;

const flag = (args, name) => {
  const i = args.indexOf(name);
  return i >= 0 && i + 1 < args.length ? args[i + 1] : undefined;
};
const flagNum = (args, name, def) => {
  const v = flag(args, name);
  return v ? Number(v) : def;
};

function read(path) {
  return readFileSync(resolve(path), 'utf8');
}

function fmtIdentity(summary) {
  const lines = [`identity: ${summary.identical} identical / ${summary.divergent} divergent (threshold ${'1e-12'})`];
  for (const r of summary.results) {
    if (r.identical) continue;
    lines.push(`  divergent  ${r.name.padEnd(20)} max|Δ| = ${r.max.toExponential(2)} @t=${r.at.toFixed(3)}`);
  }
  return lines.join('\n');
}

async function cmdIdentity(args) {
  const samples = flagNum(args, '--samples', 1001);
  const zr = flag(args, '--zrender');
  const gs = flag(args, '--gsap');
  const ta = flag(args, '--table-a');
  const tb = flag(args, '--table-b');
  if (zr && gs) {
    const table = extractEasingTable(read(zr));
    if (!table) throw new Error('easing table not found in --zrender bundle (marker `{linear:function` missing)');
    const gsap = loadGsap(resolve(gs));
    const summary = compareViaBridge(table, gsap, samples);
    return fmtIdentity(summary);
  }
  if (ta && tb) {
    const a = extractEasingTable(read(ta));
    const b = extractEasingTable(read(tb));
    if (!a || !b) throw new Error('easing table not found in one of --table-a/--table-b');
    return fmtIdentity(compareTables(a, b, samples));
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
    cmd = extractCMD(read(bundle));
    if (!cmd) throw new Error('CMD table not found in --bundle (marker `Ss={` missing)');
  } else {
    throw new Error('lineage needs --bundle or --cmd');
  }
  const fp = fingerprint(cmd);
  const lines = [`CMD order: ${fp.order.join(',')}`, `P(exact order by chance) = 1/7! = ${fp.chance.toExponential(2)}`];
  for (const l of fp.lineages) {
    lines.push(`  ${l.name.padEnd(28)} posMatch ${l.posMatch}  core ${l.present}/5  τ = ${l.tau.toFixed(4)}`);
  }
  return lines.join('\n');
}

function readCorpus(paths) {
  let corpus = '';
  const walk = (p) => {
    const st = statSync(p);
    if (st.isDirectory()) {
      // skip the bundles themselves — the corpus is the CONSUMER, not the bundle
      if (['c', 'node_modules', '.git', 'dist'].includes(p.split(/[\\/]/).pop())) return;
      for (const entry of readdirSync(p)) {
        const child = join(p, entry);
        if (statSync(child).isDirectory() || ['.js', '.mjs', '.md', '.ts'].includes(extname(child))) {
          walk(child);
        }
      }
    } else if (['.js', '.mjs', '.md', '.ts'].includes(extname(p))) {
      try { corpus += readFileSync(p, 'utf8'); } catch { /* skip */ }
    }
  };
  for (const p of paths) { try { walk(p); } catch { /* skip */ } }
  return corpus;
}

function cmdCensus(args) {
  const bundle = flag(args, '--bundle');
  if (!bundle) throw new Error('census needs --bundle');
  const paths = [];
  let i = args.indexOf('--corpus');
  while (i >= 0 && i + 1 < args.length) {
    const p = args[i + 1];
    if (p.startsWith('-')) break;
    paths.push(resolve(p));
    i += 2;
  }
  if (!paths.length) throw new Error('census needs at least one --corpus file or directory');
  const corpus = readCorpus(paths);
  if (!corpus) throw new Error('corpus is empty (no readable .js/.mjs/.md/.ts files found)');
  const c = runCensus(read(bundle), corpus);
  return [
    `prototype methods declared: ${c.total}`,
    `  private (_-prefixed):     ${c.private}  (${(100 * c.private / c.total).toFixed(0)}%)`,
    `  public surface:           ${c.public}  (${(100 * c.public / c.total).toFixed(0)}%)`,
    `  public used by corpus:    ${c.publicUsed}  (${c.pctPublicUsed}%)`,
    `  public mentioned nowhere: ${c.publicUnseen}  (${c.pctPublicUnseen}%)`,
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
