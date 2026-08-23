# Bundle-DNA

**Phylogenetic forensics for minified JavaScript libraries.**

Bundle-DNA turns a minified bundle into a genealogical specimen. It answers
three questions that no existing tool answers numerically:

1. **`identity`** — are two libraries running the *same code*? (numeric identity
   test over their easing tables: bit-identical means one copied the other, or
   both copied the same ancestor).
2. **`lineage`** — which ancestor does a path-command table descend from?
   (order fingerprint with Kendall's τ against the candidate families).
3. **`census`** — how much of a library's shipped surface is actually used by
   the code that consumes it? (the "mentioned nowhere" inventory).

Built on the **phylogenetic bundle-analysis method** developed during the ROOTZ
archaeological analysis of an ECharts/ZRender/GSAP application, with AI
assistance. The flagship results of that analysis are the test fixtures and the
worked examples in this README.

## Why it exists

A minified bundle is a fossil record. It preserves every identifier that is
part of a public contract (`X.prototype.name = function` survives minification),
it preserves literals that were copied verbatim from other libraries, and it
preserves **dead branches** — code that is structurally complete but
functionally silenced. None of that is visible to a linter. Bundle-DNA makes it
measurable:

- **Easing identity**: two libraries whose 27 of 31 easing functions are
  bit-identical to machine epsilon are not "similar" — they are the same code
  running twice. Identity is descent evidence.
- **Command-order fingerprints**: a `PathProxy.CMD` table whose ordering matches
  the Canvas/PostScript family positionally (7/7) and ordinally (τ = 1.00 over
  all five core commands) — while the AS3 and SWF families both disagree
  POSITIONALLY (2/7 and 0/7) because their native curve is quadratic — does not
  just "resemble" the PostScript family; it descends from it.
- **Shipped-surface censuses**: 1181 prototype methods declared, 527 mentioned
  nowhere by the consuming application — a measured inventory of what the
  engine ships and the project never touches.

## Install

```bash
npm install -g bundle-dna
# or run without install:
node bin/bundle-dna.mjs --help
```

## Usage

### `identity` — numeric identity test between two easing tables

Compare the ZRender easing table against GSAP's (via the canonical bridge map),
or any two same-name tables:

```bash
# cross-vocabulary: ZRender (ECharts bundle) vs GSAP (uses the bridge table)
bundle-dna identity --zrender /path/to/echarts.js --gsap /path/to/gsap.js

# same-name comparison of two extracted tables
bundle-dna identity --table-a a.js --table-b b.js --samples 1001
```

Output — for every paired easing, `max|Δ|`, `mean|Δ|` and an
`identical`/`divergent` verdict at the `1e-12` threshold (double-precision
machine epsilon). The worked example on ECharts 6.0.0 × GSAP 3.12.2:

```
identical: 27 / 28 named pairs
divergent: backInOut vs back.inOut   max|Δ| = 6.62e-2
elasticOut ≡ gsap elastic.out(1,0.4) max|Δ| = 2.22e-16  (machine epsilon)
elasticOut vs GSAP default (1,0.3)   max|Δ| = 2.51e-1   (25% of amplitude)
```

> **Reading the result.** 27 of 28 pairs are the same code running twice. The
> one divergence has a nameable cause (the discarded `×1.525` gene in one
> lineage). `elasticOut` matches GSAP *only* at `(1, 0.4)` — two "identical"
> elastic animations in one app do not match, and no log warns about it.

### `lineage` — path-command lineage fingerprint

Extract a `CMD` table (e.g. `Ss={M:1,L:2,C:3,Q:4,A:5,Z:6,R:7}`) from a bundle
and fingerprint it against the candidate families:

```bash
bundle-dna lineage --bundle /path/to/echarts.js
# or with an explicit table:
bundle-dna lineage --cmd "M:1,L:2,C:3,Q:4,A:5,Z:6,R:7"
```

Output — for every candidate lineage: positional match over codes 1..7, how
many of the 5 core commands the lineage shares (`core`), and Kendall's τ over
the shared commands, plus the chance probability (1/7! ≈ 1.98e-4) of matching
by accident. The worked example:

```
Canvas/PostScript    posMatch 7/7  core 5/5  τ = 1.0000
AS3 GraphicsPathCmd  posMatch 2/7  core 4/5  τ = 0.6667
SWF edge records     posMatch 0/7  core 2/5  τ = 1.0000
PostScript-only      posMatch 3/7  core 4/5  τ = 1.0000
P(exact order by chance) = 1/7! = 1.98e-4
```

> **Reading the result.** Two metrics, two questions. **Positional match** asks
> "does this code slot carry the same command as the ancestor?" — only
> Canvas/PostScript says yes at 7/7, because its code 3 is **cubic**. AS3 and
> SWF both put their native (quadratic) curve at code 3, so they disagree
> positionally (2/7 and 0/7) exactly where the swap lives. **Kendall's τ** asks
> "is the relative order of the commands we both share the same?" — it is for
> every family (τ → 1), because the positional difference is a *swap*, not a
> reordering. The lineage signature is the pair: **the parent matches both, the
> quadratic families fail positionally**. (An earlier draft of this analysis
> reported a negative τ for SWF — that was a partial-ranking artifact; the
> corrected τ over the shared commands is +1, and the real signature is the
> 0/7 positional mismatch.)

### `census` — shipped surface vs usage

Extract every prototype method a bundle declares and diff it against a usage
corpus (the consuming app + its documentation):

```bash
bundle-dna census --bundle /path/to/echarts.js --corpus ./app/ --corpus ./docs/
```

Output — total methods, private (`_`-prefixed), public, public *used by the
corpus*, and public **mentioned nowhere** (the real inventory). The worked
example on an ECharts 6.0.0 bundle:

```
prototype methods declared: 1181
  private (`_`-prefixed):  361  (31%)
  public surface:          820  (69%)
  public used by corpus:   293  (36%)
  public mentioned nowhere: 527  (64%)   ← the haystack
```

> **Reading the result.** 64% is *not* a to-do list — most of it is
> chart-internal machinery a consumer correctly never touches. The value is
> converting "we probably know most of it" into a measured "we know one third
> of it", and finding the deliberate haystack for the features that are alive
> in the bundle and unused.

## The method

The three instruments are one method — **bundle phylogenetics**:

1. **Extract verbatim.** A minified bundle still preserves every identifier and
   literal that is part of a public contract. Extract the gene tables without
   transcription (balanced-brace scans, regexes) so the evidence is the bundle's
   own bytes.
2. **Measure identity.** Two functions that agree to machine epsilon on 1001
   points are the same code. Where they diverge, the divergence is either a
   named editorial decision (a frozen parameter, a discarded special case) or a
   copy error — both are fingerprints.
3. **Order the ancestry.** The *order* of a command table (cubic before
   quadratic before arc) is a lineage signature even when the names differ.
   Kendall's τ quantifies which family the ordering matches and which it
   inverts.
4. **Census the surface.** The diff between what a library ships and what its
   consumer mentions is the measured inventory of the invisible.

See [`docs/METHOD.md`](docs/METHOD.md) for the full write-up, the evidence
conventions, and the two worked analyses (easing identity + CMD lineage) with
their exact numbers.

## Roadmap (v1.1)

The flagship instruments are v1.0. Three more instruments are specified in
[`docs/ROADMAP.md`](docs/ROADMAP.md) with open-issue descriptions:

- **`genes`** — verbatim extraction of magic-constant inventories.
- **`deadbranch`** — detection of silenced branches (a live gene that can never
  execute).
- **`amputations`** — historical diff of a library across git tags (organs
  deleted without a changelog note).

## License

MIT. The method is documented; the code is yours to fork. If you build
something on the identity or lineage results, citing the method helps the next
archaeologist find the same haystack.

## Publishing

The repo is ready to publish. With the GitHub CLI:

```bash
# create the public repo and push
gh repo create bundle-dna --public --source . --remote origin --push

# file the three v1.1 issues (texts in docs/ROADMAP.md)
gh issue create --title "instrument genes: magic-constant inventories" --body-file docs/ROADMAP.md
gh issue create --title "instrument deadbranch: silenced branches" --body-file docs/ROADMAP.md
gh issue create --title "instrument amputations: historical diffs across git tags" --body-file docs/ROADMAP.md
```

---

*"The mushroom grows because the grave was fertile."* — the ROOTZ analysis
(this method's origin) calls the reconstructed authoring layer of
ECharts/ZRender "the mushroom on Flash's grave". This tool is the method that
found the mycelium.
