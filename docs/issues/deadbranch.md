<!-- Body for one GitHub issue. Generated from docs/ROADMAP.md — keep
     the two in sync. -->

## Issue #2 — instrument `deadbranch`: silenced branches

**What.** Detection of branches that can never execute. The flagship case,
extracted verbatim from ECharts 6.0.0:

```js
elasticOut: function(t){ var e, n = .1;
  return 0===t ? 0 : 1===t ? 1
    : (!n || n < 1 ? (n = 1, e = .1) : e = .4*Math.asin(1/n)/(2*Math.PI),
       n*Math.pow(2, -10*t)*Math.sin((t-e)*(2*Math.PI)/.4) + 1) }
```

`n` is a literal `0.1`, so `n < 1` is always true and the `Math.asin` arm — the
*else* — can never run. The branch is structurally complete and reachable in the
ancestor (GSAP's elastic runs it whenever an amplitude is passed). Dead code
inherited intact is the strongest copy signature: working code could be
convergence; identical dead code can only be a copy.

**It also has a measurable consequence, and that is the pattern to generalise.**
The dead arm is what freezes amplitude and period at `(1, 0.4)`, which is
exactly why ZRender's three `elastic*` come out bit-identical to
`gsap.parseEase("elastic.*(1,0.4)")` at ≤ 3.89e-16 (`identity --calibrated`).
A silenced branch and a frozen parameter are one event seen from two sides, so
`deadbranch` should emit the frozen values it finds as **candidate bridge
parameters for `identity`** — the two instruments close a loop.

**Spec.** `bundle-dna deadbranch --bundle <e.js> [--function <name>]`. Input: a
named function's source (extracted verbatim). Static analysis: find comparisons
against a literal that constrain an initial value to an unreachable range. v1
scope: comparisons of the form `V < L` / `V >= L` where `V` is a `var V = <lit>`
in the same scope and the branch is the sole survivor. Report the branch and the
proof of unreachability. Manual review required for every hit (it is a forensic
pointer, not a linter verdict).
